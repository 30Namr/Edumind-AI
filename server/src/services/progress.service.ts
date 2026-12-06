import { query, type Queryable } from '../db';

/**
 * Keeps the learner's per-course numbers (learning_progress) and enrollment status in step with
 * what they have actually completed. Call it whenever a lesson is completed.
 */
export const progressService = {
  async refreshCourse(userId: string, courseId: string, db?: Queryable) {
    const q = db ?? { query };
    const { rows } = await q.query<{ completedLessons: number; totalLessons: number; progressPercentage: number }>(
      `insert into learning_progress (user_id, course_id, completed_lessons, total_lessons, progress_percentage, updated_at)
       select $1, $2, done.n, total.n, case when total.n = 0 then 0 else round(100.0 * done.n / total.n)::int end, now()
         from (select count(*)::int as n from lesson_progress where user_id = $1 and course_id = $2 and completed) done,
              (select count(*)::int as n from lessons where course_id = $2) total
       on conflict (user_id, course_id) do update
          set completed_lessons = excluded.completed_lessons, total_lessons = excluded.total_lessons,
              progress_percentage = excluded.progress_percentage, updated_at = now()
       returning completed_lessons, total_lessons, progress_percentage`,
      [userId, courseId]
    );
    const progress = rows[0];

    // Studying a course enrols you in it; finishing every lesson completes the enrollment.
    await q.query(
      `insert into enrollments (user_id, course_id, status) values ($1, $2, $3)
       on conflict (user_id, course_id) do update
          set status = case when excluded.status = 'completed' then 'completed'
                            when enrollments.status in ('completed', 'dropped') then 'active'
                            else enrollments.status end`,
      [userId, courseId, progress.totalLessons > 0 && progress.completedLessons >= progress.totalLessons ? 'completed' : 'active']
    );
    return progress;
  },
};
