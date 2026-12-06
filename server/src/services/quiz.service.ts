import { query, transaction } from '../db';
import { achievementModel } from '../models/achievement.model';
import { ApiError } from '../utils/ApiError';
import { activityService } from './activity.service';
import { adaptationEngineService, type Difficulty } from './adaptationEngine.service';
import { progressService } from './progress.service';

interface QuestionRow {
  id: string;
  courseId: string;
  lessonId: string;
  lessonTitle: string;
  type: string;
  prompt: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  difficulty: Difficulty;
  skillTested: string;
  mistakeCategory: string;
}

const QUESTION_SELECT = `q.id, q.course_id, q.lesson_id, l.title as lesson_title, q.type, q.prompt, q.options,
  q.correct_answer, q.explanation, q.difficulty, q.skill_tested, q.mistake_category`;

const toQuestionPayload = (q: QuestionRow) => ({
  id: q.id,
  type: q.type,
  prompt: q.prompt,
  options: q.options,
  correctAnswer: q.correctAnswer,
  explanation: q.explanation,
  difficulty: q.difficulty,
  topicId: q.lessonId,
  topicTitle: q.lessonTitle,
  skillTested: q.skillTested,
});

export interface GenerateOptions {
  userId: string;
  courseId?: string;
  lessonId?: string;
  difficulty: Difficulty;
  questionCount: number;
  isMockExam?: boolean;
  timeLimitSeconds?: number;
}

export const quizService = {
  async generate(opts: GenerateOptions) {
    const pick = (courseId?: string, lessonId?: string) =>
      query<QuestionRow>(
        `select ${QUESTION_SELECT} from questions q join lessons l on l.id = q.lesson_id
          where ($1::uuid is null or q.course_id = $1::uuid) and ($2::uuid is null or q.lesson_id = $2::uuid)
          order by random() limit $3`,
        [courseId ?? null, lessonId ?? null, opts.questionCount]
      );

    let questions = (await pick(opts.courseId, opts.lessonId)).rows;
    if (questions.length === 0) questions = (await pick()).rows; // nothing for that filter: mix everything
    if (questions.length === 0) throw new ApiError(404, 'No questions are available yet.');

    const meta = (
      await query<{ courseTitle: string | null; lessonTitle: string | null }>(
        `select (select title from courses where id = $1::uuid) as course_title, (select title from lessons where id = $2::uuid) as lesson_title`,
        [opts.courseId ?? null, opts.lessonId ?? null]
      )
    ).rows[0];

    const quizId = await transaction(async (tx) => {
      const { rows } = await tx.query<{ id: string }>(
        `insert into quizzes (user_id, course_id, lesson_id, difficulty, is_mock_exam, time_limit_seconds)
         values ($1, $2, $3, $4, $5, $6) returning id`,
        [opts.userId, opts.courseId ?? null, opts.lessonId ?? null, opts.difficulty, Boolean(opts.isMockExam), opts.timeLimitSeconds ?? null]
      );
      for (const [position, q] of questions.entries()) {
        await tx.query('insert into quiz_questions (quiz_id, question_id, position) values ($1, $2, $3)', [rows[0].id, q.id, position]);
      }
      return rows[0].id;
    });

    return {
      quizId,
      subjectTitle: meta?.courseTitle || (opts.isMockExam ? 'Mock Examination' : 'Adaptive Mixed Practice'),
      topicTitle: meta?.lessonTitle || (opts.isMockExam ? 'Comprehensive Mock Exam' : 'Adaptive Assessment'),
      initialDifficulty: opts.difficulty,
      startedAt: new Date().toISOString(),
      ...(opts.isMockExam ? { timeLimitSeconds: opts.timeLimitSeconds, isMockExam: true } : {}),
      questions: questions.map(toQuestionPayload),
    };
  },

  async submit(userId: string, quizId: string, answers: { questionId: string; answer: unknown }[], timeTakenSeconds: unknown) {
    const quiz = (
      await query<{ id: string; courseId: string | null; lessonId: string | null; isMockExam: boolean }>(
        'select id, course_id, lesson_id, is_mock_exam from quizzes where id = $1 and user_id = $2',
        [quizId, userId]
      )
    ).rows[0];
    if (!quiz) throw new ApiError(404, 'Quiz session not found.');
    if ((await query('select 1 from quiz_results where quiz_id = $1', [quizId])).rowCount > 0) {
      throw new ApiError(409, 'This quiz has already been submitted.');
    }

    const questions = (
      await query<QuestionRow>(
        `select ${QUESTION_SELECT} from quiz_questions qq
           join questions q on q.id = qq.question_id join lessons l on l.id = q.lesson_id
          where qq.quiz_id = $1 order by qq.position`,
        [quizId]
      )
    ).rows;

    const seconds = Math.min(86_400, Math.max(0, Math.round(Number(timeTakenSeconds) || 60)));
    const submitted = new Map((Array.isArray(answers) ? answers : []).map((a) => [a?.questionId, a?.answer]));

    // ---- mark every question ------------------------------------------------------------------
    let correctCount = 0;
    const perLesson = new Map<string, { correct: number; total: number; courseId: string; title: string; missedSkills: Set<string> }>();
    const breakdown: {
      questionId: string;
      prompt: string;
      userAnswer: string;
      correctAnswer: string;
      isCorrect: boolean;
      explanation: string;
      difficulty: Difficulty;
      skillTested: string;
    }[] = [];
    for (const q of questions) {
      const userAnswer = String(submitted.get(q.id) ?? '').trim();
      const isCorrect = userAnswer.toLowerCase() === q.correctAnswer.trim().toLowerCase();
      if (isCorrect) correctCount++;

      const stat = perLesson.get(q.lessonId) ?? { correct: 0, total: 0, courseId: q.courseId, title: q.lessonTitle, missedSkills: new Set<string>() };
      stat.total += 1;
      if (isCorrect) stat.correct += 1;
      else stat.missedSkills.add(q.skillTested);
      perLesson.set(q.lessonId, stat);

      breakdown.push({
        questionId: q.id,
        prompt: q.prompt,
        userAnswer,
        correctAnswer: q.correctAnswer,
        isCorrect,
        explanation: q.explanation,
        difficulty: q.difficulty,
        skillTested: q.skillTested,
      });
    }
    const totalQuestions = Math.max(1, questions.length);
    const accuracy = Math.round((correctCount / totalQuestions) * 100);

    // A result belongs to one course when the quiz was for one course (or all its questions were).
    const courseIds = new Set(questions.map((q) => q.courseId));
    const resultCourseId = quiz.courseId ?? (courseIds.size === 1 ? [...courseIds][0] : null);

    const topicsMastered: string[] = [];
    const weakTopics: string[] = [];

    const resultId = await transaction(async (tx) => {
      const { rows } = await tx.query<{ id: string }>(
        `insert into quiz_results
           (user_id, course_id, lesson_id, quiz_id, total_questions, correct_answers, score, time_taken_seconds, is_mock_exam, answers)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb) returning id`,
        [userId, resultCourseId, quiz.lessonId, quizId, totalQuestions, correctCount, accuracy, seconds, quiz.isMockExam, JSON.stringify(breakdown.map((b) => ({ questionId: b.questionId, userAnswer: b.userAnswer, correctAnswer: b.correctAnswer, isCorrect: b.isCorrect })))]
      );

      for (const [index, q] of questions.entries()) {
        if (breakdown[index].isCorrect) continue;
        await tx.query(
          `insert into learning_mistakes (user_id, lesson_id, question_id, concept, category, user_answer, correct_answer)
           values ($1, $2, $3, $4, $5, $6, $7)`,
          [userId, q.lessonId, q.id, q.skillTested, q.mistakeCategory, breakdown[index].userAnswer, q.correctAnswer]
        );
      }

      // Blend the new result into each lesson's mastery: 40% what you knew, 60% how you just did.
      for (const [lessonId, stat] of perLesson) {
        const pct = Math.round((stat.correct / stat.total) * 100);
        const existing = (
          await tx.query<{ masteryScore: number }>('select mastery_score from lesson_progress where user_id = $1 and lesson_id = $2 for update', [userId, lessonId])
        ).rows[0];
        const blended = existing ? Math.round(existing.masteryScore * 0.4 + pct * 0.6) : pct;
        const nextRevision = adaptationEngineService.computeNextRevisionDate(blended);

        await tx.query(
          `insert into lesson_progress
             (user_id, lesson_id, course_id, mastery_score, retention_score, attempts_count, last_studied_at, next_revision_at, weak_concepts)
           values ($1, $2, $3, $4, $5, 1, now(), $6, $7::text[])
           on conflict (user_id, lesson_id) do update
              set mastery_score = excluded.mastery_score, retention_score = excluded.retention_score,
                  attempts_count = lesson_progress.attempts_count + 1, last_studied_at = now(),
                  next_revision_at = excluded.next_revision_at, weak_concepts = excluded.weak_concepts, updated_at = now()`,
          [userId, lessonId, stat.courseId, blended, Math.max(55, blended), nextRevision.date, [...stat.missedSkills]]
        );
        await tx.query(
          `insert into revision_schedule (user_id, lesson_id, course_id, scheduled_for, interval_label)
           values ($1, $2, $3, $4, $5)
           on conflict (user_id, lesson_id) where completed = false
           do update set scheduled_for = excluded.scheduled_for, interval_label = excluded.interval_label`,
          [userId, lessonId, stat.courseId, nextRevision.date, nextRevision.intervalLabel]
        );

        if (blended >= 80) topicsMastered.push(stat.title);
        else if (blended < 60) weakTopics.push(stat.title);
      }

      await activityService.recordStudy(tx, userId, { type: 'quiz', minutes: Math.max(2, Math.round(seconds / 60)), lessonId: quiz.lessonId });

      const total = (await tx.query<{ n: number }>('select count(*)::int as n from quiz_results where user_id = $1', [userId])).rows[0].n;
      if (total >= 10) {
        await achievementModel.unlock(userId, 'TEN_QUIZZES', '10 Quizzes Completed', 'Completed 10 adaptive quizzes with tracked telemetry.', tx);
      }
      for (const courseId of courseIds) await progressService.refreshCourse(userId, courseId, tx);

      return rows[0].id;
    });

    const suggestedNextStep =
      weakTopics.length > 0
        ? `Focus your next 15-minute session on ${weakTopics.join(', ')} before moving to harder topics.`
        : accuracy >= 85
        ? 'Strong performance! Advance to the next unlocked topic or attempt Advanced challenges.'
        : 'Review the explanations for missed items and complete one spaced revision check tomorrow.';

    return {
      attemptId: resultId,
      score: correctCount,
      totalQuestions,
      accuracy,
      timeTakenSeconds: seconds,
      correctCount,
      incorrectCount: totalQuestions - correctCount,
      topicsMastered,
      weakTopics,
      suggestedNextStep,
      examReadinessScore: quiz.isMockExam ? accuracy : undefined,
      breakdown,
    };
  },

  async history(userId: string, limit = 20) {
    const { rows } = await query<{
      id: string;
      lessonTitle: string | null;
      courseTitle: string | null;
      correctAnswers: number;
      totalQuestions: number;
      score: number;
      timeTakenSeconds: number;
      completedAt: Date;
    }>(
      `select r.id, l.title as lesson_title, c.title as course_title, r.correct_answers, r.total_questions, r.score,
              r.time_taken_seconds, r.completed_at
         from quiz_results r left join lessons l on l.id = r.lesson_id left join courses c on c.id = r.course_id
        where r.user_id = $1 order by r.completed_at desc limit $2`,
      [userId, limit]
    );
    return rows.map((r) => ({
      id: r.id,
      topicTitle: r.lessonTitle || 'Adaptive Quiz',
      subjectTitle: r.courseTitle || 'Mixed Practice',
      score: r.correctAnswers,
      totalQuestions: r.totalQuestions,
      accuracy: r.score,
      timeTakenSeconds: r.timeTakenSeconds,
      completedAt: r.completedAt.toISOString(),
    }));
  },
};
