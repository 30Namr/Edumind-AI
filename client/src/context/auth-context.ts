import { createContext, useContext } from 'react';
import type { UserProfile } from '@/types';
import type { RegisterPayload } from '@/services/auth.service';

// The context object and its hook live apart from the <AuthProvider> component so Vite's
// Fast Refresh can hot-reload the provider without tearing the app down.

export interface AuthContextValue {
  user: UserProfile | null;
  token: string | null;
  loading: boolean;
  /** Why the last session ended; lets the router decide whether to remember the page the user was on. */
  sessionEndedBy: 'logout' | 'expired' | null;
  login: (email: string, password: string) => Promise<UserProfile>;
  register: (payload: RegisterPayload) => Promise<UserProfile>;
  googleLogin: (credential: string) => Promise<UserProfile>;
  /** Adopt a session returned by the API (e.g. after changing the password). */
  applySession: (session: { token: string; user: UserProfile }) => UserProfile;
  /** `silent` skips the "signed out" notification (used when another flow ends the session). */
  logout: (options?: { silent?: boolean }) => void;
  refreshUser: () => Promise<void>;
  updateUserLocal: (updated: UserProfile) => void;
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function useAuthContext() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuthContext must be used within AuthProvider');
  return ctx;
}
