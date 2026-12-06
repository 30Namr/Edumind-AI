import { type Queryable } from '../db';

export type ActivityType = 'lesson' | 'quiz' | 'revision' | 'tutor';

/**
 * Records that the learner studied, and keeps their statistics right:
 *   - adds the minutes to their total study time
 *   - extends the daily streak (same day: unchanged, next day: +1, longer gap: restarts at 1)
 */
export const activityService = {
  async recordStudy(tx: Queryable, userId: string, activity: { type: ActivityType; minutes: number; lessonId?: string | null }) {
    const minutes = Math.max(1, Math.round(activity.minutes));
    await tx.query(
      'insert into study_sessions (user_id, lesson_id, activity_type, duration_minutes) values ($1, $2, $3, $4)',
      [userId, activity.lessonId ?? null, activity.type, minutes]
    );
    await tx.query(
      `update user_profiles set
         streak_days = case when last_active_date = current_date then streak_days
                            when last_active_date = current_date - 1 then streak_days + 1
                            else 1 end,
         last_active_date = current_date,
         total_study_minutes = total_study_minutes + $2,
         updated_at = now()
       where user_id = $1`,
      [userId, minutes]
    );
  },
};
