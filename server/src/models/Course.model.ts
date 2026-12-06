import { query, queryOne, type Queryable } from '../db';

export type Difficulty = 'Beginner' | 'Intermediate' | 'Advanced';

export interface CourseRow {
  id: string;
  title: string;
  slug: string;
  description: string;
  category: string;
  difficultyLevel: Difficulty;
  icon: string;
  createdAt: Date;
}

/** The structured body of a lesson, stored as JSON in lessons.content. */
export interface LessonContent {
  introduction?: string;
  objectives?: string[];
  simpleExplanation?: string;
  detailedExplanation?: string;
  realWorldExample?: string;
  codeExample?: { language: string; code: string; caption?: string };
  importantPoints?: string[];
  summary?: string;
  heading?: string;
  practiceQuestions?: {
    id: string;
    prompt: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  }[];
}

export interface LessonRow {
  id: string;
  courseId: string;
  title: string;
  content: LessonContent;
  lessonOrder: number;
  durationMinutes: number;
}

const COURSE_COLUMNS = 'id, title, slug, description, category, difficulty_level, icon, created_at';
const LESSON_COLUMNS = 'l.id, l.course_id, l.title, l.content, l.lesson_order, l.duration_minutes';

export const slugify = (title: string) =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export const courseModel = {
  listWithCounts: async () =>
    (
      await query<CourseRow & { lessonCount: number }>(
        `select c.id, c.title, c.slug, c.description, c.category, c.difficulty_level, c.icon, c.created_at,
                (select count(*)::int from lessons l where l.course_id = c.id) as lesson_count
           from courses c order by c.sort_order, c.created_at, c.title`
      )
    ).rows,

  findById: (id: string, db?: Queryable) =>
    (db ?? { query }).query<CourseRow>(`select ${COURSE_COLUMNS} from courses where id = $1`, [id]).then((r) => r.rows[0]),

  /** Case-insensitive match on course titles (used to turn "preferred subjects" into enrollments). */
  findByTitles: async (titles: string[]) =>
    titles.length === 0
      ? []
      : (await query<CourseRow>(`select ${COURSE_COLUMNS} from courses where lower(title) = any($1::text[]) order by sort_order, created_at`, [titles.map((t) => t.toLowerCase())])).rows,

  count: async () => (await queryOne<{ n: number }>('select count(*)::int as n from courses'))!.n,

  async create(input: { title: string; description?: string; category?: string; difficultyLevel?: Difficulty; icon?: string }, db?: Queryable) {
    const result = await (db ?? { query }).query<CourseRow>(
      `insert into courses (title, slug, description, category, difficulty_level, icon, sort_order)
       values ($1, $2, $3, coalesce($4, 'General'), coalesce($5, 'Beginner'), coalesce($6, 'BookOpen'),
               (select coalesce(max(sort_order), 0) + 1 from courses))
       returning ${COURSE_COLUMNS}`,
      [input.title, slugify(input.title), input.description ?? '', input.category ?? null, input.difficultyLevel ?? null, input.icon ?? null]
    );
    return result.rows[0];
  },

  remove: async (id: string) => (await query('delete from courses where id = $1', [id])).rowCount > 0,

  // ---- lessons ----------------------------------------------------------------------------

  /** Every lesson (optionally of one course) in learning order, with its prerequisite ids. */
  listLessons: async (courseId?: string) =>
    (
      await query<LessonRow & { courseTitle: string; prerequisiteIds: string[] }>(
        `select ${LESSON_COLUMNS}, c.title as course_title,
                coalesce((select array_agg(p.prerequisite_id) from lesson_prerequisites p where p.lesson_id = l.id), '{}') as prerequisite_ids
           from lessons l join courses c on c.id = l.course_id
          ${courseId ? 'where l.course_id = $1' : ''}
          order by c.sort_order, c.created_at, c.title, l.lesson_order`,
        courseId ? [courseId] : []
      )
    ).rows,

  findLesson: (id: string, db?: Queryable) =>
    (db ?? { query })
      .query<LessonRow & { courseTitle: string }>(
        `select ${LESSON_COLUMNS}, c.title as course_title from lessons l join courses c on c.id = l.course_id where l.id = $1`,
        [id]
      )
      .then((r) => r.rows[0]),

  countLessons: async () => (await queryOne<{ n: number }>('select count(*)::int as n from lessons'))!.n,

  /** First lesson of a course (or of the whole catalogue when no course is given). */
  firstLesson: (courseId?: string) =>
    queryOne<LessonRow>(
      `select ${LESSON_COLUMNS} from lessons l join courses c on c.id = l.course_id
        ${courseId ? 'where l.course_id = $1' : ''} order by c.sort_order, c.created_at, l.lesson_order limit 1`,
      courseId ? [courseId] : []
    ),

  async createLesson(
    input: { courseId: string; title: string; content?: LessonContent; durationMinutes?: number; prerequisiteIds?: string[] },
    tx: Queryable
  ) {
    const { rows } = await tx.query<LessonRow>(
      `insert into lessons (course_id, title, content, lesson_order, duration_minutes)
       values ($1, $2, $3::jsonb, (select coalesce(max(lesson_order), 0) + 1 from lessons where course_id = $1), $4)
       returning id, course_id, title, content, lesson_order, duration_minutes`,
      [input.courseId, input.title, JSON.stringify(input.content ?? {}), input.durationMinutes ?? 15]
    );
    for (const prerequisiteId of input.prerequisiteIds ?? []) {
      await tx.query('insert into lesson_prerequisites (lesson_id, prerequisite_id) values ($1, $2) on conflict do nothing', [rows[0].id, prerequisiteId]);
    }
    return rows[0];
  },
};
