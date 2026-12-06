/**
 * End-to-end API tests: the real Express app + the real SQL + a real PostgreSQL engine (embedded,
 * in memory). Run with `npm test` from the server folder. Nothing here is mocked.
 */
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import jwt from 'jsonwebtoken';
import type { Server } from 'node:http';

// Must be set before the app code is loaded (it reads the environment once, on import).
const ADMIN_PASSWORD = 'TestAdmin#2026';
const JWT_SECRET = 'test-secret-test-secret-test-secret-123456';
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'pglite://memory';
process.env.JWT_SECRET = JWT_SECRET;
process.env.ADMIN_PASSWORD = ADMIN_PASSWORD;
process.env.GEMINI_API_KEY = '';
process.env.OPENAI_API_KEY = '';
delete process.env.GOOGLE_CLIENT_ID;
delete process.env.SMTP_HOST;

type Json = any;
interface Reply {
  status: number;
  body: Json;
  data: Json;
}

let server: Server;
let base = '';
let sql: typeof import('../db');

async function call(method: string, url: string, opts: { token?: string; body?: unknown; ip?: string } = {}): Promise<Reply> {
  const res = await fetch(base + url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}),
      ...(opts.ip ? { 'X-Forwarded-For': opts.ip } : {}),
    },
    body: opts.body === undefined ? undefined : typeof opts.body === 'string' ? opts.body : JSON.stringify(opts.body),
  });
  const body = await res.json().catch(() => null);
  return { status: res.status, body, data: body?.data };
}

/** Runs `action` and returns the reset token the mailer printed to the console (no SMTP in tests). */
async function captureResetToken(action: () => Promise<unknown>): Promise<string> {
  const original = console.log;
  let token = '';
  console.log = (...args: unknown[]) => {
    const match = args.join(' ').match(/reset-password\?token=([a-f0-9]{64})/);
    if (match) token = match[1];
  };
  try {
    await action();
    await new Promise((resolve) => setTimeout(resolve, 300)); // the email is sent in the background
  } finally {
    console.log = original;
  }
  return token;
}

const one = async <T = Json>(text: string, params: unknown[] = []) => (await sql.query<T>(text, params)).rows[0];

// People used across the tests
const alice = { fullName: 'Alice Learner', email: 'alice@example.com', password: 'Str0ngPass!1', token: '', id: '' };
const bob = { fullName: 'Bob Student', email: 'bob@example.com', password: 'Passw0rd#22', token: '', id: '' };
let adminToken = '';
let jsCourseId = '';
let firstLessonId = '';
let aliceConversation = '';

before(async () => {
  sql = await import('../db');
  const { prepareDatabase } = await import('../db/bootstrap');
  await prepareDatabase();
  const app = (await import('../app')).default;
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const address = server.address();
  base = `http://127.0.0.1:${typeof address === 'object' && address ? address.port : 0}`;
});

after(async () => {
  server.closeAllConnections?.(); // don't wait for idle keep-alive connections
  await new Promise((resolve) => server.close(resolve));
  await sql.closeDatabase();
});

describe('15. database connectivity & schema', () => {
  it('health check talks to the database', async () => {
    const res = await call('GET', '/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.database, 'up');
    assert.equal((await call('GET', '/api/health')).body.database, 'up');
  });

  it('migrations created every table, with keys and constraints', async () => {
    const tables = (await sql.query<{ tableName: string }>("select table_name from information_schema.tables where table_schema = 'public'")).rows.map((r) => r.tableName);
    for (const name of ['users', 'user_profiles', 'courses', 'lessons', 'enrollments', 'quiz_results', 'learning_progress', 'ai_study_history']) {
      assert.ok(tables.includes(name), `missing table ${name}`);
    }
    const fks = await one<{ n: number }>("select count(*)::int as n from information_schema.table_constraints where constraint_type = 'FOREIGN KEY' and constraint_schema = 'public'");
    assert.ok(fks.n >= 25, `expected many foreign keys, got ${fks.n}`);
  });

  it('running migrations again changes nothing, and schema.sql contains every migration', async () => {
    const { runMigrations } = await import('../db/migrate');
    assert.deepEqual(await runMigrations(), []);
    const root = path.resolve(__dirname, '../../../database');
    const schema = fs.readFileSync(path.join(root, 'schema.sql'), 'utf8');
    for (const file of fs.readdirSync(path.join(root, 'migrations')).filter((f) => f.endsWith('.sql'))) {
      assert.ok(schema.includes(fs.readFileSync(path.join(root, 'migrations', file), 'utf8')), `schema.sql is out of date (${file}) - run node database/build-schema.js`);
    }
  });

  it('the seed loaded the sample curriculum and the admin from ADMIN_PASSWORD', async () => {
    const counts = await one<{ courses: number; lessons: number; questions: number }>(
      'select (select count(*)::int from courses) as courses, (select count(*)::int from lessons) as lessons, (select count(*)::int from questions) as questions'
    );
    assert.deepEqual(counts, { courses: 6, lessons: 11, questions: 11 });
    const admin = await call('POST', '/api/auth/login', { body: { email: 'admin@edumind.ai', password: ADMIN_PASSWORD } });
    assert.equal(admin.status, 200);
    assert.equal(admin.data.user.role, 'admin');
    adminToken = admin.data.token;
    // the public default password must NOT work
    assert.equal((await call('POST', '/api/auth/login', { body: { email: 'admin@edumind.ai', password: 'Admin@123' } })).status, 401);
  });
});

describe('1-4. registration, login and saved user data', () => {
  it('registers a new learner and saves them in the database', async () => {
    const res = await call('POST', '/api/auth/register', {
      body: { fullName: alice.fullName, email: alice.email, password: alice.password, educationLevel: 'Undergraduate', preferredSubjects: ['JavaScript', 'React'] },
    });
    assert.equal(res.status, 201);
    assert.ok(res.data.token);
    assert.equal(res.data.user.email, alice.email);
    assert.equal(res.data.user.role, 'student');
    assert.equal(res.data.user.passwordHash, undefined, 'the response must never contain the password hash');
    alice.token = res.data.token;
    alice.id = res.data.user.id;

    const row = await one<{ fullName: string; passwordHash: string }>('select full_name, password_hash from users where email = $1', [alice.email]);
    assert.equal(row.fullName, alice.fullName);
    const profile = await one('select * from user_profiles where user_id = $1', [alice.id]);
    assert.ok(profile, 'a profile row is created with the user');
    assert.deepEqual(profile.preferredSubjects, ['JavaScript', 'React']);
  });

  it('stores only a bcrypt hash, never the password', async () => {
    const row = await one<{ passwordHash: string }>('select password_hash from users where id = $1', [alice.id]);
    assert.match(row.passwordHash, /^\$2[aby]\$\d\d\$/);
    assert.ok(!row.passwordHash.includes(alice.password));
  });

  it('enrolls the learner in their chosen courses', async () => {
    const res = await call('GET', '/api/me/enrollments', { token: alice.token });
    assert.equal(res.status, 200);
    assert.deepEqual(res.data.map((e: Json) => e.courseTitle).sort(), ['JavaScript', 'React']);
  });

  it('rejects a duplicate email (also with different capitals)', async () => {
    assert.equal((await call('POST', '/api/auth/register', { body: { fullName: 'Alice Two', email: alice.email, password: alice.password } })).status, 409);
    assert.equal((await call('POST', '/api/auth/register', { body: { fullName: 'Alice Two', email: 'ALICE@Example.COM', password: alice.password } })).status, 409);
  });

  it('validates name, email and password on the server', async () => {
    const bad = async (body: Json) => (await call('POST', '/api/auth/register', { body })).status;
    assert.equal(await bad({ fullName: 'A', email: 'x@example.com', password: 'Passw0rd!' }), 400); // name too short
    assert.equal(await bad({ fullName: 'Valid Name', email: 'not-an-email', password: 'Passw0rd!' }), 400);
    assert.equal(await bad({ fullName: 'Valid Name', email: 'v@example.com', password: 'short' }), 400);
    assert.equal(await bad({ fullName: 'Valid Name', email: 'v@example.com', password: 'alllowercase1' }), 400); // no capital
    assert.equal(await bad({}), 400);
    assert.equal(await bad({ fullName: { $ne: 1 }, email: { $gt: '' }, password: ['x'] }), 400); // wrong types
  });

  it('logs in with valid credentials', async () => {
    const res = await call('POST', '/api/auth/login', { body: { email: alice.email, password: alice.password } });
    assert.equal(res.status, 200);
    assert.ok(res.data.token);
    alice.token = res.data.token;
    // email is case-insensitive
    assert.equal((await call('POST', '/api/auth/login', { body: { email: 'ALICE@example.com', password: alice.password } })).status, 200);
  });

  it('rejects invalid credentials without revealing which part was wrong', async () => {
    const wrongPassword = await call('POST', '/api/auth/login', { body: { email: alice.email, password: 'Wrong#Pass1' } });
    const unknownEmail = await call('POST', '/api/auth/login', { body: { email: 'nobody@example.com', password: 'Wrong#Pass1' } });
    assert.equal(wrongPassword.status, 401);
    assert.equal(unknownEmail.status, 401);
    assert.equal(wrongPassword.body.message, unknownEmail.body.message);
    assert.equal((await call('POST', '/api/auth/login', { body: {} })).status, 400);
    assert.equal((await call('POST', '/api/auth/login', { body: { email: { $gt: '' }, password: { $gt: '' } } })).status, 400);
    assert.equal((await call('POST', '/api/auth/login', { body: { email: "x'; drop table users;--@example.com", password: 'Wrong#Pass1' } })).status, 400);
    assert.ok(await one('select 1 as ok from users limit 1'), 'users table must still exist');
  });

  it('registers a second learner', async () => {
    const res = await call('POST', '/api/auth/register', { body: { fullName: bob.fullName, email: bob.email, password: bob.password } });
    assert.equal(res.status, 201);
    bob.token = res.data.token;
    bob.id = res.data.user.id;
  });
});

describe('5, 13. profile, settings and protected routes', () => {
  it('retrieves the signed-in learner profile', async () => {
    const res = await call('GET', '/api/auth/me', { token: alice.token });
    assert.equal(res.status, 200);
    assert.equal(res.data.fullName, alice.fullName);
    assert.equal(res.data.preferences.dailyStudyGoalMinutes, 45);
  });

  it('updates profile and settings, and persists them', async () => {
    const res = await call('PUT', '/api/auth/profile', {
      token: alice.token,
      body: {
        fullName: 'Alice Q. Learner',
        learningGoals: 'Become a full-stack developer',
        educationLevel: 'Postgraduate',
        preferences: { dailyStudyGoalMinutes: 90, preferredLanguage: 'Hindi', explanationStyle: 'step_by_step', darkMode: true },
        profileImage: 'https://example.com/alice.png',
      },
    });
    assert.equal(res.status, 200);
    const row = await one('select p.* , u.full_name from user_profiles p join users u on u.id = p.user_id where p.user_id = $1', [alice.id]);
    assert.equal(row.fullName, 'Alice Q. Learner');
    assert.equal(row.learningGoal, 'Become a full-stack developer');
    assert.equal(row.dailyStudyGoalMinutes, 90);
    assert.equal(row.preferredLanguage, 'Hindi');
    assert.equal(row.darkMode, true);
    assert.equal(row.profileImage, 'https://example.com/alice.png');
  });

  it('rejects invalid settings', async () => {
    const put = async (body: Json) => (await call('PUT', '/api/auth/profile', { token: alice.token, body })).status;
    assert.equal(await put({ preferences: { dailyStudyGoalMinutes: 2 } }), 400);
    assert.equal(await put({ preferences: { explanationStyle: 'pirate' } }), 400);
    assert.equal(await put({ profileImage: 'javascript:alert(1)' }), 400);
    assert.equal(await put({ fullName: 'x' }), 400);
  });

  it('protects private routes', async () => {
    for (const url of ['/api/auth/me', '/api/analytics/dashboard', '/api/subjects', '/api/ai/conversations', '/api/revisions', '/api/study-plans', '/api/achievements']) {
      assert.equal((await call('GET', url)).status, 401, `${url} should need a token`);
    }
    assert.equal((await call('GET', '/api/auth/me', { token: 'garbage.token.value' })).status, 401);
  });

  it('rejects an expired token with a clear message', async () => {
    const expired = jwt.sign({ userId: alice.id, tv: 0 }, JWT_SECRET, { expiresIn: -10 });
    const res = await call('GET', '/api/auth/me', { token: expired });
    assert.equal(res.status, 401);
    assert.match(res.body.message, /expired|invalid/i);
  });

  it('rejects a token signed with the wrong secret', async () => {
    const forged = jwt.sign({ userId: alice.id, tv: 0 }, 'some-other-secret-that-is-long-enough-xx');
    assert.equal((await call('GET', '/api/auth/me', { token: forged })).status, 401);
  });

  it('enforces roles: students cannot use admin endpoints', async () => {
    assert.equal((await call('GET', '/api/admin/overview', { token: alice.token })).status, 403);
    assert.equal((await call('POST', '/api/admin/subjects', { token: alice.token, body: { title: 'Hack' } })).status, 403);
    assert.equal((await call('GET', '/api/admin/overview', { token: adminToken })).status, 200);
  });
});

describe('6. courses (create and retrieve) and admin tools', () => {
  it('lists the seeded courses with lesson counts', async () => {
    const res = await call('GET', '/api/courses', { token: alice.token });
    assert.equal(res.status, 200);
    assert.equal(res.data.length, 6);
    assert.deepEqual(res.data.slice(0, 3).map((c: Json) => c.title), ['JavaScript', 'React', 'Node.js'], 'courses keep their display order');
    const js = res.data.find((c: Json) => c.title === 'JavaScript');
    assert.equal(js.lessonCount, 5);
    assert.equal(js.enrolled, true);
    jsCourseId = js.id;
    // the older "subjects" URL still works
    assert.equal((await call('GET', '/api/subjects', { token: alice.token })).data.length, 6);
  });

  it('an admin creates a course, a lesson and a question; they can be retrieved', async () => {
    const course = await call('POST', '/api/admin/subjects', { token: adminToken, body: { title: 'Data Science', description: 'Stats and ML', category: 'Data', difficultyLevel: 'Advanced' } });
    assert.equal(course.status, 201);
    assert.equal(course.data.difficultyLevel, 'Advanced');
    assert.equal((await call('POST', '/api/admin/subjects', { token: adminToken, body: { title: 'data science' } })).status, 409, 'duplicate title (case-insensitive)');
    assert.equal((await call('POST', '/api/admin/subjects', { token: adminToken, body: { title: '  ' } })).status, 400);

    const lesson = await call('POST', '/api/admin/topics', { token: adminToken, body: { subjectId: course.data.id, title: 'Linear Regression', prerequisites: [] } });
    assert.equal(lesson.status, 201);
    assert.equal(lesson.data.order, 1);
    const lesson2 = await call('POST', '/api/admin/topics', { token: adminToken, body: { subjectId: course.data.id, title: 'Logistic Regression', prerequisites: [lesson.data.id] } });
    assert.equal(lesson2.data.order, 2);

    const question = await call('POST', '/api/admin/questions', {
      token: adminToken,
      body: { topicId: lesson.data.id, type: 'mcq', prompt: 'What does R squared measure?', options: ['Fit', 'Noise', 'Bias', 'Speed'], correctAnswer: 'Fit', explanation: 'Share of variance explained.', difficulty: 'Beginner', skillTested: 'Regression metrics' },
    });
    assert.equal(question.status, 201);
    assert.equal((await call('POST', '/api/admin/questions', { token: adminToken, body: { topicId: lesson.data.id, prompt: 'x', options: ['a', 'b'], correctAnswer: 'c', explanation: 'x' } })).status, 400, 'answer must be one of the options');

    const detail = await call('GET', `/api/courses/${course.data.id}`, { token: alice.token });
    assert.equal(detail.status, 200);
    assert.equal(detail.data.subject.title, 'Data Science');
    assert.equal(detail.data.courses[0].modules[0].topics.length, 2);

    assert.equal((await call('DELETE', `/api/admin/subjects/${course.data.id}`, { token: adminToken })).status, 200);
    assert.equal((await call('GET', `/api/courses/${course.data.id}`, { token: alice.token })).status, 404);
    assert.equal(await one('select 1 as ok from lessons where course_id = $1', [course.data.id]), undefined, 'deleting a course removes its lessons');
  });

  it('admin can list students and see platform numbers', async () => {
    const students = await call('GET', '/api/admin/students', { token: adminToken });
    assert.equal(students.status, 200);
    assert.ok(students.data.some((s: Json) => s.email === alice.email));
    assert.ok(students.data.every((s: Json) => s.passwordHash === undefined));
    const overview = await call('GET', '/api/admin/overview', { token: adminToken });
    assert.equal(overview.data.totalStudents, 2);
    assert.equal(overview.data.totalCourses, 6);
  });
});

describe('7, 8, 10. enrollment, lessons and learning progress', () => {
  it('learner enrolls in and leaves a course', async () => {
    const other = (await call('GET', '/api/courses', { token: bob.token })).data.find((c: Json) => c.title === 'Python');
    assert.equal(other.enrolled, false);
    const enrolled = await call('POST', `/api/courses/${other.id}/enroll`, { token: bob.token });
    assert.equal(enrolled.status, 201);
    assert.equal(enrolled.data.status, 'active');
    assert.equal((await call('POST', `/api/courses/${other.id}/enroll`, { token: bob.token })).status, 201, 'enrolling twice is harmless');
    assert.equal((await one('select count(*)::int as n from enrollments where user_id = $1 and course_id = $2', [bob.id, other.id])).n, 1);
    assert.equal((await call('DELETE', `/api/courses/${other.id}/enroll`, { token: bob.token })).status, 200);
    assert.equal((await call('DELETE', `/api/courses/${other.id}/enroll`, { token: bob.token })).status, 200, 'leaving is idempotent');
    assert.equal((await call('POST', '/api/courses/not-a-uuid/enroll', { token: bob.token })).status, 404);
  });

  it('shows lessons as a knowledge map where later lessons are locked', async () => {
    const res = await call('GET', `/api/topics?subjectId=${jsCourseId}`, { token: alice.token });
    assert.equal(res.status, 200);
    assert.equal(res.data.length, 5);
    assert.equal(res.data[0].title, 'Variables & Scope');
    assert.equal(res.data[0].isUnlocked, true);
    assert.equal(res.data[1].isUnlocked, false, 'needs the first lesson first');
    assert.equal(res.data[0].status, 'Not Started');
    firstLessonId = res.data[0].id;
  });

  it('opens a lesson with its full content', async () => {
    const res = await call('GET', `/api/topics/${firstLessonId}`, { token: alice.token });
    assert.equal(res.status, 200);
    assert.equal(res.data.lessons[0].title, 'Mastering Variables & Scope', 'the lesson viewer shows the lesson heading');
    assert.equal(res.data.topic.title, 'Variables & Scope', 'the knowledge map uses the short title');
    assert.ok(res.data.lessons[0].codeExample.code.includes('taxRate'));
    assert.equal(res.data.lessons[0].completed, false);
    assert.equal((await call('GET', `/api/lessons/${firstLessonId}`, { token: alice.token })).data.id, firstLessonId);
    assert.equal((await call('GET', '/api/lessons/00000000-0000-4000-8000-000000000000', { token: alice.token })).status, 404);
    assert.equal((await call('GET', '/api/lessons/%27%20or%201=1--', { token: alice.token })).status, 404);
  });

  it('completing a lesson updates mastery, progress, enrollment, streak and study time', async () => {
    const before = (await call('GET', '/api/auth/me', { token: alice.token })).data;
    const res = await call('POST', `/api/lessons/${firstLessonId}/complete`, { token: alice.token, body: { timeSpentMinutes: 20 } });
    assert.equal(res.status, 200);
    assert.equal(res.data.completed, true);
    assert.equal(res.data.masteryScore, 60);
    assert.deepEqual(res.data.courseProgress, { completedLessons: 1, totalLessons: 5, progressPercentage: 20 });

    const progress = await one('select * from learning_progress where user_id = $1 and course_id = $2', [alice.id, jsCourseId]);
    assert.equal(progress.completedLessons, 1);
    assert.equal(progress.totalLessons, 5);
    assert.equal(progress.progressPercentage, 20);

    const after = (await call('GET', '/api/auth/me', { token: alice.token })).data;
    assert.equal(after.totalStudyMinutes, before.totalStudyMinutes + 20);
    assert.equal(after.streakDays, 1);

    // the next lesson is now unlocked (60% mastery on the prerequisite)
    const map = await call('GET', `/api/topics?subjectId=${jsCourseId}`, { token: alice.token });
    assert.equal(map.data[1].isUnlocked, true);
    assert.equal(map.data[0].status, 'Learning');
  });

  it('completing the same lesson again cannot be used to farm mastery', async () => {
    const res = await call('POST', `/api/lessons/${firstLessonId}/complete`, { token: alice.token, body: { timeSpentMinutes: 10 } });
    assert.equal(res.data.masteryScore, 60);
    assert.equal(res.data.courseProgress.completedLessons, 1);
  });

  it('unlocks the first-lesson achievement', async () => {
    const res = await call('GET', '/api/achievements', { token: alice.token });
    assert.equal(res.data.find((a: Json) => a.id === 'FIRST_LESSON').unlocked, true);
    assert.equal(res.data.find((a: Json) => a.id === 'TEN_QUIZZES').unlocked, false);
  });

  it('a learner only ever sees their own progress', async () => {
    const mine = await call('GET', `/api/topics?subjectId=${jsCourseId}`, { token: bob.token });
    assert.equal(mine.data[0].status, 'Not Started');
    assert.equal(mine.data[0].masteryScore, 0);
  });
});

describe('9. quizzes and saved results', () => {
  let quiz: Json;
  it('generates a quiz', async () => {
    const res = await call('POST', '/api/quizzes/generate', { token: alice.token, body: { subjectId: jsCourseId, questionCount: 3 } });
    assert.equal(res.status, 201);
    assert.equal(res.data.questions.length, 3);
    assert.equal(res.data.subjectTitle, 'JavaScript');
    quiz = res.data;
  });

  it('scores a submission, saves the result and records mistakes', async () => {
    const answers = quiz.questions.map((q: Json, i: number) => ({ questionId: q.id, answer: i < 2 ? q.correctAnswer : 'definitely wrong' }));
    const res = await call('POST', `/api/quizzes/${quiz.quizId}/submit`, { token: alice.token, body: { answers, timeTakenSeconds: 180 } });
    assert.equal(res.status, 200);
    assert.equal(res.data.correctCount, 2);
    assert.equal(res.data.totalQuestions, 3);
    assert.equal(res.data.accuracy, 67);
    assert.equal(res.data.breakdown.filter((b: Json) => !b.isCorrect).length, 1);

    const saved = await one('select * from quiz_results where user_id = $1', [alice.id]);
    assert.equal(saved.totalQuestions, 3);
    assert.equal(saved.correctAnswers, 2);
    assert.equal(saved.score, 67);
    assert.equal(saved.courseId, jsCourseId);
    assert.equal((await one('select count(*)::int as n from learning_mistakes where user_id = $1', [alice.id])).n, 1);
    assert.ok((await one('select attempts_count from lesson_progress where user_id = $1 and attempts_count > 0', [alice.id])), 'mastery rows are updated');
  });

  it('cannot be submitted twice, or by someone else', async () => {
    assert.equal((await call('POST', `/api/quizzes/${quiz.quizId}/submit`, { token: alice.token, body: { answers: [] } })).status, 409);
    const fresh = (await call('POST', '/api/quizzes/generate', { token: alice.token, body: { subjectId: jsCourseId, questionCount: 2 } })).data;
    assert.equal((await call('POST', `/api/quizzes/${fresh.quizId}/submit`, { token: bob.token, body: { answers: [] } })).status, 404, "bob must not be able to submit alice's quiz");
    assert.equal((await call('POST', '/api/quizzes/not-a-uuid/submit', { token: alice.token, body: {} })).status, 404);
  });

  it('keeps a history of results', async () => {
    const res = await call('GET', '/api/quizzes/history', { token: alice.token });
    assert.equal(res.data.length, 1);
    assert.equal(res.data[0].accuracy, 67);
    assert.equal(res.data[0].score, 2);
    assert.equal((await call('GET', '/api/quizzes/history', { token: bob.token })).data.length, 0);
  });

  it('runs a timed mock exam end to end', async () => {
    const exam = await call('POST', '/api/exams/generate', { token: alice.token, body: { subjectId: jsCourseId, durationMinutes: 10, questionCount: 4 } });
    assert.equal(exam.status, 201);
    assert.equal(exam.data.isMockExam, true);
    assert.equal(exam.data.timeLimitSeconds, 600);
    const answers = exam.data.questions.map((q: Json) => ({ questionId: q.id, answer: q.correctAnswer }));
    const done = await call('POST', `/api/exams/${exam.data.quizId}/submit`, { token: alice.token, body: { answers, timeTakenSeconds: 120 } });
    assert.equal(done.data.accuracy, 100);
    assert.equal(done.data.examReadinessScore, 100);
  });

  it('starts a quick revision quiz for one lesson', async () => {
    const res = await call('POST', `/api/revisions/topic/${firstLessonId}/quick-quiz`, { token: alice.token });
    assert.equal(res.status, 201);
    assert.ok(res.data.questions.length >= 1);
  });
});

describe('dashboard, statistics and analytics use real data', () => {
  it('reflects enrolled courses, quiz scores, activity and recommendations', async () => {
    const res = await call('GET', '/api/analytics/dashboard', { token: alice.token });
    assert.equal(res.status, 200);
    const d = res.data;
    assert.equal(d.kpis.enrolledCourses, 2);
    assert.equal(d.kpis.completedCourses, 0);
    assert.equal(d.kpis.lessonsCompleted, 1);
    assert.equal(d.kpis.quizzesTaken, 2);
    assert.equal(d.kpis.averageQuizScore, 84); // (67 + 100) / 2
    assert.ok(d.kpis.studyTimeMinutes >= 20);
    assert.equal(d.courses.find((c: Json) => c.title === 'JavaScript').progressPercentage, 20);
    assert.ok(d.recentActivity.length >= 3);
    assert.ok(d.recentActivity.some((a: Json) => a.type === 'lesson'));
    assert.ok(d.recommendedLessons.length >= 1);
    assert.equal(d.weeklyActivity.length, 7);
    assert.ok(d.weeklyActivity[6].minutes >= 20, "today's study minutes show in the chart");
    assert.equal(d.welcomeMessage, 'Welcome back, Alice Q. Learner');
    assert.ok(['JavaScript', 'React'].includes(d.nextStepRecommendation.subjectTitle), 'the next step comes from a course the learner enrolled in');
    assert.ok(d.recommendedLessons.every((l: Json) => ['JavaScript', 'React'].includes(l.courseTitle)), 'recommendations stay within enrolled courses');
  });

  it('serves the other analytics views', async () => {
    for (const url of ['/api/analytics/mastery', '/api/analytics/retention', '/api/analytics/gaps', '/api/analytics/mistakes']) {
      assert.equal((await call('GET', url, { token: alice.token })).status, 200, url);
    }
    const mistakes = (await call('GET', '/api/analytics/mistakes', { token: alice.token })).data;
    assert.equal(mistakes.categoryCounts.find((c: Json) => c.category === 'Conceptual misunderstanding').count, 1);
  });

  it('a new learner sees an honest empty dashboard', async () => {
    const d = (await call('GET', '/api/analytics/dashboard', { token: bob.token })).data;
    assert.equal(d.kpis.quizzesTaken, 0);
    assert.equal(d.kpis.averageQuizScore, 0);
    assert.equal(d.kpis.lessonsCompleted, 0);
  });
});

describe('spaced revision and study planner', () => {
  let revisionId = '';
  it('schedules a revision after a lesson and lets the learner complete it', async () => {
    const res = await call('GET', '/api/revisions', { token: alice.token });
    assert.equal(res.status, 200);
    const all = [...res.data.today, ...res.data.upcoming, ...res.data.overdue];
    assert.ok(all.length >= 1);
    revisionId = all[0].id;

    const done = await call('POST', `/api/revisions/${revisionId}/complete`, { token: alice.token });
    assert.equal(done.status, 200);
    assert.ok(done.data.updatedMastery > 0);
    assert.equal((await call('POST', `/api/revisions/${revisionId}/complete`, { token: alice.token })).status, 404, 'cannot complete twice');
    assert.equal((await call('POST', `/api/revisions/${revisionId}/complete`, { token: bob.token })).status, 404, "not someone else's");
  });

  it('reschedules the next revision to yesterday, which makes it overdue', async () => {
    const open = (await call('GET', '/api/revisions', { token: alice.token })).data;
    const next = [...open.today, ...open.upcoming][0];
    const yesterday = new Date(Date.now() - 2 * 86_400_000).toISOString();
    assert.equal((await call('POST', `/api/revisions/${next.id}/reschedule`, { token: alice.token, body: { newDate: yesterday } })).status, 200);
    assert.ok((await call('GET', '/api/revisions', { token: alice.token })).data.overdue.length >= 1);
    assert.equal((await call('POST', `/api/revisions/${next.id}/reschedule`, { token: alice.token, body: { newDate: 'not a date' } })).status, 400);
  });

  it('creates a study plan and ticks off a session', async () => {
    assert.equal((await call('POST', '/api/study-plans', { token: alice.token, body: { goal: '', examDate: '2026-12-31' } })).status, 400);
    const plan = await call('POST', '/api/study-plans', { token: alice.token, body: { goal: 'Pass the JS exam', examDate: '2026-12-31', dailyStudyDurationMinutes: 30, subjects: ['JavaScript'] } });
    assert.equal(plan.status, 201);
    assert.equal(plan.data.sessions.length, 6);
    const sessionId = plan.data.sessions[0].id;
    const toggled = await call('PATCH', `/api/study-plans/${plan.data.id}/sessions/${sessionId}`, { token: alice.token, body: { completed: true } });
    assert.equal(toggled.data.sessions[0].completed, true);
    assert.equal((await call('PATCH', `/api/study-plans/${plan.data.id}/sessions/${sessionId}`, { token: bob.token, body: { completed: true } })).status, 404);
    assert.equal((await call('GET', '/api/study-plans', { token: bob.token })).data.length, 0);
  });
});

describe('11. AI study assistant and history', () => {
  it('answers a question and saves it in the database (using the built-in tutor when no AI key is set)', async () => {
    const res = await call('POST', '/api/ai/tutor', { token: alice.token, body: { message: 'Explain closures in simple words', context: { topic: 'Functions & Closures' } } });
    assert.equal(res.status, 200);
    assert.ok(res.data.reply.content.length > 20);
    assert.equal(res.data.usedFallback, true);
    aliceConversation = res.data.conversationId;
    const saved = await one('select * from ai_study_history where user_id = $1', [alice.id]);
    assert.equal(saved.question, 'Explain closures in simple words');
    assert.equal(saved.answer, res.data.reply.content);
  });

  it('keeps follow-ups in the same conversation and lists previous conversations', async () => {
    const second = await call('POST', '/api/ai/tutor', { token: alice.token, body: { conversationId: aliceConversation, message: 'Give me a real-world example' } });
    assert.equal(second.data.conversationId, aliceConversation);
    const list = await call('GET', '/api/ai/conversations', { token: alice.token });
    assert.equal(list.data.length, 1);
    assert.equal(list.data[0].messages.length, 4);
    assert.equal(list.data[0].messages[0].role, 'user');
    assert.equal(list.data[0].messages[1].role, 'assistant');
    const history = await call('GET', '/api/ai/history', { token: alice.token });
    assert.equal(history.data.length, 2);
  });

  it("keeps each learner's history private", async () => {
    assert.deepEqual((await call('GET', '/api/ai/conversations', { token: bob.token })).data, []);
    assert.deepEqual((await call('GET', '/api/ai/history', { token: bob.token })).data, []);
    // bob trying to continue alice's conversation starts his own instead
    const attempt = await call('POST', '/api/ai/tutor', { token: bob.token, body: { conversationId: aliceConversation, message: 'hello there' } });
    assert.notEqual(attempt.data.conversationId, aliceConversation);
    // bob cannot delete alice's chat
    await call('DELETE', `/api/ai/conversations/${aliceConversation}`, { token: bob.token });
    assert.equal((await call('GET', '/api/ai/conversations', { token: alice.token })).data.length, 1);
  });

  it('validates input', async () => {
    assert.equal((await call('POST', '/api/ai/tutor', { token: alice.token, body: { message: '   ' } })).status, 400);
    assert.equal((await call('POST', '/api/ai/tutor', { token: alice.token, body: { message: 'x'.repeat(2001) } })).status, 400);
    assert.equal((await call('POST', '/api/ai/explain', { token: alice.token, body: {} })).status, 400);
  });

  it('uses a configured AI provider, falls back when it fails, and never leaks the key', async () => {
    const { env } = await import('../config/env');
    const realFetch = globalThis.fetch;
    const realWarn = console.warn;
    const SECRET_KEY = 'test-ai-key-that-must-never-leak';
    const seen: { url: string; headers: Record<string, string> }[] = [];
    let mode: 'ok' | 'http-error' | 'network' = 'ok';

    env.geminiApiKey = SECRET_KEY;
    console.warn = () => undefined; // the failure paths log a (secret-free) warning
    globalThis.fetch = (async (input: any, init?: any) => {
      const url = String(input);
      if (!url.includes('generativelanguage.googleapis.com')) return realFetch(input, init); // our own API
      seen.push({ url, headers: init?.headers ?? {} });
      if (mode === 'network') throw new TypeError('fetch failed');
      if (mode === 'http-error') return new Response('{"error":"unavailable"}', { status: 503 });
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'A closure remembers the variables around it.' }] } }] }), { status: 200 });
    }) as typeof fetch;

    try {
      const ok = await call('POST', '/api/ai/tutor', { token: alice.token, body: { message: 'STUB: what is a closure?' } });
      assert.equal(ok.status, 200);
      assert.equal(ok.data.usedFallback, false, 'the provider answered');
      assert.equal(ok.data.reply.content, 'A closure remembers the variables around it.');
      assert.equal(seen[0].url.includes(SECRET_KEY), false, 'the key must not be placed in the URL');
      assert.equal(seen[0].headers['x-goog-api-key'], SECRET_KEY);
      assert.equal(JSON.stringify(ok.body).includes(SECRET_KEY), false, 'the key must never reach the browser');

      mode = 'http-error';
      const failed = await call('POST', '/api/ai/tutor', { token: alice.token, body: { message: 'STUB: provider returns 503' } });
      assert.equal(failed.status, 200, 'an AI outage is not a server error');
      assert.equal(failed.data.usedFallback, true);
      assert.ok(failed.data.reply.content.length > 20);

      mode = 'network';
      const offline = await call('POST', '/api/ai/tutor', { token: alice.token, body: { message: 'STUB: provider unreachable' } });
      assert.equal(offline.status, 200);
      assert.equal(offline.data.usedFallback, true);

      const rows = (await sql.query("select answer, used_fallback from ai_study_history where user_id = $1 and question like 'STUB:%' order by created_at", [alice.id])).rows;
      assert.equal(rows.length, 3, 'all three exchanges were saved');
      assert.deepEqual(rows.map((r: Json) => r.usedFallback), [false, true, true]);
    } finally {
      env.geminiApiKey = '';
      globalThis.fetch = realFetch;
      console.warn = realWarn;
      await sql.query("delete from ai_study_history where user_id = $1 and question like 'STUB:%'", [alice.id]); // keep later counts exact
    }
  });

  it('explains a concept', async () => {
    const res = await call('POST', '/api/ai/explain', { token: alice.token, body: { concept: 'hoisting', subject: 'JavaScript', mode: 'beginner' } });
    assert.equal(res.status, 200);
    assert.ok(res.data.explanation.length > 10);
  });

  it('generates, saves and edits study material (content studio)', async () => {
    assert.equal((await call('POST', '/api/ai/generate-content', { token: alice.token, body: { subject: 'JavaScript' } })).status, 400);
    const made = await call('POST', '/api/ai/generate-content', { token: alice.token, body: { subject: 'JavaScript', topic: 'Closures', toolType: 'Study Notes', difficulty: 'Beginner' } });
    assert.equal(made.status, 201);
    assert.ok(made.data.content.length > 10);
    const library = await call('GET', '/api/ai/library', { token: alice.token });
    assert.equal(library.data.length, 1);
    assert.equal((await call('PUT', `/api/ai/library/${made.data.id}`, { token: alice.token, body: { content: 'My edited notes' } })).data.content, 'My edited notes');
    assert.equal((await call('PUT', `/api/ai/library/${made.data.id}`, { token: bob.token, body: { content: 'stolen' } })).status, 404);
    assert.equal((await call('GET', '/api/ai/library', { token: bob.token })).data.length, 0);
  });

  it('clears one conversation', async () => {
    assert.equal((await call('DELETE', `/api/ai/conversations/${aliceConversation}`, { token: alice.token })).status, 200);
    assert.equal((await call('GET', '/api/ai/conversations', { token: alice.token })).data.length, 0);
  });
});

describe('12. logout, password change and password reset', () => {
  it('logout signs the learner out on the server (old tokens stop working)', async () => {
    const before = alice.token;
    assert.equal((await call('GET', '/api/auth/me', { token: before })).status, 200);
    assert.equal((await call('POST', '/api/auth/logout', { token: before })).status, 200);
    assert.equal((await call('GET', '/api/auth/me', { token: before })).status, 401, 'the old token is revoked');
    assert.equal((await call('POST', '/api/auth/logout')).status, 401);
    const again = await call('POST', '/api/auth/login', { body: { email: alice.email, password: alice.password } });
    assert.equal(again.status, 200);
    alice.token = again.data.token;
    assert.equal((await call('GET', '/api/auth/me', { token: alice.token })).status, 200);
  });

  it('changes the password from settings and keeps this session signed in', async () => {
    const old = alice.token;
    assert.equal((await call('PUT', '/api/auth/password', { token: old, body: { currentPassword: 'nope', newPassword: 'NewPass#2026' } })).status, 400);
    assert.equal((await call('PUT', '/api/auth/password', { token: old, body: { currentPassword: alice.password, newPassword: 'weak' } })).status, 400);
    const res = await call('PUT', '/api/auth/password', { token: old, body: { currentPassword: alice.password, newPassword: 'NewPass#2026' } });
    assert.equal(res.status, 200);
    assert.equal((await call('GET', '/api/auth/me', { token: old })).status, 401, 'other sessions are signed out');
    assert.equal((await call('GET', '/api/auth/me', { token: res.data.token })).status, 200, 'this session continues');
    alice.password = 'NewPass#2026';
    alice.token = res.data.token;
  });

  it('forgot password: same answer for known and unknown emails, and a link is created', async () => {
    const unknown = await call('POST', '/api/auth/forgot-password', { body: { email: 'ghost@example.com' } });
    const token = await captureResetToken(async () => {
      const known = await call('POST', '/api/auth/forgot-password', { body: { email: alice.email } });
      assert.equal(known.status, 200);
      assert.equal(known.data.message, unknown.data.message);
    });
    assert.match(token, /^[a-f0-9]{64}$/);
    const stored = await one<{ resetTokenHash: string }>('select reset_token_hash from users where id = $1', [alice.id]);
    assert.ok(stored.resetTokenHash && !stored.resetTokenHash.includes(token), 'only a hash of the token is stored');
    assert.equal((await call('POST', '/api/auth/forgot-password', { body: { email: 'bad' } })).status, 400);
    (globalThis as Json).__resetToken = token;
  });

  it('reset password: rejects bad or weak input, then works exactly once and revokes old sessions', async () => {
    const token = (globalThis as Json).__resetToken as string;
    assert.equal((await call('POST', '/api/auth/reset-password', { body: { token: 'abc', password: 'Fresh#Pass99' } })).status, 400);
    assert.equal((await call('POST', '/api/auth/reset-password', { body: { token, password: 'weak' } })).status, 400);
    const res = await call('POST', '/api/auth/reset-password', { body: { token, password: 'Fresh#Pass99' } });
    assert.equal(res.status, 200);
    assert.equal((await call('POST', '/api/auth/reset-password', { body: { token, password: 'Another#Pass1' } })).status, 400, 'a link works only once');
    assert.equal((await call('GET', '/api/auth/me', { token: alice.token })).status, 401, 'tokens issued before the reset are revoked');
    assert.equal((await call('POST', '/api/auth/login', { body: { email: alice.email, password: alice.password } })).status, 401, 'old password no longer works');
    const login = await call('POST', '/api/auth/login', { body: { email: alice.email, password: 'Fresh#Pass99' } });
    assert.equal(login.status, 200);
    alice.token = login.data.token;
  });

  it('an expired reset link is rejected', async () => {
    const token = await captureResetToken(() => call('POST', '/api/auth/forgot-password', { body: { email: bob.email }, ip: '10.2.2.2' }));
    await sql.query("update users set reset_token_expires_at = now() - interval '1 minute' where id = $1", [bob.id]);
    assert.equal((await call('POST', '/api/auth/reset-password', { body: { token, password: 'Fresh#Pass99' }, ip: '10.2.2.2' })).status, 400);
  });
});

describe('14. API error handling', () => {
  it('returns clear JSON errors', async () => {
    const malformed = await call('POST', '/api/auth/login', { body: '{ not json' });
    assert.equal(malformed.status, 400);
    assert.equal(malformed.body.success, false);
    const unknownRoute = await call('GET', '/api/does-not-exist', { token: alice.token });
    assert.equal(unknownRoute.status, 404);
    assert.equal(unknownRoute.body.success, false);
    assert.equal((await call('GET', '/api/topics/not-a-uuid', { token: alice.token })).status, 404);
    assert.equal((await call('GET', '/api/courses/not-a-uuid', { token: alice.token })).status, 404);
  });

  it('never leaks internals in errors', async () => {
    const res = await call('GET', '/api/topics/00000000-0000-4000-8000-000000000000', { token: alice.token });
    assert.equal(res.status, 404);
    assert.ok(!JSON.stringify(res.body).match(/select |postgres|stack/i));
  });

  it('answers cross-origin browser requests only for the configured website (CORS)', async () => {
    const own = await fetch(base + '/api/health', { headers: { Origin: 'http://localhost:5173' } });
    assert.equal(own.headers.get('access-control-allow-origin'), 'http://localhost:5173');
    const foreign = await fetch(base + '/api/health', { headers: { Origin: 'https://evil.example' } });
    assert.equal(foreign.headers.get('access-control-allow-origin'), null);
  });
});

describe('database connection strings', () => {
  it('drops URL options that would override our TLS setting (Vercel / Supabase integration URLs)', async () => {
    const { cleanConnectionString } = await import('../db');
    const base = 'postgres://postgres.abc:fake-pass@aws-0-eu-west-1.pooler.supabase.com:6543/postgres';
    assert.equal(cleanConnectionString(`${base}?sslmode=require&supa=base-pooler.x`), base);
    assert.equal(cleanConnectionString(`${base}?supa=base-pooler.x&sslmode=require`), base);
    assert.equal(cleanConnectionString(`${base}?sslmode=require`), base);
    assert.equal(cleanConnectionString(`${base}?application_name=edumind&sslmode=require`), `${base}?application_name=edumind`);
    assert.equal(cleanConnectionString(base), base);
  });
});

describe('first-run seeding on an empty database', () => {
  const probePath = path.resolve(__dirname, 'seedProbe.ts');
  const run = (dir: string, adminPassword?: string) => {
    const childEnv: NodeJS.ProcessEnv = { ...process.env, NODE_ENV: 'test', JWT_SECRET, DATABASE_URL: `pglite://${dir.replace(/\\/g, '/')}/db` };
    delete childEnv.ADMIN_PASSWORD;
    if (adminPassword) childEnv.ADMIN_PASSWORD = adminPassword;
    const out = execFileSync(process.execPath, ['--import', 'tsx', probePath], { env: childEnv, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    return JSON.parse(out.split('\n').find((l) => l.startsWith('RESULT '))!.slice(7)) as { courses: number; lessons: number; admins: number; adminRegisterStatus: number };
  };

  it('loads the courses even without ADMIN_PASSWORD, adds the admin only when it is set, and reserves the admin address', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'edumind-seed-'));
    try {
      const first = run(dir); // brand-new database, no ADMIN_PASSWORD
      assert.equal(first.courses, 6, 'learners get the sample courses straight away');
      assert.equal(first.lessons, 11);
      assert.equal(first.admins, 0, 'no admin account (and no default password) was created');
      assert.equal(first.adminRegisterStatus, 409, 'nobody can register the reserved admin address');

      const second = run(dir, 'Later#Admin2026'); // same database, the owner has now set ADMIN_PASSWORD
      assert.equal(second.courses, 6, 'the curriculum is not loaded twice');
      assert.equal(second.admins, 1, 'the admin account is created');

      const third = run(dir, 'Another#Admin2027'); // setting a different password later must not take over the admin
      assert.equal(third.admins, 1);
      assert.equal(third.courses, 6);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('demo learner seed', () => {
  it('creates a believable demo account through the real services', async () => {
    const { seedDemoLearner } = await import('../seed/demo');
    const demo = await seedDemoLearner();
    const login = await call('POST', '/api/auth/login', { body: { email: demo.email, password: demo.password } });
    assert.equal(login.status, 200);
    const dash = (await call('GET', '/api/analytics/dashboard', { token: login.data.token })).data;
    assert.equal(dash.kpis.lessonsCompleted, 2);
    assert.equal(dash.kpis.quizzesTaken, 1);
    assert.equal(dash.kpis.enrolledCourses, 2);
  });
});

describe('rate limiting', () => {
  it('slows down repeated wrong-password attempts from one address', async () => {
    let blockedAt = 0;
    for (let attempt = 1; attempt <= 30 && !blockedAt; attempt++) {
      const res = await call('POST', '/api/auth/login', { body: { email: alice.email, password: 'Wrong#Pass1' }, ip: '10.9.9.9' });
      if (res.status === 429) blockedAt = attempt;
    }
    assert.ok(blockedAt > 0 && blockedAt <= 22, `expected a 429 within ~21 attempts, got ${blockedAt}`);
    // someone else on another address is not affected
    assert.equal((await call('POST', '/api/auth/login', { body: { email: alice.email, password: 'Fresh#Pass99' }, ip: '10.8.8.8' })).status, 200);
  });
});
