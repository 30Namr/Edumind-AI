import type { Response } from 'express';
import mongoose from 'mongoose';
import {
  QuestionModel,
  QuizModel,
  QuizAttemptModel,
  TopicModel,
  SubjectModel,
  UserTopicMasteryModel,
  LearningMistakeModel,
  RevisionScheduleModel,
  StudySessionModel,
  UserModel,
  AchievementModel,
} from '../models';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';
import { adaptationEngineService } from '../services/adaptationEngine.service';
import type { AuthenticatedRequest } from '../middleware/auth.middleware';

export const generateQuiz = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { subjectId, topicId, difficulty = 'Intermediate', questionCount = 6 } = req.body;
  const filter: Record<string, unknown> = {};
  if (subjectId && mongoose.isValidObjectId(subjectId)) filter.subjectId = subjectId;
  if (topicId && mongoose.isValidObjectId(topicId)) filter.topicId = topicId;

  let questions = await QuestionModel.find(filter).limit(Number(questionCount) * 2).lean();
  if (questions.length === 0) {
    questions = await QuestionModel.find().limit(Number(questionCount)).lean();
  }
  if (questions.length === 0) {
    throw new ApiError(404, 'No questions available yet. Run the database seed script first.');
  }

  const picked = questions.sort(() => Math.random() - 0.5).slice(0, Number(questionCount));
  const topicIds = picked.map((q) => q.topicId);
  const topics = await TopicModel.find({ _id: { $in: topicIds } }).lean();
  const topicMap = new Map(topics.map((t) => [String(t._id), t.title]));

  const subject = subjectId ? await SubjectModel.findById(subjectId).lean() : null;

  const quiz = await QuizModel.create({
    userId: req.user!.userId,
    subjectId: subject?._id,
    topicId: topicId || undefined,
    difficulty,
    questionIds: picked.map((q) => q._id),
    isMockExam: false,
  });

  res.status(201).json({
    success: true,
    data: {
      quizId: String(quiz._id),
      subjectTitle: subject?.title || 'Adaptive Mixed Practice',
      topicTitle: topicId ? topicMap.get(String(topicId)) || 'Topic Quiz' : 'Adaptive Assessment',
      initialDifficulty: difficulty,
      startedAt: new Date().toISOString(),
      questions: picked.map((q) => ({
        id: String(q._id),
        type: q.type,
        prompt: q.prompt,
        options: q.options,
        correctAnswer: q.correctAnswer,
        explanation: q.explanation,
        difficulty: q.difficulty,
        topicId: String(q.topicId),
        topicTitle: topicMap.get(String(q.topicId)) || 'Topic',
        skillTested: q.skillTested,
      })),
    },
  });
});

export const submitQuiz = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const quiz = await QuizModel.findById(req.params.id);
  if (!quiz) throw new ApiError(404, 'Quiz session not found.');

  const { answers = [], timeTakenSeconds = 60 } = req.body;
  const userId = req.user!.userId;

  const questions = await QuestionModel.find({ _id: { $in: quiz.questionIds } }).lean();
  const qMap = new Map(questions.map((q) => [String(q._id), q]));

  const topicDocs = await TopicModel.find({
    _id: { $in: questions.map((q) => q.topicId) },
  }).lean();
  const topicTitleMap = new Map(topicDocs.map((t) => [String(t._id), t]));

  let correctCount = 0;
  const topicStats = new Map<string, { correct: number; total: number; subjectId: mongoose.Types.ObjectId }>();
  const breakdown = [];
  const attemptAnswers = [];

  for (const q of questions) {
    const submitted = answers.find((a: { questionId: string }) => a.questionId === String(q._id));
    const userAnswer = String(submitted?.answer || '').trim();
    const isCorrect = userAnswer.toLowerCase() === q.correctAnswer.trim().toLowerCase();

    if (isCorrect) correctCount++;

    const tKey = String(q.topicId);
    const prev = topicStats.get(tKey) || { correct: 0, total: 0, subjectId: q.subjectId };
    prev.total += 1;
    if (isCorrect) prev.correct += 1;
    topicStats.set(tKey, prev);

    if (!isCorrect) {
      await LearningMistakeModel.create({
        userId,
        topicId: q.topicId,
        questionId: q._id,
        concept: q.skillTested,
        category: q.mistakeCategoryOnWrong || 'Conceptual misunderstanding',
        userAnswer,
        correctAnswer: q.correctAnswer,
      });
    }

    attemptAnswers.push({
      questionId: q._id,
      userAnswer,
      correctAnswer: q.correctAnswer,
      isCorrect,
    });

    breakdown.push({
      questionId: String(q._id),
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

  const attempt = await QuizAttemptModel.create({
    userId,
    quizId: quiz._id,
    subjectId: quiz.subjectId,
    topicId: quiz.topicId,
    score: correctCount,
    totalQuestions,
    accuracy,
    timeTakenSeconds,
    isMockExam: quiz.isMockExam,
    answers: attemptAnswers,
  });

  const topicsMastered: string[] = [];
  const weakTopics: string[] = [];

  for (const [tId, stat] of topicStats.entries()) {
    const pct = Math.round((stat.correct / stat.total) * 100);
    const topicDoc = topicTitleMap.get(tId);
    const existing = await UserTopicMasteryModel.findOne({ userId, topicId: tId });
    const prevScore = existing?.masteryScore ?? 0;
    const blended = existing ? Math.round(prevScore * 0.4 + pct * 0.6) : pct;

    const nextRev = adaptationEngineService.computeNextRevisionDate(blended);
    await UserTopicMasteryModel.findOneAndUpdate(
      { userId, topicId: tId },
      {
        subjectId: stat.subjectId,
        masteryScore: blended,
        retentionScore: Math.max(55, blended),
        lastStudiedAt: new Date(),
        nextRevisionAt: nextRev.date,
        $inc: { attemptsCount: 1 },
      },
      { upsert: true }
    );

    await RevisionScheduleModel.findOneAndUpdate(
      { userId, topicId: tId, completed: false },
      {
        subjectId: stat.subjectId,
        scheduledFor: nextRev.date,
        intervalLabel: nextRev.intervalLabel,
      },
      { upsert: true }
    );

    if (topicDoc) {
      if (blended >= 80) topicsMastered.push(topicDoc.title);
      else if (blended < 60) weakTopics.push(topicDoc.title);
    }
  }

  const mins = Math.max(2, Math.round(timeTakenSeconds / 60));
  await StudySessionModel.create({
    userId,
    topicId: quiz.topicId,
    activityType: 'quiz',
    durationMinutes: mins,
    dateKey: new Date().toISOString().slice(0, 10),
  });
  await UserModel.findByIdAndUpdate(userId, { $inc: { totalStudyMinutes: mins } });

  const totalAttempts = await QuizAttemptModel.countDocuments({ userId });
  if (totalAttempts >= 10) {
    await AchievementModel.findOneAndUpdate(
      { userId, code: 'TEN_QUIZZES' },
      {
        $setOnInsert: {
          title: '10 Quizzes Completed',
          description: 'Completed 10 adaptive quizzes with tracked telemetry.',
        },
      },
      { upsert: true }
    );
  }

  const suggestedNextStep =
    weakTopics.length > 0
      ? `Focus your next 15-minute session on ${weakTopics.join(', ')} before moving to harder topics.`
      : accuracy >= 85
      ? 'Strong performance! Advance to the next unlocked topic or attempt Advanced challenges.'
      : 'Review the explanations for missed items and complete one spaced revision check tomorrow.';

  res.json({
    success: true,
    data: {
      attemptId: String(attempt._id),
      score: correctCount,
      totalQuestions,
      accuracy,
      timeTakenSeconds,
      correctCount,
      incorrectCount: totalQuestions - correctCount,
      topicsMastered,
      weakTopics,
      suggestedNextStep,
      examReadinessScore: quiz.isMockExam ? accuracy : undefined,
      breakdown,
    },
  });
});

export const getQuizHistory = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const attempts = await QuizAttemptModel.find({ userId: req.user!.userId })
    .sort({ createdAt: -1 })
    .limit(20)
    .lean();

  res.json({
    success: true,
    data: attempts.map((a) => ({
      id: String(a._id),
      topicTitle: 'Adaptive Quiz',
      subjectTitle: 'Curriculum',
      score: a.score,
      totalQuestions: a.totalQuestions,
      accuracy: a.accuracy,
      timeTakenSeconds: a.timeTakenSeconds,
      completedAt: a.createdAt.toISOString(),
    })),
  });
});
