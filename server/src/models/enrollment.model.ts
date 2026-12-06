import { query, type Queryable } from '../db';

export interface EnrollmentRow {
  id: string;
  courseId: string;
  courseTitle: string;
  slug: string;
  status: 'active' | 'completed' | 'dropped';
  enrollmentDate: Date;
  completedLessons: number;
  totalLessons: number;
  progressPercentage: number;
}

export const enrollmentModel = {
  /** Enrols the learner (does nothing if already enrolled; re-activates a dropped enrollment). */
  async enroll(userId: string, courseId: string, db?: Queryable): Promise<void> {
    await (db ?? { query }).query(
      `insert into enrollments (user_id, course_id) values ($1, $2)
       on conflict (user_id, course_id)
       do update set status = case when enrollments.status = 'dropped' then 'active' else enrollments.status end`,
      [userId, courseId]
    );
  },

  async enrollByTitles(userId: string, titles: string[], db?: Queryable): Promise<void> {
    if (titles.length === 0) return;
    await (db ?? { query }).query(
      `insert into enrollments (user_id, course_id)
       select $1, c.id from courses c where lower(c.title) = any($2::text[])
       on conflict (user_id, course_id) do nothing`,
      [userId, titles.map((t) => t.toLowerCase())]
    );
  },

  async drop(userId: string, courseId: string): Promise<boolean> {
    const res = await query("update enrollments set status = 'dropped' where user_id = $1 and course_id = $2", [userId, courseId]);
    return res.rowCount > 0;
  },

  /** The learner's enrollments with how far they have got in each course. */
  listForUser: async (userId: string, includeDropped = false) =>
    (
      await query<EnrollmentRow>(
        `select e.id, e.course_id, c.title as course_title, c.slug, e.status, e.enrollment_date,
                coalesce(lp.completed_lessons, 0) as completed_lessons,
                coalesce(lp.total_lessons, (select count(*)::int from lessons l where l.course_id = c.id)) as total_lessons,
                coalesce(lp.progress_percentage, 0) as progress_percentage
           from enrollments e
           join courses c on c.id = e.course_id
           left join learning_progress lp on lp.user_id = e.user_id and lp.course_id = e.course_id
          where e.user_id = $1 ${includeDropped ? '' : "and e.status <> 'dropped'"}
          order by e.enrollment_date desc`,
        [userId]
      )
    ).rows,
};
