import type { Response } from 'express';
import { isUuid, query } from '../db';
import type { AuthenticatedRequest } from '../middleware/auth.middleware';
import { courseModel, type CourseRow, type LessonRow } from '../models/course.model';
import { enrollmentModel } from '../models/enrollment.model';
import { adaptationEngineService } from '../services/adaptationEngine.service';
import { lessonService } from '../services/lesson.service';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';

/** A course as the frontend's "subject" card: counts plus this learner's enrollment and progress. */
function formatCourse(c: CourseRow, extras: { lessonCount: number; enrolled?: boolean; status?: string; completedLessons?: number; progressPercentage?: number }) {
  return {
    id: c.id,
    title: c.title,
    slug: c.slug,
    description: c.description,
    icon: c.icon,
    category: c.category,
    difficultyLevel: c.difficultyLevel,
    courseCount: 1,
    topicCount: extras.lessonCount,
    lessonCount: extras.lessonCount,
    enrolled: extras.enrolled ?? false,
    enrollmentStatus: extras.status ?? null,
    completedLessons: extras.completedLessons ?? 0,
    progressPercentage: extras.progressPercentage ?? 0,
  };
}

/** Flattens the stored lesson JSON into the shape the lesson viewer uses. */
function formatLesson(l: LessonRow, completed: boolean) {
  const c = l.content ?? {};
  return {
    id: l.id,
    topicId: l.id,
    courseId: l.courseId,
    title: c.heading ?? l.title,
    durationMinutes: l.durationMinutes,
    introduction: c.introduction ?? '',
    objectives: c.objectives ?? [],
    simpleExplanation: c.simpleExplanation ?? '',
    detailedExplanation: c.detailedExplanation ?? '',
    realWorldExample: c.realWorldExample ?? '',
    codeExample: c.codeExample,
    importantPoints: c.importantPoints ?? [],
    summary: c.summary ?? '',
    completed,
    practiceQuestions: c.practiceQuestions ?? [],
  };
}

async function loadLesson(id: string) {
  const lesson = isUuid(id) ? await courseModel.findLesson(id) : undefined;
  if (!lesson) throw new ApiError(404, 'Lesson not found.');
  return lesson;
}

export const getSubjects = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const [courses, enrollments] = await Promise.all([courseModel.listWithCounts(), enrollmentModel.listForUser(req.user!.userId)]);
  const byCourse = new Map(enrollments.map((e) => [e.courseId, e]));
  res.json({
    success: true,
    data: courses.map((c) => {
      const e = byCourse.get(c.id);
      return formatCourse(c, {
        lessonCount: c.lessonCount,
        enrolled: Boolean(e),
        status: e?.status,
        completedLessons: e?.completedLessons,
        progressPercentage: e?.progressPercentage,
      });
    }),
  });
});

export const getSubjectById = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const course = isUuid(req.params.id) ? await courseModel.findById(req.params.id) : undefined;
  if (!course) throw new ApiError(404, 'Course not found.');

  const [nodes, enrollments] = await Promise.all([
    adaptationEngineService.buildKnowledgeMap(req.user!.userId, course.id),
    enrollmentModel.listForUser(req.user!.userId),
  ]);
  const e = enrollments.find((x) => x.courseId === course.id);

  res.json({
    success: true,
    data: {
      subject: formatCourse(course, {
        lessonCount: nodes.length,
        enrolled: Boolean(e),
        status: e?.status,
        completedLessons: e?.completedLessons,
        progressPercentage: e?.progressPercentage,
      }),
      // The frontend still expects courses -> modules -> topics; a course is now a single group.
      courses: [
        {
          id: course.id,
          title: course.title,
          modules: [{ id: `${course.id}-lessons`, title: 'Core Concepts & Practice', topics: nodes }],
        },
      ],
    },
  });
});

export const getTopics = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const subjectId = typeof req.query.subjectId === 'string' && isUuid(req.query.subjectId) ? req.query.subjectId : undefined;
  const search = typeof req.query.search === 'string' ? req.query.search.toLowerCase() : undefined;

  let nodes = await adaptationEngineService.buildKnowledgeMap(req.user!.userId, subjectId);
  if (search) nodes = nodes.filter((n) => n.title.toLowerCase().includes(search));
  res.json({ success: true, data: nodes });
});

export const getTopicById = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const lesson = await loadLesson(String(req.params.id));
  const [nodes, progress, history] = await Promise.all([
    adaptationEngineService.buildKnowledgeMap(req.user!.userId, lesson.courseId),
    query<{ completed: boolean }>('select completed from lesson_progress where user_id = $1 and lesson_id = $2', [req.user!.userId, lesson.id]),
    query<{ id: string; score: number; accuracy: number; createdAt: Date }>(
      `select id, correct_answers as score, score as accuracy, completed_at as created_at
         from quiz_results where user_id = $1 and lesson_id = $2 order by completed_at desc limit 10`,
      [req.user!.userId, lesson.id]
    ),
  ]);

  res.json({
    success: true,
    data: {
      topic: nodes.find((n) => n.id === lesson.id),
      lessons: [formatLesson(lesson, progress.rows[0]?.completed ?? false)],
      quizHistory: history.rows.map((h) => ({ ...h, createdAt: h.createdAt.toISOString() })),
    },
  });
});

export const getLessonById = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const lesson = await loadLesson(String(req.params.id));
  const progress = await query<{ completed: boolean }>('select completed from lesson_progress where user_id = $1 and lesson_id = $2', [
    req.user!.userId,
    lesson.id,
  ]);
  res.json({ success: true, data: formatLesson(lesson, progress.rows[0]?.completed ?? false) });
});

export const completeLesson = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  await loadLesson(String(req.params.id));
  const result = await lessonService.complete(req.user!.userId, String(req.params.id), req.body?.timeSpentMinutes);
  res.json({ success: true, data: result });
});

// ---- enrollments -----------------------------------------------------------------------------

export const enrollInCourse = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const course = isUuid(req.params.id) ? await courseModel.findById(req.params.id) : undefined;
  if (!course) throw new ApiError(404, 'Course not found.');
  await enrollmentModel.enroll(req.user!.userId, course.id);
  const enrollment = (await enrollmentModel.listForUser(req.user!.userId)).find((e) => e.courseId === course.id);
  res.status(201).json({ success: true, data: enrollment });
});

export const leaveCourse = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!isUuid(req.params.id) || !(await enrollmentModel.drop(req.user!.userId, String(req.params.id)))) {
    throw new ApiError(404, 'You are not enrolled in that course.');
  }
  res.json({ success: true, data: { dropped: true } });
});

export const getMyEnrollments = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  res.json({ success: true, data: await enrollmentModel.listForUser(req.user!.userId) });
});
