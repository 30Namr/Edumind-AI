import { useCallback, useEffect, useState } from 'react';
import { authService } from '@/services/auth.service';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/context/toast-context';

/**
 * Wires "Continue with Google" to the backend. The client ID comes from the server (GOOGLE_CLIENT_ID),
 * so enabling Google sign-in only requires configuring the server. `clientId` stays null (and the
 * button stays hidden) when it isn't configured.
 */
export function useGoogleAuth() {
  const { googleLogin } = useAuth();
  const toast = useToast();
  const [clientId, setClientId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    authService
      .getConfig()
      .then((cfg) => !cancelled && setClientId(cfg.googleClientId))
      .catch(() => !cancelled && setClientId(null));
    return () => {
      cancelled = true;
    };
  }, []);

  const onCredential = useCallback(
    async (credential: string) => {
      setBusy(true);
      setError(null);
      try {
        const user = await googleLogin(credential);
        toast.success(`Welcome, ${user.fullName.split(' ')[0]}!`, 'Signed in with Google.');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Google sign-in failed. Please try again.');
      } finally {
        setBusy(false);
      }
    },
    [googleLogin, toast]
  );

  const onLoadError = useCallback(() => {
    setError('Could not load Google sign-in. Check your connection or use email instead.');
  }, []);

  return { clientId, busy, error, clearError: () => setError(null), onCredential, onLoadError };
}
