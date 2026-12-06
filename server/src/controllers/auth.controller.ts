import crypto from 'crypto';
import type { Response } from 'express';
import { UserModel, UserTopicMasteryModel, TopicModel } from '../models';
import { env } from '../config/env';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';
import { comparePassword, DUMMY_PASSWORD_HASH, hashPassword } from '../utils/password';
import { signToken } from '../utils/jwt';
import {
  normalizeEmail,
  validateEmail,
  validateFullName,
  validatePassword,
} from '../utils/validators';
import { sendPasswordResetEmail } from '../services/mailer.service';
import type { AuthenticatedRequest } from '../middleware/auth.middleware';

const sha256 = (value: string) => crypto.createHash('sha256').update(value).digest('hex');

function isDuplicateKeyError(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: number }).code === 11000;
}

function formatUser(u: InstanceType<typeof UserModel>) {
  return {
    id: String(u._id),
    fullName: u.fullName,
    email: u.email,
    role: u.role,
    educationLevel: u.educationLevel,
    classOrSemester: u.classOrSemester,
    preferredSubjects: u.preferredSubjects,
    learningGoals: u.learningGoals,
    onboardingCompleted: u.onboardingCompleted,
    streakDays: u.streakDays,
    totalStudyMinutes: u.totalStudyMinutes,
    preferences: u.preferences,
  };
}

export const register = asyncHandler(async (req, res: Response) => {
  const {
    fullName,
    email,
    password,
    educationLevel,
    classOrSemester,
    preferredSubjects,
    learningGoals,
  } = req.body;

  const validationError =
    validateFullName(fullName) || validateEmail(email) || validatePassword(password);
  if (validationError) throw new ApiError(400, validationError);

  const normalizedEmail = normalizeEmail(email);
  const existing = await UserModel.findOne({ email: normalizedEmail });
  if (existing) {
    throw new ApiError(409, 'An account with this email already exists.');
  }

  const passwordHash = await hashPassword(password);
  let user;
  try {
    user = await UserModel.create({
      fullName: fullName.trim(),
      email: normalizedEmail,
      passwordHash,
      educationLevel: typeof educationLevel === 'string' && educationLevel ? educationLevel : 'Undergraduate',
      classOrSemester: typeof classOrSemester === 'string' && classOrSemester ? classOrSemester : 'Semester 1',
      preferredSubjects:
        Array.isArray(preferredSubjects) && preferredSubjects.length
          ? preferredSubjects.filter((s: unknown) => typeof s === 'string')
          : ['JavaScript'],
      learningGoals: typeof learningGoals === 'string' ? learningGoals : '',
    });
  } catch (err) {
    // Two simultaneous sign-ups can both pass the findOne above; the unique index catches the loser.
    if (isDuplicateKeyError(err)) throw new ApiError(409, 'An account with this email already exists.');
    throw err;
  }

  const token = signToken({ userId: String(user._id), role: user.role });
  res.status(201).json({ success: true, data: { token, user: formatUser(user) } });
});

export const login = asyncHandler(async (req, res: Response) => {
  const { email, password } = req.body;
  if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
    throw new ApiError(400, 'Email and password are required.');
  }
  if (validateEmail(email)) {
    throw new ApiError(400, 'Please enter a valid email address.');
  }

  const user = await UserModel.findOne({ email: normalizeEmail(email) });
  // Always run a bcrypt comparison so unknown emails cost the same time as wrong passwords.
  const valid = await comparePassword(password, user ? user.passwordHash : DUMMY_PASSWORD_HASH);
  if (!user || !valid) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  const token = signToken({ userId: String(user._id), role: user.role });
  res.json({ success: true, data: { token, user: formatUser(user) } });
});

// Public, non-secret settings the login screen needs (the Google client ID is public by design).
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
  exp?: string;
}

export const googleLogin = asyncHandler(async (req, res: Response) => {
  if (!env.googleClientId) {
    throw new ApiError(501, 'Google sign-in is not configured on this server.');
  }
  const { credential } = req.body;
  if (typeof credential !== 'string' || !credential || credential.length > 4096) {
    throw new ApiError(400, 'Google credential is required.');
  }

  // Google validates the signature and expiry of the ID token; we then check who it was issued for.
  let info: GoogleTokenInfo;
  try {
    const resp = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`,
      { signal: AbortSignal.timeout(8000) }
    );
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
  let user = await UserModel.findOne({ $or: [{ googleId: info.sub }, { email }] });
  if (!user) {
    const randomSecret = crypto.randomBytes(32).toString('hex');
    user = await UserModel.create({
      fullName: (info.name || email.split('@')[0]).slice(0, 80),
      email,
      passwordHash: await hashPassword(randomSecret),
      authProvider: 'google',
      googleId: info.sub,
    });
  } else if (!user.googleId) {
    // Same verified email as an existing local account: link it rather than create a duplicate.
    user.googleId = info.sub;
    await user.save();
  }

  const token = signToken({ userId: String(user._id), role: user.role });
  res.json({ success: true, data: { token, user: formatUser(user) } });
});

export const getMe = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const user = await UserModel.findById(req.user!.userId);
  if (!user) throw new ApiError(404, 'User profile not found.');
  res.json({ success: true, data: formatUser(user) });
});

const FORGOT_PASSWORD_MESSAGE =
  'If an account exists for that email, a password reset link is on its way. It stays valid for a short time.';

export const forgotPassword = asyncHandler(async (req, res: Response) => {
  const { email } = req.body;
  const emailError = validateEmail(email);
  if (emailError) throw new ApiError(400, emailError);

  const user = await UserModel.findOne({ email: normalizeEmail(email) });
  if (user) {
    // 256-bit random token; only its hash is stored, so a database leak can't be used to reset accounts.
    const rawToken = crypto.randomBytes(32).toString('hex');
    await UserModel.updateOne(
      { _id: user._id },
      {
        passwordResetTokenHash: sha256(rawToken),
        passwordResetExpiresAt: new Date(Date.now() + env.passwordResetTtlMinutes * 60 * 1000),
      }
    );
    const resetUrl = `${env.clientOrigin.replace(/\/$/, '')}/reset-password?token=${rawToken}`;
    // Not awaited: the response must look identical (and arrive as fast) whether or not the account exists.
    sendPasswordResetEmail(user.email, user.fullName, resetUrl).catch((err) =>
      console.error('[EduMind Mail] Failed to send reset email:', err)
    );
  }

  res.json({ success: true, data: { message: FORGOT_PASSWORD_MESSAGE } });
});

export const resetPassword = asyncHandler(async (req, res: Response) => {
  const { token, password } = req.body;
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) {
    throw new ApiError(400, 'This reset link is invalid or has expired. Please request a new one.');
  }
  const passwordError = validatePassword(password);
  if (passwordError) throw new ApiError(400, passwordError);

  const user = await UserModel.findOne({
    passwordResetTokenHash: sha256(token),
    passwordResetExpiresAt: { $gt: new Date() },
  }).select('+passwordResetTokenHash +passwordResetExpiresAt');
  if (!user) {
    throw new ApiError(400, 'This reset link is invalid or has expired. Please request a new one.');
  }

  user.passwordHash = await hashPassword(password);
  user.passwordResetTokenHash = undefined;
  user.passwordResetExpiresAt = undefined;
  await user.save();

  res.json({
    success: true,
    data: { message: 'Your password has been updated. You can now sign in with your new password.' },
  });
});

export const updateProfile = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const user = await UserModel.findById(req.user!.userId);
  if (!user) throw new ApiError(404, 'User not found.');

  const { fullName, learningGoals, educationLevel, classOrSemester, preferredSubjects, preferences } =
    req.body;

  if (fullName) user.fullName = fullName;
  if (learningGoals !== undefined) user.learningGoals = learningGoals;
  if (educationLevel) user.educationLevel = educationLevel;
  if (classOrSemester) user.classOrSemester = classOrSemester;
  if (Array.isArray(preferredSubjects)) user.preferredSubjects = preferredSubjects;
  if (preferences) {
    user.preferences = { ...user.preferences, ...preferences };
  }

  await user.save();
  res.json({ success: true, data: formatUser(user) });
});

export const completeOnboarding = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const user = await UserModel.findById(req.user!.userId);
  if (!user) throw new ApiError(404, 'User not found.');

  const { initialAnswers = [], preferredSubjects, learningGoals } = req.body;
  if (Array.isArray(preferredSubjects) && preferredSubjects.length > 0) {
    user.preferredSubjects = preferredSubjects;
  }
  if (learningGoals !== undefined) {
    user.learningGoals = learningGoals;
  }
  user.onboardingCompleted = true;
  await user.save();

  const correctKey: Record<string, number> = { q1: 2, q2: 1, q3: 1 };
  let correctCount = 0;
  for (const ans of initialAnswers) {
    if (correctKey[ans.questionId] === ans.selectedOption) correctCount++;
  }
  const initialScore = Math.round((correctCount / 3) * 70) + 15;

  const firstTopic = await TopicModel.findOne().sort({ order: 1 });
  if (firstTopic) {
    await UserTopicMasteryModel.findOneAndUpdate(
      { userId: user._id, topicId: firstTopic._id },
      {
        $setOnInsert: {
          subjectId: firstTopic.subjectId,
          masteryScore: initialScore,
          retentionScore: 95,
          lastStudiedAt: new Date(),
        },
      },
      { upsert: true, new: true }
    );
  }

  res.json({
    success: true,
    data: {
      profile: formatUser(user),
      recommendedTopicId: firstTopic ? String(firstTopic._id) : '',
    },
  });
});
