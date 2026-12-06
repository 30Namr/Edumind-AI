import type { Response } from 'express';
import {
  SubjectModel,
  CourseModel,
  ModuleModel,
  TopicModel,
  LessonModel,
  UserTopicMasteryModel,
  StudySessionModel,
  RevisionScheduleModel,
  UserModel,
  AchievementModel,
} from '../models';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';
import { adaptationEngineService } from '../services/adaptationEngine.service';
import type { AuthenticatedRequest } from '../middleware/auth.middleware';

export const getSubjects = asyncHandler(async (_req, res: Response) => {
  const subjects = await SubjectModel.find().sort({ createdAt: 1 }).lean();
  const payload = await Promise.all(
    subjects.map(async (s) => {
      const [courseCount, topicCount] = await Promise.all([
        CourseModel.countDocuments({ subjectId: s._id }),
        TopicModel.countDocuments({ subjectId: s._id }),
      ]);
      return {
        id: String(s._id),
        title: s.title,
        slug: s.slug,
        description: s.description,
        icon: s.icon,
        courseCount,
        topicCount,
      };
    })
  );
  res.json({ success: true, data: payload });
});

export const getSubjectById = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const subject = await SubjectModel.findById(req.params.id).lean();
  if (!subject) throw new ApiError(404, 'Subject not found.');

  const [courses, modules, mappedNodes] = await Promise.all([
    CourseModel.find({ subjectId: subject._id }).sort({ order: 1 }).lean(),
    ModuleModel.find({ subjectId: subject._id }).sort({ order: 1 }).lean(),
    adaptationEngineService.buildKnowledgeMap(req.user!.userId, String(subject._id)),
  ]);

  const structuredCourses = courses.map((c) => ({
    id: String(c._id),
    title: c.title,
    modules: modules
      .filter((m) => String(m.courseId) === String(c._id))
      .map((m) => ({
        id: String(m._id),
        title: m.title,
        topics: mappedNodes.filter((n) => {
          return true;
        }),
      })),
  }));

  res.json({
    success: true,
    data: {
      subject: {
        id: String(subject._id),
        title: subject.title,
        slug: subject.slug,
        description: subject.description,
        icon: subject.icon,
        courseCount: courses.length,
        topicCount: mappedNodes.length,
      },
      courses: structuredCourses,
    },
  });
});

export const getTopics = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const subjectId = req.query.subjectId as string | undefined;
  const search = (req.query.search as string | undefined)?.toLowerCase();
  let nodes = await adaptationEngineService.buildKnowledgeMap(req.user!.userId, subjectId);
  if (search) {
    nodes = nodes.filter((n) => n.title.toLowerCase().includes(search));
  }
  res.json({ success: true, data: nodes });
});

export const getTopicById = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const topic = await TopicModel.findById(req.params.id).lean();
  if (!topic) throw new ApiError(404, 'Topic not found.');

  const [lessons, masteryDoc, nodes] = await Promise.all([
    LessonModel.find({ topicId: topic._id }).lean(),
    UserTopicMasteryModel.findOne({ userId: req.user!.userId, topicId: topic._id }).lean(),
    adaptationEngineService.buildKnowledgeMap(req.user!.userId, String(topic.subjectId)),
  ]);

  const completedSet = new Set((masteryDoc?.lessonsCompletedIds || []).map(String));
  const node = nodes.find((n) => n.id === String(topic._id));

  res.json({
    success: true,
    data: {
      topic: node,
      lessons: lessons.map((l) => ({
        id: String(l._id),
        topicId: String(l.topicId),
        title: l.title,
        durationMinutes: l.durationMinutes,
        introduction: l.introduction,
        objectives: l.objectives,
        simpleExplanation: l.simpleExplanation,
        detailedExplanation: l.detailedExplanation,
        realWorldExample: l.realWorldExample,
        codeExample: l.codeExample,
        importantPoints: l.importantPoints,
        summary: l.summary,
        completed: completedSet.has(String(l._id)),
        practiceQuestions: l.practiceQuestions || [],
      })),
      quizHistory: [],
    },
  });
});

export const completeLesson = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const lesson = await LessonModel.findById(req.params.id);
  if (!lesson) throw new ApiError(404, 'Lesson not found.');

  const topic = await TopicModel.findById(lesson.topicId);
  if (!topic) throw new ApiError(404, 'Parent topic not found.');

  const userId = req.user!.userId;
  const minutes = Math.max(5, Number(req.body.timeSpentMinutes || lesson.durationMinutes || 15));

  const mastery = await UserTopicMasteryModel.findOneAndUpdate(
    { userId, topicId: topic._id },
    {
      $setOnInsert: { subjectId: topic.subjectId },
      $addToSet: { lessonsCompletedIds: lesson._id },
      $set: { lastStudiedAt: new Date() },
    },
    { upsert: true, new: true }
  );

  mastery.masteryScore = Math.min(100, Math.max(mastery.masteryScore, 45) + 15);
  const nextRev = adaptationEngineService.computeNextRevisionDate(mastery.masteryScore);
  mastery.nextRevisionAt = nextRev.date;
  await mastery.save();

  await RevisionScheduleModel.findOneAndUpdate(
    { userId, topicId: topic._id, completed: false },
    {
      subjectId: topic.subjectId,
      scheduledFor: nextRev.date,
      intervalLabel: nextRev.intervalLabel,
    },
    { upsert: true }
  );

  const dateKey = new Date().toISOString().slice(0, 10);
  await StudySessionModel.create({
    userId,
    topicId: topic._id,
    activityType: 'lesson',
    durationMinutes: minutes,
    dateKey,
  });

  await UserModel.findByIdAndUpdate(userId, { $inc: { totalStudyMinutes: minutes } });

  await AchievementModel.findOneAndUpdate(
    { userId, code: 'FIRST_LESSON' },
    {
      $setOnInsert: {
        title: 'First Lesson Completed',
        description: 'Completed your first structured lesson in EduMind AI.',
      },
    },
    { upsert: true }
  );

  res.json({
    success: true,
    data: { completed: true, masteryScore: mastery.masteryScore },
  });
});
