import crypto from 'crypto';
import type { Response } from 'express';
import { env } from '../config/env';
import { isUniqueViolation, queryOne, transaction } from '../db';
import type { AuthenticatedRequest } from '../middleware/auth.middleware';
import { courseModel } from '../models/course.model';
import { enrollmentModel } from '../models/enrollment.model';
import { userModel } from '../models/user.model';
import { sendPasswordResetEmail } from '../services/mailer.service';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';
import { formatAccount } from '../utils/formatAccount';
import { signToken } from '../utils/jwt';
import { comparePassword, DUMMY_PASSWORD_HASH, hashPassword } from '../utils/password';
import { ADMIN_EMAIL, normalizeEmail, validateEmail, validateFullName, validatePassword } from '../utils/validators';

const sha256 = (value: string) => crypto.createHash('sha256').update(value).digest('hex');
const EXPLANATION_STYLES = ['simple_english', 'beginner', 'real_world', 'step_by_step', 'hindi', 'hinglish'];

async function sessionFor(userId: string, tokenVersion: number) {
  const account = await userModel.findAccount(userId);
  return { token: signToken({ userId, tv: tokenVersion }), user: formatAccount(account!) };
}

const text = (value: unknown, max: number): string | undefined =>
  typeof value === 'string' ? value.trim().slice(0, max) : undefined;

const stringList = (value: unknown, maxItems = 20, maxLength = 60): string[] | undefined =>
  Array.isArray(value)
    ? value.filter((v): v is string => typeof v === 'string' && v.trim() !== '').map((v) => v.trim().slice(0, maxLength)).slice(0, maxItems)
    : undefined;

// ---- register / login / logout -----------------------------------------------------------------

export const register = asyncHandler(async (req, res: Response) => {
  const { fullName, email, password, educationLevel, classOrSemester, preferredSubjects, learningGoals } = req.body;

  const validationError = validateFullName(fullName) || validateEmail(email) || validatePassword(password);
  if (validationError) throw new ApiError(400, validationError);

  const normalizedEmail = normalizeEmail(email);
  if (normalizedEmail === ADMIN_EMAIL || (await userModel.findCredentialsByEmail(normalizedEmail))) {
    throw new ApiError(409, 'An account with this email already exists.');
  }

  const passwordHash = await hashPassword(password);
  const subjects = stringList(preferredSubjects) ?? [];
  let userId: string;
  try {
    userId = await transaction(async (tx) => {
      const id = await userModel.create(
        tx,
        { fullName: fullName.trim(), email: normalizedEmail, passwordHash },
        {
          educationLevel: text(educationLevel, 60),
          classOrSemester: text(classOrSemester, 60),
          preferredSubjects: subjects.length ? subjects : ['JavaScript'],
          learningGoal: text(learningGoals, 500),
        }
      );
      await enrollmentModel.enrollByTitles(id, subjects.length ? subjects : ['JavaScript'], tx);
      return id;
    });
  } catch (err) {
    // Two simultaneous sign-ups can both pass the check above; the unique index catches the loser.
    if (isUniqueViolation(err)) throw new ApiError(409, 'An account with this email already exists.');
    throw err;
  }

  res.status(201).json({ success: true, data: await sessionFor(userId, 0) });
});

export const login = asyncHandler(async (req, res: Response) => {
  const { email, password } = req.body;
  if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
    throw new ApiError(400, 'Email and password are required.');
  }
  if (validateEmail(email)) throw new ApiError(400, 'Please enter a valid email address.');

  const user = await userModel.findCredentialsByEmail(normalizeEmail(email));
  // Always run a bcrypt comparison so unknown emails cost the same time as wrong passwords.
  const valid = await comparePassword(password, user ? user.passwordHash : DUMMY_PASSWORD_HASH);
  if (!user || !valid) throw new ApiError(401, 'Invalid email or password.');

  res.json({ success: true, data: await sessionFor(user.id, user.tokenVersion) });
});

/** Signs the learner out everywhere: every token issued so far stops working. */
export const logout = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  await userModel.bumpTokenVersion(req.user!.userId);
  res.json({ success: true, data: { loggedOut: true } });
});

// ---- profile / settings ------------------------------------------------------------------------

export const getMe = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const account = await userModel.findAccount(req.user!.userId);
  if (!account) throw new ApiError(404, 'User profile not found.');
  res.json({ success: true, data: formatAccount(account) });
});

const IMAGE_URL = /^https:\/\/[^\s]{1,480}$/i;
const IMAGE_DATA_URL = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/;

export const updateProfile = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.userId;
  const body = req.body ?? {};
  const prefs = (typeof body.preferences === 'object' && body.preferences) || {};

  if (body.fullName !== undefined) {
    const error = validateFullName(body.fullName);
    if (error) throw new ApiError(400, error);
  }

  const patch: Record<string, unknown> = {
    educationLevel: text(body.educationLevel, 60),
    classOrSemester: text(body.classOrSemester, 60),
    learningGoal: text(body.learningGoals, 500),
    preferredSubjects: stringList(body.preferredSubjects),
    preferredLanguage: text(prefs.preferredLanguage ?? body.preferredLanguage, 40),
  };

  const style = prefs.explanationStyle ?? body.explanationStyle;
  if (style !== undefined) {
    if (!EXPLANATION_STYLES.includes(style)) throw new ApiError(400, 'Unknown explanation style.');
    patch.explanationStyle = style;
  }
  const goal = prefs.dailyStudyGoalMinutes ?? body.dailyStudyGoalMinutes;
  if (goal !== undefined) {
    if (!Number.isInteger(goal) || goal < 5 || goal > 600) throw new ApiError(400, 'Daily study goal must be between 5 and 600 minutes.');
    patch.dailyStudyGoalMinutes = goal;
  }
  for (const key of ['notificationsEnabled', 'darkMode'] as const) {
    const value = prefs[key] ?? body[key];
    if (value !== undefined) {
      if (typeof value !== 'boolean') throw new ApiError(400, `${key} must be true or false.`);
      patch[key] = value;
    }
  }
  if (body.profileImage !== undefined) {
    if (body.profileImage !== null && !(typeof body.profileImage === 'string' && (IMAGE_URL.test(body.profileImage) || (body.profileImage.length < 400_000 && IMAGE_DATA_URL.test(body.profileImage))))) {
      throw new ApiError(400, 'Profile image must be an https image URL or a small PNG/JPEG/WebP/GIF.');
    }
    patch.profileImage = body.profileImage;
  }

  if (body.fullName !== undefined) await userModel.updateFullName(userId, body.fullName.trim());
  await userModel.updateProfile(userId, patch);
  if (Array.isArray(patch.preferredSubjects)) await enrollmentModel.enrollByTitles(userId, patch.preferredSubjects as string[]);

  res.json({ success: true, data: formatAccount((await userModel.findAccount(userId))!) });
});

/** Settings -> change password. Signs other devices out and hands back a fresh token for this one. */
export const changePassword = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { currentPassword, newPassword } = req.body ?? {};
  const account = await userModel.findAccount(req.user!.userId);
  const credentials = account ? await userModel.findCredentialsByEmail(account.email) : undefined;
  if (!credentials) throw new ApiError(404, 'User not found.');

  if (typeof currentPassword !== 'string' || !(await comparePassword(currentPassword, credentials.passwordHash))) {
    throw new ApiError(400, 'Your current password is not correct.');
  }
  const error = validatePassword(newPassword);
  if (error) throw new ApiError(400, error);

  await userModel.setPassword(credentials.id, await hashPassword(newPassword));
  const refreshed = await userModel.findCredentialsByEmail(account!.email);
  res.json({ success: true, data: await sessionFor(credentials.id, refreshed!.tokenVersion) });
});

// ---- onboarding --------------------------------------------------------------------------------

const ONBOARDING_ANSWER_KEY: Record<string, number> = { q1: 2, q2: 1, q3: 1 };

export const completeOnboarding = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.userId;
  const { initialAnswers = [], preferredSubjects, learningGoals } = req.body ?? {};

  const subjects = stringList(preferredSubjects);
  await userModel.updateProfile(userId, {
    preferredSubjects: subjects && subjects.length > 0 ? subjects : undefined,
    learningGoal: text(learningGoals, 500),
    onboardingCompleted: true,
  });

  const account = (await userModel.findAccount(userId))!;
  await enrollmentModel.enrollByTitles(userId, account.preferredSubjects);

  // Baseline check -> starting mastery for the learner's first lesson.
  let correct = 0;
  for (const answer of Array.isArray(initialAnswers) ? initialAnswers : []) {
    if (ONBOARDING_ANSWER_KEY[answer?.questionId] === answer?.selectedOption) correct++;
  }
  const initialScore = Math.round((correct / 3) * 70) + 15;

  const [firstCourse] = await courseModel.findByTitles(account.preferredSubjects);
  const firstLesson = await courseModel.firstLesson(firstCourse?.id);
  if (firstLesson) {
    await queryOne(
      `insert into lesson_progress (user_id, lesson_id, course_id, mastery_score, retention_score, last_studied_at)
       values ($1, $2, $3, $4, 95, now())
       on conflict (user_id, lesson_id) do nothing`,
      [userId, firstLesson.id, firstLesson.courseId, initialScore]
    );
  }

  res.json({
    success: true,
    data: { profile: formatAccount(account), recommendedTopicId: firstLesson?.id ?? '' },
  });
});

// ---- forgot / reset password ------------------------------------------------------------------

const FORGOT_PASSWORD_MESSAGE =
  'If an account exists for that email, a password reset link is on its way. It stays valid for a short time.';

export const forgotPassword = asyncHandler(async (req, res: Response) => {
  const { email } = req.body;
  const emailError = validateEmail(email);
  if (emailError) throw new ApiError(400, emailError);

  const user = await userModel.findCredentialsByEmail(normalizeEmail(email));
  if (user) {
    // 256-bit random token; only its hash is stored, so a database leak can't be used to reset accounts.
    const rawToken = crypto.randomBytes(32).toString('hex');
    await userModel.setResetToken(user.id, sha256(rawToken), new Date(Date.now() + env.passwordResetTtlMinutes * 60 * 1000));
    const resetUrl = `${env.clientOrigin.replace(/\/$/, '')}/reset-password?token=${rawToken}`;
    // On a normal server this is not awaited, so the response looks identical (and arrives as fast)
    // whether or not the account exists. Serverless hosts (Vercel) freeze the function the moment the
    // response is sent and would drop the email, so there we wait for it.
    const sending = sendPasswordResetEmail(user.email, user.fullName, resetUrl).catch((err) =>
      console.error('[EduMind Mail] Failed to send reset email:', err)
    );
    if (process.env.VERCEL) await sending;
  }

  res.json({ success: true, data: { message: FORGOT_PASSWORD_MESSAGE } });
});

export const resetPassword = asyncHandler(async (req, res: Response) => {
  const { token, password } = req.body;
  const invalid = new ApiError(400, 'This reset link is invalid or has expired. Please request a new one.');
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) throw invalid;
  const passwordError = validatePassword(password);
  if (passwordError) throw new ApiError(400, passwordError);

  const user = await userModel.findByValidResetToken(sha256(token));
  if (!user) throw invalid;

  await userModel.setPassword(user.id, await hashPassword(password));
  res.json({
    success: true,
    data: { message: 'Your password has been updated. You can now sign in with your new password.' },
  });
});

// ---- Google sign-in (optional) ----------------------------------------------------------------

export const getAuthConfig = asyncHandler(async (_req, res: Response) => {
  res.json({ success: true, data: { googleClientId: env.googleClientId || null } });
});

interface GoogleTokenInfo {
  aud?: string;
  iss?: string;
  sub?: string;
  email?: string;
  email_verified?: string | boolean;
  name?: string;
}

export const googleLogin = asyncHandler(async (req, res: Response) => {
  if (!env.googleClientId) throw new ApiError(501, 'Google sign-in is not configured on this server.');
  const { credential } = req.body;
  if (typeof credential !== 'string' || !credential || credential.length > 4096) {
    throw new ApiError(400, 'Google credential is required.');
  }

  // Google validates the signature and expiry of the ID token; we then check who it was issued for.
  let info: GoogleTokenInfo;
  try {
    const resp = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`, {
      signal: AbortSignal.timeout(8000),
    });
    if (!resp.ok) throw new Error(`tokeninfo ${resp.status}`);
    info = (await resp.json()) as GoogleTokenInfo;
  } catch {
    throw new ApiError(401, 'Google sign-in could not be verified. Please try again.');
  }

  const issuerOk = info.iss === 'accounts.google.com' || info.iss === 'https://accounts.google.com';
  const emailVerified = info.email_verified === true || info.email_verified === 'true';
  if (info.aud !== env.googleClientId || !issuerOk || !info.sub || !info.email || !emailVerified) {
    throw new ApiError(401, 'Google sign-in could not be verified. Please try again.');
  }

  const email = normalizeEmail(info.email);
  let user = (await userModel.findCredentialsByGoogleId(info.sub)) ?? (await userModel.findCredentialsByEmail(email));
  if (!user) {
    const passwordHash = await hashPassword(crypto.randomBytes(32).toString('hex'));
    let fullName = (info.name || email.split('@')[0]).trim().slice(0, 80);
    if (fullName.length < 2) fullName = fullName.padEnd(2, '_'); // users.full_name needs 2+ characters
    const id = await transaction((tx) =>
      userModel.create(
        tx,
        { fullName, email, passwordHash, authProvider: 'google', googleId: info.sub },
        { preferredSubjects: ['JavaScript'] }
      )
    );
    await enrollmentModel.enrollByTitles(id, ['JavaScript']);
    user = (await userModel.findCredentialsByEmail(email))!;
  } else if (!user.googleId) {
    // Same verified email as an existing local account: link it rather than create a duplicate.
    await userModel.linkGoogle(user.id, info.sub);
  }

  res.json({ success: true, data: await sessionFor(user.id, user.tokenVersion) });
});
