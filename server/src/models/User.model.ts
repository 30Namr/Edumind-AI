import mongoose, { Document, Schema } from 'mongoose';

export interface IUser extends Document {
  fullName: string;
  email: string;
  passwordHash: string;
  authProvider: 'local' | 'google';
  googleId?: string;
  passwordResetTokenHash?: string;
  passwordResetExpiresAt?: Date;
  role: 'student' | 'admin';
  educationLevel: string;
  classOrSemester: string;
  preferredSubjects: string[];
  learningGoals: string;
  onboardingCompleted: boolean;
  streakDays: number;
  lastActiveDate?: Date;
  totalStudyMinutes: number;
  preferences: {
    preferredLanguage: string;
    explanationStyle: string;
    dailyStudyGoalMinutes: number;
    notificationsEnabled: boolean;
    darkMode: boolean;
  };
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    authProvider: { type: String, enum: ['local', 'google'], default: 'local' },
    googleId: { type: String, unique: true, sparse: true },
    // Only the SHA-256 of the emailed token is stored; hidden from queries unless explicitly selected.
    passwordResetTokenHash: { type: String, select: false, index: true },
    passwordResetExpiresAt: { type: Date, select: false },
    role: { type: String, enum: ['student', 'admin'], default: 'student' },
    educationLevel: { type: String, default: 'Undergraduate' },
    classOrSemester: { type: String, default: 'Semester 1' },
    preferredSubjects: { type: [String], default: ['JavaScript'] },
    learningGoals: { type: String, default: '' },
    onboardingCompleted: { type: Boolean, default: false },
    streakDays: { type: Number, default: 1 },
    lastActiveDate: { type: Date, default: Date.now },
    totalStudyMinutes: { type: Number, default: 0 },
    preferences: {
      preferredLanguage: { type: String, default: 'English' },
      explanationStyle: { type: String, default: 'simple_english' },
      dailyStudyGoalMinutes: { type: Number, default: 45 },
      notificationsEnabled: { type: Boolean, default: true },
      darkMode: { type: Boolean, default: false },
    },
  },
  { timestamps: true }
);

export const UserModel = mongoose.model<IUser>('User', UserSchema);
