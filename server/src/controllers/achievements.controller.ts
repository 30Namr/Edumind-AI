import type { Response } from 'express';
import { queryOne } from '../db';
import type { AuthenticatedRequest } from '../middleware/auth.middleware';
import { achievementModel } from '../models/achievement.model';
import { userModel } from '../models/user.model';
import { asyncHandler } from '../utils/asyncHandler';

export const getAchievements = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.userId;
  const [unlocked, account, stats] = await Promise.all([
    achievementModel.listForUser(userId),
    userModel.findAccount(userId),
    queryOne<{ quizzes: number; lessonsStudied: number; lessonsMastered: number }>(
      `select (select count(*)::int from quiz_results where user_id = $1) as quizzes,
              (select count(*)::int from lesson_progress where user_id = $1) as lessons_studied,
              (select count(*)::int from lesson_progress where user_id = $1 and mastery_score >= 85) as lessons_mastered`,
      [userId]
    ),
  ]);

  const unlockedCodes = new Set(unlocked.map((a) => a.code));
  const streak = account?.streakDays ?? 1;
  const { quizzes = 0, lessonsStudied = 0, lessonsMastered = 0 } = stats ?? {};

  const catalog = [
    { id: 'FIRST_LESSON', title: 'First Lesson Completed', description: 'Complete your first lesson in the Learning Workspace.', progress: lessonsStudied > 0 ? 1 : 0, target: 1 },
    { id: 'FIVE_TOPICS', title: '5 Topics Learned', description: 'Study and practice at least 5 topics.', progress: lessonsStudied, target: 5 },
    { id: 'TEN_QUIZZES', title: '10 Quizzes Completed', description: 'Complete 10 adaptive quizzes.', progress: quizzes, target: 10 },
    { id: 'STREAK_7', title: 'Consistent Learner', description: 'Maintain a 7-day learning streak.', progress: streak, target: 7 },
    { id: 'TOPIC_MASTER', title: 'Topic Master', description: 'Achieve 85%+ mastery on a topic.', progress: lessonsMastered, target: 1 },
  ].map((a) => ({ ...a, unlocked: unlockedCodes.has(a.id) || a.progress >= a.target }));

  // Remember newly earned badges (and when) so they stay unlocked even if progress later changes.
  for (const a of catalog) {
    if (a.unlocked && !unlockedCodes.has(a.id)) await achievementModel.unlock(userId, a.id, a.title, a.description);
  }

  res.json({ success: true, data: catalog });
});
