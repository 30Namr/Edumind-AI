import type { Response } from 'express';
import { isUuid } from '../db';
import type { AuthenticatedRequest } from '../middleware/auth.middleware';
import { quizService } from '../services/quiz.service';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';

const DIFFICULTIES = ['Beginner', 'Intermediate', 'Advanced'] as const;
type Difficulty = (typeof DIFFICULTIES)[number];

const difficultyOf = (value: unknown): Difficulty => (DIFFICULTIES.includes(value as Difficulty) ? (value as Difficulty) : 'Intermediate');
const countOf = (value: unknown, fallback: number) => Math.min(20, Math.max(1, Math.round(Number(value) || fallback)));
const idOf = (value: unknown) => (isUuid(value) ? value : undefined);

export const generateQuiz = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { subjectId, topicId, difficulty, questionCount } = req.body ?? {};
  const quiz = await quizService.generate({
    userId: req.user!.userId,
    courseId: idOf(subjectId),
    lessonId: idOf(topicId),
    difficulty: difficultyOf(difficulty),
    questionCount: countOf(questionCount, 6),
  });
  res.status(201).json({ success: true, data: quiz });
});

export const generateMockExam = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { subjectId, difficulty, durationMinutes, questionCount } = req.body ?? {};
  const minutes = Math.min(180, Math.max(1, Math.round(Number(durationMinutes) || 20)));
  const exam = await quizService.generate({
    userId: req.user!.userId,
    courseId: idOf(subjectId),
    difficulty: difficultyOf(difficulty),
    questionCount: countOf(questionCount, 8),
    isMockExam: true,
    timeLimitSeconds: minutes * 60,
  });
  res.status(201).json({ success: true, data: exam });
});

/** Used by both /quizzes/:id/submit and /exams/:id/submit. */
export const submitQuiz = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!isUuid(req.params.id)) throw new ApiError(404, 'Quiz session not found.');
  const { answers, timeTakenSeconds } = req.body ?? {};
  const result = await quizService.submit(req.user!.userId, req.params.id, answers, timeTakenSeconds);
  res.json({ success: true, data: result });
});

export const getQuizHistory = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  res.json({ success: true, data: await quizService.history(req.user!.userId) });
});
