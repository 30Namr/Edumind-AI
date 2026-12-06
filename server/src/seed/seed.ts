import { closeDatabase, getDatabase, queryOne, type Database } from '../db';
import { runMigrations } from '../db/migrate';
import { hashPassword } from '../utils/password';
import { ADMIN_EMAIL } from '../utils/validators';
import { SEED_COURSES } from './seedData';

/** Where each sample course sits in the catalogue. */
const COURSE_META: Record<string, { category: string; difficultyLevel: 'Beginner' | 'Intermediate' | 'Advanced' }> = {
  javascript: { category: 'Programming', difficultyLevel: 'Beginner' },
  react: { category: 'Frontend Development', difficultyLevel: 'Intermediate' },
  nodejs: { category: 'Backend Development', difficultyLevel: 'Intermediate' },
  python: { category: 'Programming', difficultyLevel: 'Beginner' },
  dbms: { category: 'Computer Science', difficultyLevel: 'Intermediate' },
  'computer-networks': { category: 'Computer Science', difficultyLevel: 'Intermediate' },
};

/**
 * Loads the sample curriculum and, when `adminPassword` is given, the admin account. Every write is an
 * upsert, so running it again is safe (it refreshes the content and resets the admin password to
 * `adminPassword`). Without a password only the curriculum is loaded and no admin account is touched.
 */
export async function seedDatabase(adminPassword?: string, db?: Database): Promise<void> {
  const database = db ?? (await getDatabase());
  const passwordHash = adminPassword ? await hashPassword(adminPassword) : undefined;

  // One transaction: either the whole curriculum is loaded or nothing is.
  await database.transaction(async (tx) => {
    if (passwordHash) {
      const admin = await tx.query<{ id: string }>(
        `insert into users (full_name, email, password_hash, role)
         values ('EduMind Administrator', $2, $1, 'admin')
         on conflict (email) do update set password_hash = excluded.password_hash, role = 'admin', updated_at = now()
         returning id`,
        [passwordHash, ADMIN_EMAIL]
      );
      await tx.query(
        `insert into user_profiles (user_id, onboarding_completed) values ($1, true)
         on conflict (user_id) do update set onboarding_completed = true`,
        [admin.rows[0].id]
      );
    }

    for (const [courseIndex, course] of SEED_COURSES.entries()) {
      const meta = COURSE_META[course.slug] ?? { category: 'General', difficultyLevel: 'Beginner' as const };
      const { rows } = await tx.query<{ id: string }>(
        `insert into courses (title, slug, description, category, difficulty_level, sort_order)
         values ($1, $2, $3, $4, $5, $6)
         on conflict (slug) do update
            set description = excluded.description, category = excluded.category,
                difficulty_level = excluded.difficulty_level, sort_order = excluded.sort_order
         returning id`,
        [course.title, course.slug, course.description, meta.category, meta.difficultyLevel, courseIndex + 1]
      );
      const courseId = rows[0].id;

      let previousLessonId: string | null = null;
      for (const [index, topic] of course.topics.entries()) {
        const content = {
          heading: `Mastering ${topic.title}`,
          introduction: `Welcome to ${topic.title} in ${course.title}. This lesson breaks down the core mental model and practical usage.`,
          objectives: [
            `Understand how ${topic.title} works under the hood`,
            `Apply ${topic.title} cleanly in real-world code`,
            'Avoid common pitfalls tested in technical assessments',
          ],
          simpleExplanation: `${topic.title} gives you a predictable structure for writing clean, maintainable ${course.title} solutions.`,
          detailedExplanation: `When working with ${topic.title}, always trace how state is initialized, transformed, and returned. Practicing small, isolated examples builds long-term retention.`,
          realWorldExample: 'Used daily in production web applications to organize business logic, validate user inputs, and keep modules easy to test.',
          codeExample: {
            language: course.slug === 'python' ? 'python' : 'typescript',
            code: topic.code,
            caption: `Practical ${topic.title} example`,
          },
          importantPoints: [`Verify edge cases before finalizing logic in ${topic.title}.`, 'Prefer explicit, readable code over clever shortcuts.'],
          summary: `${topic.title} is an essential building block in ${course.title}.`,
          practiceQuestions: [],
        };

        const lesson = await tx.query<{ id: string }>(
          `insert into lessons (course_id, title, content, lesson_order, duration_minutes)
           values ($1, $2, $3::jsonb, $4, 15)
           on conflict (course_id, lower(title)) do update set content = excluded.content
           returning id`,
          [courseId, topic.title, JSON.stringify(content), index + 1]
        );
        const lessonId = lesson.rows[0].id;

        if (previousLessonId) {
          await tx.query('insert into lesson_prerequisites (lesson_id, prerequisite_id) values ($1, $2) on conflict do nothing', [lessonId, previousLessonId]);
        }
        previousLessonId = lessonId;

        const difficulty = index === 0 ? 'Beginner' : index < 3 ? 'Intermediate' : 'Advanced';
        await tx.query(
          `insert into questions (course_id, lesson_id, type, prompt, options, correct_answer, explanation, difficulty, skill_tested, mistake_category)
           values ($1, $2, 'mcq', $3, $4::jsonb, $5, $6, $7, $8, 'Conceptual misunderstanding')
           on conflict (lesson_id, md5(prompt)) do update
              set options = excluded.options, correct_answer = excluded.correct_answer, explanation = excluded.explanation,
                  difficulty = excluded.difficulty, skill_tested = excluded.skill_tested`,
          [courseId, lessonId, topic.qPrompt, JSON.stringify(topic.options), topic.correct, topic.explanation, difficulty, topic.title]
        );
      }
    }
  });
}

/**
 * Creates the admin account if there is none yet. Never changes an existing account or password,
 * so it is safe to call on every start while ADMIN_PASSWORD is set.
 */
export async function ensureAdmin(adminPassword: string, db?: Database): Promise<boolean> {
  const database = db ?? (await getDatabase());
  const hash = await hashPassword(adminPassword);
  return database.transaction(async (tx) => {
    const existing = await tx.query("select 1 from users where role = 'admin' limit 1");
    if (existing.rowCount > 0) return false;
    const created = await tx.query<{ id: string }>(
      `insert into users (full_name, email, password_hash, role)
       values ('EduMind Administrator', $2, $1, 'admin')
       on conflict (email) do nothing
       returning id`,
      [hash, ADMIN_EMAIL]
    );
    if (created.rowCount === 0) return false; // the address is taken by a normal account: leave it alone
    await tx.query('insert into user_profiles (user_id, onboarding_completed) values ($1, true) on conflict (user_id) do nothing', [created.rows[0].id]);
    return true;
  });
}

// `npm run db:seed`  (set ADMIN_PASSWORD; without it the well-known demo password is used)
async function runSeed() {
  const database = await getDatabase();
  await runMigrations(database);

  const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@123';
  if (!process.env.ADMIN_PASSWORD && process.env.DATABASE_URL && !/localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL)) {
    console.warn('[EduMind Seed] WARNING: seeding a remote database with the default admin password. Set ADMIN_PASSWORD.');
  }
  await seedDatabase(adminPassword, database);

  const counts = await queryOne<{ courses: number; lessons: number; questions: number }>(
    'select (select count(*)::int from courses) as courses, (select count(*)::int from lessons) as lessons, (select count(*)::int from questions) as questions'
  );
  console.log(`[EduMind Seed] Done: ${counts?.courses} courses, ${counts?.lessons} lessons, ${counts?.questions} questions.`);
  console.log(
    process.env.ADMIN_PASSWORD
      ? '[EduMind Seed] Admin login: admin@edumind.ai (password from ADMIN_PASSWORD)'
      : '[EduMind Seed] Admin login: admin@edumind.ai / Admin@123'
  );

  if (process.argv.includes('--demo')) {
    const { seedDemoLearner } = await import('./demo');
    const demo = await seedDemoLearner();
    console.log(`[EduMind Seed] Demo learner ready: ${demo.email} / ${demo.password}`);
  }
}

// Only run when executed directly (`tsx src/seed/seed.ts`), not when imported by the API or tests.
if (require.main === module) {
  runSeed()
    .then(() => closeDatabase())
    .catch((err) => {
      console.error('[EduMind Seed] Failed:', err);
      process.exit(1);
    });
}
