import type { Response } from 'express';
import {
  UserModel,
  StudySessionModel,
  QuizAttemptModel,
  LearningMistakeModel,
  TopicModel,
  SubjectModel,
  RevisionScheduleModel,
} from '../models';
import { asyncHandler } from '../utils/asyncHandler';
import { adaptationEngineService } from '../services/adaptationEngine.service';
import type { AuthenticatedRequest } from '../middleware/auth.middleware';

export const getDashboard = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.userId;
  const [user, nodes, nextStep, sessions, attempts, revisions, subjects] = await Promise.all([
    UserModel.findById(userId).lean(),
    adaptationEngineService.buildKnowledgeMap(userId),
    adaptationEngineService.recommendNextBestStep(userId),
    StudySessionModel.find({ userId }).lean(),
    QuizAttemptModel.find({ userId }).sort({ createdAt: 1 }).lean(),
    RevisionScheduleModel.find({ userId, completed: false }).sort({ scheduledFor: 1 }).lean(),
    SubjectModel.find().lean(),
  ]);

  const activeNodes = nodes.filter((n) => n.masteryScore > 0);
  const knowledgeMastery =
    activeNodes.length > 0
      ? Math.round(activeNodes.reduce((sum, n) => sum + n.masteryScore, 0) / activeNodes.length)
      : 0;
  const retentionRate =
    activeNodes.length > 0
      ? Math.round(activeNodes.reduce((sum, n) => sum + n.retentionScore, 0) / activeNodes.length)
      : 100;
  const topicsCompleted = nodes.filter((n) => n.status === 'Mastered').length;

  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const weeklyActivity = Array.from({ length: 7 }).map((_, idx) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - idx));
    const key = d.toISOString().slice(0, 10);
    const daySessions = sessions.filter((s) => s.dateKey === key);
    return {
      day: days[d.getDay()],
      minutes: daySessions.reduce((acc, s) => acc + s.durationMinutes, 0),
      quizzes: daySessions.filter((s) => s.activityType === 'quiz').length,
      masteryDelta: 0,
    };
  });

  const subjectPerformance = subjects.map((s) => {
    const subjNodes = nodes.filter((n) => n.subjectId === String(s._id));
    const mastery =
      subjNodes.length > 0
        ? Math.round(subjNodes.reduce((a, b) => a + b.masteryScore, 0) / subjNodes.length)
        : 0;
    const subjAttempts = attempts.filter((a) => String(a.subjectId) === String(s._id));
    const accuracy =
      subjAttempts.length > 0
        ? Math.round(subjAttempts.reduce((a, b) => a + b.accuracy, 0) / subjAttempts.length)
        : mastery;
    return { subject: s.title, mastery, accuracy };
  });

  const weakTopics = nodes
    .filter((n) => n.masteryScore > 0 && n.masteryScore < 65)
    .map((n) => ({
      topicId: n.id,
      title: n.title,
      mastery: n.masteryScore,
      subject: n.subjectTitle,
    }));

  const strongTopics = nodes
    .filter((n) => n.masteryScore >= 75)
    .map((n) => ({
      topicId: n.id,
      title: n.title,
      mastery: n.masteryScore,
      subject: n.subjectTitle,
    }));

  const topicMap = new Map(nodes.map((n) => [n.id, n]));
  const upcomingRevisions = revisions.map((r) => {
    const tn = topicMap.get(String(r.topicId));
    return {
      id: String(r._id),
      topicId: String(r.topicId),
      topicTitle: tn?.title || 'Topic',
      subjectTitle: tn?.subjectTitle || 'Subject',
      scheduledFor: r.scheduledFor.toISOString(),
      bucket: 'upcoming' as const,
      masteryScore: tn?.masteryScore ?? 0,
      retentionScore: tn?.retentionScore ?? 80,
      forgettingRisk: tn?.forgettingRisk || ('Low' as const),
      intervalLabel: r.intervalLabel,
    };
  });

  const learningInsights: string[] = [];
  if (strongTopics[0]) {
    learningInsights.push(`${strongTopics[0].title} is currently your strongest topic (${strongTopics[0].mastery}%).`);
  }
  if (weakTopics[0]) {
    learningInsights.push(`${weakTopics[0].title} needs targeted practice (${weakTopics[0].mastery}% mastery).`);
  }
  if (upcomingRevisions.length > 0) {
    learningInsights.push(`${upcomingRevisions.length} topic(s) are queued in your spaced revision planner.`);
  }
  if (learningInsights.length === 0) {
    learningInsights.push('Complete a lesson or adaptive quiz to unlock personalized mastery insights.');
  }

  res.json({
    success: true,
    data: {
      welcomeMessage: `Welcome back, ${user?.fullName || 'Learner'}`,
      nextStepRecommendation: nextStep,
      kpis: {
        knowledgeMastery,
        learningStreak: user?.streakDays ?? 1,
        studyTimeMinutes: user?.totalStudyMinutes ?? 0,
        dailyGoalMinutes: user?.preferences?.dailyStudyGoalMinutes ?? 45,
        topicsCompleted,
        totalTopics: nodes.length,
        retentionRate,
      },
      weeklyActivity,
      monthlyActivity: [],
      subjectPerformance,
      masteryDistribution: [],
      quizHistory: attempts.slice(-10).map((a) => ({
        date: a.createdAt.toISOString().slice(0, 10),
        score: a.accuracy,
        topic: 'Quiz Attempt',
      })),
      retentionTrend: [],
      weakTopics,
      strongTopics,
      upcomingRevisions,
      learningInsights,
      learningSpeedLabel: 'Steady',
      consistencyScore: Math.min(100, (user?.streakDays ?? 1) * 14),
    },
  });
});

export const getMasteryMap = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const nodes = await adaptationEngineService.buildKnowledgeMap(
    req.user!.userId,
    req.query.subjectId as string | undefined
  );
  res.json({ success: true, data: nodes });
});

export const getRetention = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const nodes = await adaptationEngineService.buildKnowledgeMap(req.user!.userId);
  const studied = nodes.filter((n) => n.masteryScore > 0);
  const curve = ['Day 1', 'Day 3', 'Day 7', 'Day 14', 'Day 30'].map((day, idx) => {
    const avg =
      studied.length > 0
        ? Math.round(studied.reduce((a, b) => a + b.retentionScore, 0) / studied.length)
        : 92;
    return {
      day,
      estimatedRetention: Math.max(25, avg - idx * 7),
    };
  });

  res.json({
    success: true,
    data: {
      disclaimer:
        'Retention scores are learning estimates calculated from study recency, quiz performance, and revision intervals rather than scientifically exact measurements.',
      items: studied.length > 0 ? studied : nodes.slice(0, 8),
      curve,
    },
  });
});

export const getGaps = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const nodes = await adaptationEngineService.buildKnowledgeMap(req.user!.userId);
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const gaps = [];

  for (const n of nodes) {
    if (n.masteryScore > 0 && n.masteryScore < 65) {
      const weakPrereq = n.prerequisites
        .map((pid) => nodeMap.get(pid))
        .find((p) => p && p.masteryScore < 70);

      gaps.push({
        id: `gap-${n.id}`,
        topicId: n.id,
        topicTitle: n.title,
        subjectTitle: n.subjectTitle,
        gapIdentified: weakPrereq
          ? `Before continuing ${n.title}, revise prerequisite topic "${weakPrereq.title}" (${weakPrereq.masteryScore}% mastery).`
          : `Low mastery (${n.masteryScore}%) detected in ${n.title}.`,
        evidence: `Current mastery is ${n.masteryScore}% with estimated retention at ${n.retentionScore}%.`,
        severity: n.masteryScore < 40 ? 'High' : 'Medium',
        recommendedAction: n.recommendedAction,
        prerequisiteTopic: weakPrereq?.title,
      });
    }
  }

  res.json({ success: true, data: gaps });
});

export const getMistakes = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.userId;
  const [mistakes, attempts] = await Promise.all([
    LearningMistakeModel.find({ userId }).lean(),
    QuizAttemptModel.find({ userId }).sort({ createdAt: 1 }).lean(),
  ]);

  const categories = [
    {
      category: 'Conceptual misunderstanding',
      recommendation: 'Re-read the Simple Explanation and Real-World Example before retaking practice questions.',
    },
    {
      category: 'Calculation error',
      recommendation: 'Write down intermediate values step-by-step before selecting an answer.',
    },
    {
      category: 'Memory failure',
      recommendation: 'Complete a 5-minute spaced revision flashcard session today.',
    },
    {
      category: 'Misreading the question',
      recommendation: 'Highlight negative keywords (NOT, EXCEPT, ALWAYS) in the prompt first.',
    },
    {
      category: 'Logical reasoning error',
      recommendation: 'Trace execution order line-by-line on small sample inputs.',
    },
    {
      category: 'Careless mistake',
      recommendation: 'Pause 5 seconds to verify your selected option before submitting.',
    },
  ];

  const categoryCounts = categories.map((c) => ({
    category: c.category,
    count: mistakes.filter((m) => m.category === c.category).length,
    recommendation: c.recommendation,
  }));

  const trendPoints = attempts.slice(-10).map((a) => ({
    date: a.createdAt.toISOString().slice(0, 10),
    errors: a.totalQuestions - a.score,
    accuracy: a.accuracy,
  }));

  res.json({
    success: true,
    data: {
      categoryCounts,
      repeatedMistakes: [],
      trendPoints,
    },
  });
});
