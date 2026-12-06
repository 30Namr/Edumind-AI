import { query } from '../db';
import { enrollmentModel } from '../models/enrollment.model';
import { userModel } from '../models/user.model';
import { adaptationEngineService, type MasteryStatus } from './adaptationEngine.service';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const isoDay = (d: Date) => d.toISOString().slice(0, 10);
const average = (values: number[], whenEmpty = 0) =>
  values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : whenEmpty;

/** Everything the learner dashboard shows, computed from the database. */
export const dashboardService = {
  async build(userId: string) {
    const [account, nodes, enrollments, daily, results, revisions, activity] = await Promise.all([
      userModel.findAccount(userId),
      adaptationEngineService.buildKnowledgeMap(userId),
      enrollmentModel.listForUser(userId),
      query<{ dateKey: string; activityType: string; minutes: number; sessions: number }>(
        `select date_key::text as date_key, activity_type, sum(duration_minutes)::int as minutes, count(*)::int as sessions
           from study_sessions where user_id = $1 and date_key >= current_date - 6 group by date_key, activity_type`,
        [userId]
      ),
      query<{ courseId: string | null; score: number; completedAt: Date; title: string }>(
        `select r.course_id, r.score, r.completed_at, coalesce(l.title, c.title, 'Quiz Attempt') as title
           from quiz_results r left join lessons l on l.id = r.lesson_id left join courses c on c.id = r.course_id
          where r.user_id = $1 order by r.completed_at`,
        [userId]
      ),
      query<{ id: string; lessonId: string; scheduledFor: Date; intervalLabel: string }>(
        'select id, lesson_id, scheduled_for, interval_label from revision_schedule where user_id = $1 and not completed order by scheduled_for limit 10',
        [userId]
      ),
      query<{ type: string; title: string; at: Date }>(
        `(select 'lesson' as type, 'Completed lesson: ' || l.title as title, lp.completed_at as at
            from lesson_progress lp join lessons l on l.id = lp.lesson_id where lp.user_id = $1 and lp.completed_at is not null)
         union all
         (select 'quiz', 'Quiz: ' || coalesce(l.title, c.title, 'Adaptive practice') || ' - ' || r.score || '%', r.completed_at
            from quiz_results r left join lessons l on l.id = r.lesson_id left join courses c on c.id = r.course_id where r.user_id = $1)
         union all
         (select 'ai', 'Asked the AI tutor: ' || left(question, 60), created_at from ai_study_history where user_id = $1)
         order by at desc limit 8`,
        [userId]
      ),
    ]);

    const enrolledIds = new Set(enrollments.map((e) => e.courseId));
    const nextStep = await adaptationEngineService.recommendNextBestStep(userId, nodes, enrolledIds);
    const nodeById = new Map(nodes.map((n) => [n.id, n]));

    // ---- headline numbers ---------------------------------------------------------------------
    const active = nodes.filter((n) => n.masteryScore > 0);
    const knowledgeMastery = average(active.map((n) => n.masteryScore));
    const retentionRate = average(active.map((n) => n.retentionScore), 100);
    const topicsCompleted = nodes.filter((n) => n.status === 'Mastered').length;
    const lessonsCompleted = enrollments.reduce((sum, e) => sum + e.completedLessons, 0);
    const streakDays = account?.streakDays ?? 1;

    // ---- last 7 days --------------------------------------------------------------------------
    const weeklyActivity = Array.from({ length: 7 }, (_, idx) => {
      const d = new Date();
      d.setUTCDate(d.getUTCDate() - (6 - idx));
      const key = isoDay(d);
      const rows = daily.rows.filter((r) => r.dateKey === key);
      return {
        day: DAY_NAMES[d.getUTCDay()],
        minutes: rows.reduce((a, r) => a + r.minutes, 0),
        quizzes: rows.filter((r) => r.activityType === 'quiz').reduce((a, r) => a + r.sessions, 0),
        masteryDelta: 0,
      };
    });

    // ---- per-course performance ---------------------------------------------------------------
    const courseTitles = [...new Map(nodes.map((n) => [n.courseId, n.subjectTitle]))];
    const subjectPerformance = courseTitles.map(([courseId, subject]) => {
      const mastery = average(nodes.filter((n) => n.courseId === courseId).map((n) => n.masteryScore));
      const courseResults = results.rows.filter((r) => r.courseId === courseId);
      return { subject, mastery, accuracy: courseResults.length ? average(courseResults.map((r) => r.score)) : mastery };
    });

    const weakTopics = nodes
      .filter((n) => n.masteryScore > 0 && n.masteryScore < 65)
      .map((n) => ({ topicId: n.id, title: n.title, mastery: n.masteryScore, subject: n.subjectTitle }));
    const strongTopics = nodes
      .filter((n) => n.masteryScore >= 75)
      .map((n) => ({ topicId: n.id, title: n.title, mastery: n.masteryScore, subject: n.subjectTitle }));

    const upcomingRevisions = revisions.rows.map((r) => {
      const node = nodeById.get(r.lessonId);
      return {
        id: r.id,
        topicId: r.lessonId,
        topicTitle: node?.title || 'Lesson',
        subjectTitle: node?.subjectTitle || 'Course',
        scheduledFor: r.scheduledFor.toISOString(),
        bucket: 'upcoming' as const,
        masteryScore: node?.masteryScore ?? 0,
        retentionScore: node?.retentionScore ?? 80,
        forgettingRisk: node?.forgettingRisk || ('Low' as const),
        intervalLabel: r.intervalLabel,
      };
    });

    const learningInsights: string[] = [];
    if (strongTopics[0]) learningInsights.push(`${strongTopics[0].title} is currently your strongest topic (${strongTopics[0].mastery}%).`);
    if (weakTopics[0]) learningInsights.push(`${weakTopics[0].title} needs targeted practice (${weakTopics[0].mastery}% mastery).`);
    if (upcomingRevisions.length > 0) learningInsights.push(`${upcomingRevisions.length} topic(s) are queued in your spaced revision planner.`);
    if (learningInsights.length === 0) learningInsights.push('Complete a lesson or adaptive quiz to unlock personalized mastery insights.');

    const statuses: MasteryStatus[] = ['Not Started', 'Learning', 'Needs Practice', 'Mastered'];

    // ---- recommended lessons: the engine's pick first, then unlocked lessons you haven't started --
    const recommendedLessons = [
      ...(nextStep.topicId ? [nodeById.get(nextStep.topicId)] : []),
      ...nodes.filter((n) => n.isUnlocked && n.status === 'Not Started' && (enrolledIds.size === 0 || enrolledIds.has(n.courseId))),
    ]
      .filter((n, i, all): n is NonNullable<typeof n> => Boolean(n) && all.findIndex((x) => x?.id === n?.id) === i)
      .slice(0, 4)
      .map((n) => ({ lessonId: n.id, courseId: n.courseId, title: n.title, courseTitle: n.subjectTitle, masteryScore: n.masteryScore, status: n.status, reason: n.recommendedAction }));

    const quizScores = results.rows.map((r) => r.score);

    return {
      welcomeMessage: `Welcome back, ${account?.fullName || 'Learner'}`,
      nextStepRecommendation: nextStep,
      continueLearning: nextStep.topicId
        ? {
            topicId: nextStep.topicId,
            lessonId: nextStep.topicId,
            subjectTitle: nextStep.subjectTitle,
            topicTitle: nextStep.topicTitle,
            lessonTitle: nextStep.topicTitle,
            progressPercent: nodeById.get(nextStep.topicId)?.masteryScore ?? 0,
          }
        : undefined,
      kpis: {
        knowledgeMastery,
        learningStreak: streakDays,
        studyTimeMinutes: account?.totalStudyMinutes ?? 0,
        dailyGoalMinutes: account?.dailyStudyGoalMinutes ?? 45,
        topicsCompleted,
        totalTopics: nodes.length,
        retentionRate,
        // learning statistics
        enrolledCourses: enrollments.length,
        completedCourses: enrollments.filter((e) => e.status === 'completed').length,
        lessonsCompleted,
        quizzesTaken: quizScores.length,
        averageQuizScore: average(quizScores),
      },
      courses: enrollments.map((e) => ({
        courseId: e.courseId,
        title: e.courseTitle,
        status: e.status,
        completedLessons: e.completedLessons,
        totalLessons: e.totalLessons,
        progressPercentage: e.progressPercentage,
      })),
      weeklyActivity,
      monthlyActivity: [],
      subjectPerformance,
      masteryDistribution: statuses.map((status) => ({ status, count: nodes.filter((n) => n.status === status).length })),
      quizHistory: results.rows.slice(-10).map((r) => ({ date: isoDay(r.completedAt), score: r.score, topic: r.title })),
      retentionTrend: [],
      weakTopics,
      strongTopics,
      upcomingRevisions,
      recentActivity: activity.rows.map((a) => ({ type: a.type, title: a.title, at: a.at.toISOString() })),
      recommendedLessons,
      learningInsights,
      learningSpeedLabel: 'Steady',
      consistencyScore: Math.min(100, streakDays * 14),
    };
  },
};
