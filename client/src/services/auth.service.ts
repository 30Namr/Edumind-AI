import type { UserProfile } from '@/types';
import { apiRequest } from './apiClient';

export interface RegisterPayload {
  fullName: string;
  email: string;
  password: string;
  educationLevel?: string;
  classOrSemester?: string;
  preferredSubjects?: string[];
  learningGoals?: string;
}

export const authService = {
  login(payload: { email: string; password: string }) {
    return apiRequest<{ token: string; user: UserProfile }>('/auth/login', {
      method: 'POST',
      body: payload,
    });
  },
  register(payload: RegisterPayload) {
    return apiRequest<{ token: string; user: UserProfile }>('/auth/register', {
      method: 'POST',
      body: payload,
    });
  },
  getMe() {
    return apiRequest<UserProfile>('/auth/me');
  },
  forgotPassword(email: string) {
    return apiRequest<{ message: string }>('/auth/forgot-password', {
      method: 'POST',
      body: { email },
    });
  },
  resetPassword(payload: { token: string; password: string }) {
    return apiRequest<{ message: string }>('/auth/reset-password', {
      method: 'POST',
      body: payload,
    });
  },
  googleLogin(credential: string) {
    return apiRequest<{ token: string; user: UserProfile }>('/auth/google', {
      method: 'POST',
      body: { credential },
    });
  },
  getConfig() {
    return apiRequest<{ googleClientId: string | null }>('/auth/config');
  },
  /** Signs out on the server too, so this token (and any other) stops working immediately. */
  logout() {
    return apiRequest<{ loggedOut: boolean }>('/auth/logout', { method: 'POST' });
  },
  changePassword(payload: { currentPassword: string; newPassword: string }) {
    return apiRequest<{ token: string; user: UserProfile }>('/auth/password', {
      method: 'PUT',
      body: payload,
    });
  },
  updateProfile(payload: Partial<Omit<UserProfile, 'profileImage'>> & { profileImage?: string | null }) {
    return apiRequest<UserProfile>('/auth/profile', {
      method: 'PUT',
      body: payload,
    });
  },
  completeOnboarding(payload: {
    initialAnswers: { questionId: string; selectedOption: number }[];
    preferredSubjects: string[];
    learningGoals: string;
  }) {
    return apiRequest<{ profile: UserProfile; recommendedTopicId: string }>('/onboarding/complete', {
      method: 'POST',
      body: payload,
    });
  },
};
