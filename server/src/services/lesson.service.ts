import { transaction } from '../db';
import { achievementModel } from '../models/achievement.model';
import { courseModel } from '../models/course.model';
import { ApiError } from '../utils/ApiError';
import { activityService } from './activity.service';
import { adaptationEngineService } from './adaptationEngine.service';
import { progressService } from './progress.service';

export const lessonService = {
  /**
   * Marks a lesson done. In one transaction this updates: the lesson's mastery, the spaced-revision
   * schedule, study minutes + streak, the first-lesson badge and the course progress/enrollment.
   */
  async complete(userId: string, lessonId: string, timeSpentMinutes?: number) {
    const lesson = await courseModel.findLesson(lessonId);
    if (!lesson) throw new ApiError(404, 'Lesson not found.');
    const minutes = Math.max(5, Number(timeSpentMinutes || lesson.durationMinutes || 15));

    return transaction(async (tx) => {
      const { rows } = await tx.query<{ masteryScore: number; completed: boolean }>(
        'select mastery_score, completed from lesson_progress where user_id = $1 and lesson_id = $2 for update',
        [userId, lessonId]
      );
      const previous = rows[0];
      // The first completion is worth +15 mastery (starting from at least 45). Repeats add no mastery,
      // so a lesson can't be farmed by clicking "complete" again and again.
      const masteryScore = previous?.completed
        ? previous.masteryScore
        : Math.min(100, Math.max(previous?.masteryScore ?? 0, 45) + 15);
      const nextRevision = adaptationEngineService.computeNextRevisionDate(masteryScore);

      await tx.query(
        `insert into lesson_progress
           (user_id, lesson_id, course_id, mastery_score, completed, completed_at, last_studied_at, next_revision_at)
         values ($1, $2, $3, $4, true, now(), now(), $5)
         on conflict (user_id, lesson_id) do update
            set mastery_score = excluded.mastery_score, completed = true,
                completed_at = coalesce(lesson_progress.completed_at, now()),
                last_studied_at = now(), next_revision_at = excluded.next_revision_at, updated_at = now()`,
        [userId, lessonId, lesson.courseId, masteryScore, nextRevision.date]
      );

      await tx.query(
        `insert into revision_schedule (user_id, lesson_id, course_id, scheduled_for, interval_label)
         values ($1, $2, $3, $4, $5)
         on conflict (user_id, lesson_id) where completed = false
         do update set scheduled_for = excluded.scheduled_for, interval_label = excluded.interval_label`,
        [userId, lessonId, lesson.courseId, nextRevision.date, nextRevision.intervalLabel]
      );

      await activityService.recordStudy(tx, userId, { type: 'lesson', minutes, lessonId });
      await achievementModel.unlock(userId, 'FIRST_LESSON', 'First Lesson Completed', 'Completed your first structured lesson in EduMind AI.', tx);
      const courseProgress = await progressService.refreshCourse(userId, lesson.courseId, tx);

      return { completed: true, masteryScore, courseProgress };
    });
  },
};
