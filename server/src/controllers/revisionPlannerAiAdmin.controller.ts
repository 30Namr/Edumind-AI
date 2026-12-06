import type { Response } from 'express';
import {
  RevisionScheduleModel,
  StudyPlanModel,
  AIConversationModel,
  GeneratedContentModel,
  UserTopicMasteryModel,
  UserModel,
  SubjectModel,
  CourseModel,
  ModuleModel,
  TopicModel,
  QuestionModel,
  QuizAttemptModel,
  QuizModel,
  AchievementModel,
} from '../models';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';
import { adaptationEngineService } from '../services/adaptationEngine.service';
import { aiService } from '../services/ai.service';
import { startOfDay } from '../utils/dateHelpers';
import type { AuthenticatedRequest } from '../middleware/auth.middleware';

export const getRevisions = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.userId;
  const [schedules, nodes] = await Promise.all([
    RevisionScheduleModel.find({ userId }).sort({ scheduledFor: 1 }).lean(),
    adaptationEngineService.buildKnowledgeMap(userId),
  ]);
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const todayStart = startOfDay(new Date());
  const tomorrowStart = new Date(todayStart.getTime() + 86400000);

  const today = [];
  const upcoming = [];
  const overdue = [];
  const completed = [];

  for (const s of schedules) {
    const n = nodeMap.get(String(s.topicId));
    const item = {
      id: String(s._id),
      topicId: String(s.topicId),
      topicTitle: n?.title || 'Topic',
      subjectTitle: n?.subjectTitle || 'Subject',
      scheduledFor: s.scheduledFor.toISOString(),
      bucket: 'today' as 'today' | 'upcoming' | 'overdue' | 'completed',
      masteryScore: n?.masteryScore ?? 0,
      retentionScore: n?.retentionScore ?? 80,
      forgettingRisk: n?.forgettingRisk || ('Low' as const),
      intervalLabel: s.intervalLabel,
    };
    if (s.completed) {
      item.bucket = 'completed';
      completed.push(item);
    } else if (s.scheduledFor < todayStart) {
      item.bucket = 'overdue';
      overdue.push(item);
    } else if (s.scheduledFor < tomorrowStart) {
      item.bucket = 'today';
      today.push(item);
    } else {
      item.bucket = 'upcoming';
      upcoming.push(item);
    }
  }

  res.json({ success: true, data: { today, upcoming, overdue, completed } });
});

export const completeRevision = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const rev = await RevisionScheduleModel.findOne({
    _id: req.params.id,
    userId: req.user!.userId,
  });
  if (!rev) throw new ApiError(404, 'Revision item not found.');

  rev.completed = true;
  rev.completedAt = new Date();
  await rev.save();

  const mastery = await UserTopicMasteryModel.findOneAndUpdate(
    { userId: req.user!.userId, topicId: rev.topicId },
    {
      $setOnInsert: { subjectId: rev.subjectId },
      $inc: { revisionCount: 1 },
      $set: { lastRevisedAt: new Date() },
    },
    { upsert: true, new: true }
  );
  mastery.masteryScore = Math.min(100, mastery.masteryScore + 8);
  const next = adaptationEngineService.computeNextRevisionDate(mastery.masteryScore);
  mastery.nextRevisionAt = next.date;
  await mastery.save();

  await RevisionScheduleModel.create({
    userId: req.user!.userId,
    topicId: rev.topicId,
    subjectId: rev.subjectId,
    scheduledFor: next.date,
    intervalLabel: next.intervalLabel,
  });

  res.json({
    success: true,
    data: {
      updatedMastery: mastery.masteryScore,
      nextScheduledAt: next.date.toISOString(),
    },
  });
});

export const rescheduleRevision = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const rev = await RevisionScheduleModel.findOne({
    _id: req.params.id,
    userId: req.user!.userId,
  });
  if (!rev) throw new ApiError(404, 'Revision item not found.');
  rev.scheduledFor = new Date(req.body.newDate || Date.now() + 86400000);
  await rev.save();
  res.json({ success: true, data: rev });
});

export const getStudyPlans = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const plans = await StudyPlanModel.find({ userId: req.user!.userId })
    .sort({ createdAt: -1 })
    .lean();
  res.json({
    success: true,
    data: plans.map((p) => ({
      id: String(p._id),
      goal: p.goal,
      examDate: p.examDate,
      dailyStudyDurationMinutes: p.dailyStudyDurationMinutes,
      subjects: p.subjects,
      adaptationNote: p.adaptationNote,
      sessions: p.sessions.map((s) => ({
        id: String(s._id),
        day: s.day,
        date: s.date,
        subjectTitle: s.subjectTitle,
        topicTitle: s.topicTitle,
        durationMinutes: s.durationMinutes,
        activityType: s.activityType,
        completed: s.completed,
      })),
    })),
  });
});

export const createStudyPlan = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { goal, examDate, dailyStudyDurationMinutes = 45, subjects = [] } = req.body;
  const nodes = await adaptationEngineService.buildKnowledgeMap(req.user!.userId);
  const prioritized = [...nodes].sort((a, b) => a.masteryScore - b.masteryScore).slice(0, 5);

  const dayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const sessions = dayNames.map((day, idx) => {
    const targetNode = prioritized[idx % Math.max(1, prioritized.length)];
    return {
      day,
      date: new Date(Date.now() + idx * 86400000).toISOString().slice(0, 10),
      subjectTitle: targetNode?.subjectTitle || subjects[0] || 'Core Subject',
      topicTitle:
        idx === 4
          ? 'Spaced Revision & Weak Concept Review'
          : idx === 5
          ? 'Timed Mock Assessment'
          : targetNode?.title || 'Core Fundamentals',
      durationMinutes: Number(dailyStudyDurationMinutes),
      activityType: (idx === 4 ? 'Revision' : idx === 5 ? 'Mock Test' : 'Lesson') as
        | 'Lesson'
        | 'Revision'
        | 'Mock Test',
      completed: false,
    };
  });

  const plan = await StudyPlanModel.create({
    userId: req.user!.userId,
    goal,
    examDate,
    dailyStudyDurationMinutes,
    subjects,
    adaptationNote:
      'Prioritized lower-mastery topics earlier in the week, followed by Friday spaced revision and Saturday mock testing.',
    sessions,
  });

  res.status(201).json({ success: true, data: plan });
});

export const togglePlanSession = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const plan = await StudyPlanModel.findOne({ _id: req.params.id, userId: req.user!.userId });
  if (!plan) throw new ApiError(404, 'Study plan not found.');
  const session = plan.sessions.find((s) => String(s._id) === req.params.sessionId);
  if (session) session.completed = Boolean(req.body.completed);
  await plan.save();
  res.json({ success: true, data: plan });
});

export const tutorChat = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.userId;
  const { conversationId, message, context } = req.body;
  if (!message) throw new ApiError(400, 'Message is required.');

  const [user, nodes] = await Promise.all([
    UserModel.findById(userId).lean(),
    adaptationEngineService.buildKnowledgeMap(userId),
  ]);
  const weakTopics = nodes.filter((n) => n.masteryScore > 0 && n.masteryScore < 65).map((n) => n.title);

  const aiReply = await aiService.generateTutorReply({
    message,
    topic: context?.topic,
    weakTopics,
    explanationStyle: user?.preferences?.explanationStyle,
  });

  let conv = conversationId
    ? await AIConversationModel.findOne({ _id: conversationId, userId })
    : null;
  if (!conv) {
    conv = await AIConversationModel.create({
      userId,
      title: message.slice(0, 42),
      messages: [],
    });
  }

  const now = new Date().toISOString();
  const replyObj = {
    id: `msg-${Date.now()}`,
    role: 'assistant' as const,
    content: aiReply.text,
    timestamp: now,
  };

  conv.messages.push(
    { id: `u-${Date.now()}`, role: 'user', content: message, timestamp: now },
    replyObj
  );
  await conv.save();

  res.json({
    success: true,
    data: {
      conversationId: String(conv._id),
      reply: replyObj,
      usedFallback: aiReply.usedFallback,
    },
  });
});

export const getConversations = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const list = await AIConversationModel.find({ userId: req.user!.userId })
    .sort({ updatedAt: -1 })
    .limit(15)
    .lean();
  res.json({
    success: true,
    data: list.map((c) => ({
      id: String(c._id),
      title: c.title,
      updatedAt: c.updatedAt.toISOString(),
      messages: c.messages,
    })),
  });
});

export const clearConversation = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  await AIConversationModel.deleteOne({ _id: req.params.id, userId: req.user!.userId });
  res.json({ success: true, data: { cleared: true } });
});

export const explainConcept = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { concept, topic, subject, mode = 'simple_english' } = req.body;
  if (!concept) throw new ApiError(400, 'Concept is required.');
  const result = await aiService.explainConcept({ concept, topic, subject, mode });
  res.json({ success: true, data: result });
});

export const generateStudioContent = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { subject, topic, difficulty = 'Intermediate', language = 'English', toolType } = req.body;
  const content = await aiService.generateContent({
    subject,
    topic,
    difficulty,
    language,
    toolType,
  });

  const saved = await GeneratedContentModel.create({
    userId: req.user!.userId,
    title: `${toolType}: ${topic}`,
    subject,
    topic,
    difficulty,
    language,
    toolType,
    content,
  });

  res.status(201).json({
    success: true,
    data: {
      id: String(saved._id),
      title: saved.title,
      subject: saved.subject,
      topic: saved.topic,
      difficulty: saved.difficulty,
      language: saved.language,
      toolType: saved.toolType,
      content: saved.content,
      savedAt: saved.createdAt.toISOString(),
    },
  });
});

export const getSavedContent = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const docs = await GeneratedContentModel.find({ userId: req.user!.userId })
    .sort({ createdAt: -1 })
    .lean();
  res.json({
    success: true,
    data: docs.map((d) => ({
      id: String(d._id),
      title: d.title,
      subject: d.subject,
      topic: d.topic,
      difficulty: d.difficulty,
      language: d.language,
      toolType: d.toolType,
      content: d.content,
      savedAt: d.createdAt.toISOString(),
    })),
  });
});

export const updateSavedContent = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const doc = await GeneratedContentModel.findOneAndUpdate(
    { _id: req.params.id, userId: req.user!.userId },
    { content: req.body.content, ...(req.body.title ? { title: req.body.title } : {}) },
    { new: true }
  );
  if (!doc) throw new ApiError(404, 'Saved document not found.');
  res.json({
    success: true,
    data: {
      id: String(doc._id),
      title: doc.title,
      subject: doc.subject,
      topic: doc.topic,
      difficulty: doc.difficulty,
      language: doc.language,
      toolType: doc.toolType,
      content: doc.content,
      savedAt: doc.createdAt.toISOString(),
    },
  });
});

export const generateMockExam = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { subjectId, difficulty = 'Intermediate', durationMinutes = 20, questionCount = 8 } = req.body;
  const filter = subjectId ? { subjectId } : {};
  let questions = await QuestionModel.find(filter).limit(Number(questionCount) * 2).lean();
  if (questions.length === 0) questions = await QuestionModel.find().limit(Number(questionCount)).lean();
  const picked = questions.sort(() => Math.random() - 0.5).slice(0, Number(questionCount));
  const subject = subjectId ? await SubjectModel.findById(subjectId).lean() : null;

  const exam = await QuizModel.create({
    userId: req.user!.userId,
    subjectId: subject?._id,
    difficulty,
    questionIds: picked.map((q) => q._id),
    isMockExam: true,
    timeLimitSeconds: Number(durationMinutes) * 60,
  });

  res.status(201).json({
    success: true,
    data: {
      quizId: String(exam._id),
      subjectTitle: subject?.title || 'Mock Examination',
      topicTitle: 'Comprehensive Mock Exam',
      initialDifficulty: difficulty,
      startedAt: new Date().toISOString(),
      timeLimitSeconds: Number(durationMinutes) * 60,
      isMockExam: true,
      questions: picked.map((q) => ({
        id: String(q._id),
        type: q.type,
        prompt: q.prompt,
        options: q.options,
        correctAnswer: q.correctAnswer,
        explanation: q.explanation,
        difficulty: q.difficulty,
        topicId: String(q.topicId),
        topicTitle: 'Exam Topic',
        skillTested: q.skillTested,
      })),
    },
  });
});

export const getAchievements = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.userId;
  const [unlockedDocs, user, attempts, masteries] = await Promise.all([
    AchievementModel.find({ userId }).lean(),
    UserModel.findById(userId).lean(),
    QuizAttemptModel.countDocuments({ userId }),
    UserTopicMasteryModel.find({ userId }).lean(),
  ]);

  const unlockedSet = new Set(unlockedDocs.map((a) => a.code));
  const masteredCount = masteries.filter((m) => m.masteryScore >= 85).length;

  const catalog = [
    {
      id: 'FIRST_LESSON',
      title: 'First Lesson Completed',
      description: 'Complete your first lesson in the Learning Workspace.',
      unlocked: unlockedSet.has('FIRST_LESSON') || masteries.length > 0,
      progress: masteries.length > 0 ? 1 : 0,
      target: 1,
    },
    {
      id: 'FIVE_TOPICS',
      title: '5 Topics Learned',
      description: 'Study and practice at least 5 topics.',
      unlocked: masteries.length >= 5,
      progress: masteries.length,
      target: 5,
    },
    {
      id: 'TEN_QUIZZES',
      title: '10 Quizzes Completed',
      description: 'Complete 10 adaptive quizzes.',
      unlocked: attempts >= 10,
      progress: attempts,
      target: 10,
    },
    {
      id: 'STREAK_7',
      title: 'Consistent Learner',
      description: 'Maintain a 7-day learning streak.',
      unlocked: (user?.streakDays ?? 1) >= 7,
      progress: user?.streakDays ?? 1,
      target: 7,
    },
    {
      id: 'TOPIC_MASTER',
      title: 'Topic Master',
      description: 'Achieve 85%+ mastery on a topic.',
      unlocked: masteredCount >= 1,
      progress: masteredCount,
      target: 1,
    },
  ];

  res.json({ success: true, data: catalog });
});

export const getAdminOverview = asyncHandler(async (_req, res: Response) => {
  const [
    totalStudents,
    totalCourses,
    totalTopics,
    totalQuizAttempts,
    masteries,
  ] = await Promise.all([
    UserModel.countDocuments({ role: 'student' }),
    CourseModel.countDocuments(),
    TopicModel.countDocuments(),
    QuizAttemptModel.countDocuments(),
    UserTopicMasteryModel.find().lean(),
  ]);

  const averageMastery =
    masteries.length > 0
      ? Math.round(masteries.reduce((a, b) => a + b.masteryScore, 0) / masteries.length)
      : 0;

  res.json({
    success: true,
    data: {
      totalStudents,
      activeStudents: totalStudents,
      totalCourses,
      totalTopics,
      totalQuizAttempts,
      averageMastery,
    },
  });
});

export const createAdminSubject = asyncHandler(async (req, res: Response) => {
  const { title, description, icon } = req.body;
  if (!title) throw new ApiError(400, 'Subject title is required.');
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const subject = await SubjectModel.create({ title, slug, description, icon });
  const course = await CourseModel.create({
    subjectId: subject._id,
    title: `${title} Core Track`,
    order: 1,
  });
  await ModuleModel.create({
    subjectId: subject._id,
    courseId: course._id,
    title: 'Module 1: Foundations',
    order: 1,
  });
  res.status(201).json({ success: true, data: subject });
});
