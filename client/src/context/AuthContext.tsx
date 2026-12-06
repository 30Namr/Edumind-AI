import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { UserProfile } from '@/types';
import { authService, type RegisterPayload } from '@/services/auth.service';
import { AUTH_EXPIRED_EVENT, TOKEN_KEY } from '@/services/apiClient';
import { useToast } from '@/context/toast-context';
import { AuthContext } from '@/context/auth-context';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const toast = useToast();
  const toastRef = useRef(toast);
  toastRef.current = toast;

  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY));
  // Only block rendering while a stored token is being verified; signed-out visitors see sign-in at once.
  const [loading, setLoading] = useState<boolean>(() => Boolean(localStorage.getItem(TOKEN_KEY)));
  const [sessionEndedBy, setSessionEndedBy] = useState<'logout' | 'expired' | null>(null);

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
  }, []);

  const startSession = useCallback((res: { token: string; user: UserProfile }) => {
    localStorage.setItem(TOKEN_KEY, res.token);
    setToken(res.token);
    setUser(res.user);
    setSessionEndedBy(null);
    return res.user;
  }, []);

  const refreshUser = useCallback(async () => {
    if (!localStorage.getItem(TOKEN_KEY)) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      setUser(await authService.getMe());
    } catch {
      // A rejected token already fired AUTH_EXPIRED_EVENT. For any other failure (e.g. the API is
      // down) the learner simply lands on sign-in; their stored token is kept for the next attempt.
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  // The server rejected our token mid-session (expired / invalid): drop it and explain why.
  useEffect(() => {
    const onExpired = () => {
      clearSession();
      setSessionEndedBy('expired');
      toastRef.current.info('Session expired', 'Please sign in again to continue.');
    };
    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired);
  }, [clearSession]);

  // Keep tabs in sync: signing out (or in) elsewhere is reflected here.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== TOKEN_KEY) return;
      if (!e.newValue) {
        setToken(null);
        setUser(null);
      } else {
        setToken(e.newValue);
        refreshUser();
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [refreshUser]);

  const login = async (email: string, password: string) =>
    startSession(await authService.login({ email, password }));

  const register = async (payload: RegisterPayload) =>
    startSession(await authService.register(payload));

  const googleLogin = async (credential: string) =>
    startSession(await authService.googleLogin(credential));

  const logout = (options?: { silent?: boolean }) => {
    // Revoke the session on the server first (the request captures the token before it is removed).
    // If the network is down the browser still signs out; the token simply expires on its own.
    authService.logout().catch(() => undefined);
    clearSession();
    setSessionEndedBy('logout');
    if (!options?.silent) toast.info('Signed out', 'You have been signed out safely.');
  };

  const updateUserLocal = (updated: UserProfile) => setUser(updated);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        sessionEndedBy,
        login,
        register,
        googleLogin,
        applySession: startSession,
        logout,
        refreshUser,
        updateUserLocal,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
