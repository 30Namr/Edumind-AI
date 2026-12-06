import { queryOne, transaction } from '../db';
import { enrollmentModel } from '../models/enrollment.model';
import { userModel } from '../models/user.model';
import { lessonService } from '../services/lesson.service';
import { quizService } from '../services/quiz.service';
import { hashPassword } from '../utils/password';

/**
 * Optional sample learner for trying the dashboard with real-looking data (`npm run db:seed:demo`).
 * Everything goes through the same services the app uses, so the numbers are genuine:
 * two completed lessons, one scored quiz, an enrollment and a study streak.
 */
export async function seedDemoLearner(password = process.env.DEMO_PASSWORD || 'Demo@12345') {
  const email = 'demo@edumind.ai';
  const existing = await userModel.findCredentialsByEmail(email);
  if (existing) return { email, password: '(already exists — unchanged)' };

  const userId = await transaction(async (tx) => {
    const id = await userModel.create(
      tx,
      { fullName: 'Demo Learner', email, passwordHash: await hashPassword(password) },
      { educationLevel: 'Undergraduate', classOrSemester: 'Semester 4', preferredSubjects: ['JavaScript', 'React'], learningGoal: 'Master full-stack JavaScript.' }
    );
    await enrollmentModel.enrollByTitles(id, ['JavaScript', 'React'], tx);
    return id;
  });
  // Outside the transaction on purpose: it uses its own connection and needs the committed profile row.
  await userModel.updateProfile(userId, { onboardingCompleted: true });

  const lessons = (
    await (await import('../db')).query<{ id: string }>(
      `select l.id from lessons l join courses c on c.id = l.course_id where c.slug = 'javascript' order by l.lesson_order limit 2`
    )
  ).rows;
  for (const lesson of lessons) await lessonService.complete(userId, lesson.id, 20);

  const course = await queryOne<{ id: string }>("select id from courses where slug = 'javascript'");
  if (course) {
    const quiz = await quizService.generate({ userId, courseId: course.id, difficulty: 'Intermediate', questionCount: 6 });
    // Answer most questions correctly so the demo dashboard shows a believable score.
    const answers = quiz.questions.map((q, i) => ({ questionId: q.id, answer: i === 0 ? 'wrong answer' : q.correctAnswer }));
    await quizService.submit(userId, quiz.quizId, answers, 240);
  }
  return { email, password };
}
