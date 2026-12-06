import type { Response } from 'express';
import { isUniqueViolation, isUuid, query, queryOne, transaction } from '../db';
import type { AuthenticatedRequest } from '../middleware/auth.middleware';
import { courseModel, type Difficulty } from '../models/course.model';
import { userModel } from '../models/user.model';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';
import { formatAccount } from '../utils/formatAccount';

const DIFFICULTIES: Difficulty[] = ['Beginner', 'Intermediate', 'Advanced'];
const QUESTION_TYPES = ['mcq', 'true_false', 'fill_blank', 'scenario', 'conceptual'];

const requiredText = (value: unknown, label: string, max: number): string => {
  if (typeof value !== 'string' || !value.trim()) throw new ApiError(400, `${label} is required.`);
  return value.trim().slice(0, max);
};

export const getAdminOverview = asyncHandler(async (_req, res: Response) => {
  const stats = await queryOne<{
    totalStudents: number;
    activeStudents: number;
    totalCourses: number;
    totalTopics: number;
    totalQuizAttempts: number;
    averageMastery: number;
  }>(
    `select (select count(*)::int from users where role = 'student') as total_students,
            (select count(distinct user_id)::int from study_sessions where date_key >= current_date - 30) as active_students,
            (select count(*)::int from courses) as total_courses,
            (select count(*)::int from lessons) as total_topics,
            (select count(*)::int from quiz_results) as total_quiz_attempts,
            (select coalesce(round(avg(mastery_score))::int, 0) from lesson_progress) as average_mastery`
  );
  res.json({ success: true, data: stats });
});

export const getStudents = asyncHandler(async (_req, res: Response) => {
  res.json({ success: true, data: (await userModel.listStudents()).map(formatAccount) });
});

/** A "subject" in the admin UI is a course. */
export const createCourse = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { title, description, icon, category, difficultyLevel } = req.body ?? {};
  const cleanTitle = requiredText(title, 'Subject title', 80);
  if (difficultyLevel !== undefined && !DIFFICULTIES.includes(difficultyLevel)) throw new ApiError(400, 'Difficulty must be Beginner, Intermediate or Advanced.');

  try {
    const course = await courseModel.create({
      title: cleanTitle,
      description: typeof description === 'string' ? description.trim().slice(0, 500) : '',
      icon: typeof icon === 'string' ? icon.slice(0, 40) : undefined,
      category: typeof category === 'string' ? category.trim().slice(0, 60) : undefined,
      difficultyLevel,
    });
    res.status(201).json({
      success: true,
      data: { ...course, courseCount: 1, topicCount: 0, lessonCount: 0 },
    });
  } catch (err) {
    if (isUniqueViolation(err)) throw new ApiError(409, 'A course with this title already exists.');
    throw err;
  }
});

export const deleteCourse = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!isUuid(req.params.id) || !(await courseModel.remove(req.params.id))) throw new ApiError(404, 'Course not found.');
  res.json({ success: true, data: { deleted: true } });
});

/** A "topic" in the admin UI is a lesson in a course. */
export const createLesson = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { subjectId, title, prerequisites, durationMinutes, content } = req.body ?? {};
  if (!isUuid(subjectId) || !(await courseModel.findById(subjectId))) throw new ApiError(404, 'Course not found.');
  const cleanTitle = requiredText(title, 'Lesson title', 120);
  const prerequisiteIds = (Array.isArray(prerequisites) ? prerequisites : []).filter(isUuid);

  try {
    const lesson = await transaction((tx) =>
      courseModel.createLesson(
        {
          courseId: subjectId,
          title: cleanTitle,
          durationMinutes: Math.min(600, Math.max(1, Math.round(Number(durationMinutes) || 15))),
          content: typeof content === 'object' && content ? content : { introduction: '', simpleExplanation: '', detailedExplanation: '' },
          prerequisiteIds,
        },
        tx
      )
    );
    res.status(201).json({ success: true, data: { id: lesson.id, subjectId, title: lesson.title, order: lesson.lessonOrder } });
  } catch (err) {
    if (isUniqueViolation(err)) throw new ApiError(409, 'This course already has a lesson with that title.');
    throw err;
  }
});

export const createQuestion = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { topicId, type = 'mcq', prompt, options = [], correctAnswer, explanation, difficulty = 'Beginner', skillTested = 'Core Concept' } = req.body ?? {};
  const lesson = isUuid(topicId) ? await courseModel.findLesson(topicId) : undefined;
  if (!lesson) throw new ApiError(404, 'Lesson not found.');
  if (!QUESTION_TYPES.includes(type)) throw new ApiError(400, 'Unknown question type.');
  if (!DIFFICULTIES.includes(difficulty)) throw new ApiError(400, 'Difficulty must be Beginner, Intermediate or Advanced.');
  const choices = (Array.isArray(options) ? options : []).filter((o): o is string => typeof o === 'string' && o.trim() !== '').slice(0, 10);
  const answer = requiredText(correctAnswer, 'Correct answer', 500);
  if (type === 'mcq' && !choices.includes(answer)) throw new ApiError(400, 'The correct answer must be one of the options.');

  try {
    const created = await query<{ id: string }>(
      `insert into questions (course_id, lesson_id, type, prompt, options, correct_answer, explanation, difficulty, skill_tested)
       values ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9) returning id`,
      [lesson.courseId, lesson.id, type, requiredText(prompt, 'Question', 1000), JSON.stringify(choices), answer, requiredText(explanation, 'Explanation', 1000), difficulty, String(skillTested).slice(0, 120)]
    );
    res.status(201).json({ success: true, data: { id: created.rows[0].id } });
  } catch (err) {
    if (isUniqueViolation(err)) throw new ApiError(409, 'That question already exists for this lesson.');
    throw err;
  }
});
