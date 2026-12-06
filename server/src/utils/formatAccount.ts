import type { Account } from '../models/user.model';

/** Shape the frontend expects (client/src/types UserProfile). Never includes secrets. */
export function formatAccount(a: Account) {
  return {
    id: a.id,
    fullName: a.fullName,
    email: a.email,
    role: a.role,
    profileImage: a.profileImage ?? undefined,
    educationLevel: a.educationLevel,
    classOrSemester: a.classOrSemester,
    preferredSubjects: a.preferredSubjects,
    learningGoals: a.learningGoal,
    onboardingCompleted: a.onboardingCompleted,
    streakDays: a.streakDays,
    totalStudyMinutes: a.totalStudyMinutes,
    preferences: {
      preferredLanguage: a.preferredLanguage,
      explanationStyle: a.explanationStyle,
      dailyStudyGoalMinutes: a.dailyStudyGoalMinutes,
      notificationsEnabled: a.notificationsEnabled,
      darkMode: a.darkMode,
    },
  };
}
