import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, KeyRound, LinkIcon } from 'lucide-react';
import { authService } from '@/services/auth.service';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/context/toast-context';
import { ROUTES } from '@/config/routes.config';
import { validateConfirmPassword, validatePassword } from '@/utils/validators';
import { FormAlert } from '@/components/auth/FormAlert';
import { PasswordField } from '@/components/auth/PasswordField';
import { PasswordStrength } from '@/components/auth/PasswordStrength';
import { SubmitButton } from '@/components/auth/SubmitButton';
import type { AuthPageProps } from './AuthShell';

export function ResetPasswordPage({ onNavigate }: AuthPageProps) {
  const { user, logout } = useAuth();
  const toast = useToast();

  // Read the token once, then scrub it from the address bar so it doesn't linger in history or Referer headers.
  const [token] = useState(() => new URLSearchParams(window.location.search).get('token') ?? '');
  useEffect(() => {
    if (window.location.search) window.history.replaceState({}, '', window.location.pathname);
  }, []);

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<{ password?: string; confirm?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [linkExpired, setLinkExpired] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const passwordRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);

  const requestNewLink = (
    <button
      type="button"
      onClick={() => onNavigate(ROUTES.forgotPassword)}
      className="mt-6 h-[54px] w-full rounded-2xl auth-gradient-btn text-[16px] font-bold text-white shadow-teal transition-all hover:-translate-y-0.5 hover:shadow-teal-lg"
    >
      Request a new link
    </button>
  );

  if (!token || linkExpired) {
    return (
      <div className="animate-fade-up text-center">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-amber-50 text-amber-600 ring-8 ring-amber-50/60">
          <LinkIcon className="h-8 w-8" aria-hidden="true" />
        </span>
        <h3 className="mt-5 text-xl font-extrabold text-ink-900">This reset link can&apos;t be used</h3>
        <p className="mt-2 text-[15px] leading-relaxed text-ink-600" role="alert">
          {linkExpired && formError
            ? formError
            : 'The link is missing, invalid or has expired. Reset links work once and only for a short time.'}
        </p>
        {requestNewLink}
        <button
          type="button"
          onClick={() => onNavigate(ROUTES.login)}
          className="touch-target mx-auto mt-5 flex items-center gap-2 text-[15px] font-bold text-brand-600 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to sign in
        </button>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const nextErrors = {
      password: validatePassword(password) ?? undefined,
      confirm: validateConfirmPassword(password, confirm) ?? undefined,
    };
    setErrors(nextErrors);
    if (nextErrors.password) return passwordRef.current?.focus();
    if (nextErrors.confirm) return confirmRef.current?.focus();

    setSubmitting(true);
    try {
      await authService.resetPassword({ token, password });
      toast.success('Password updated', 'Sign in with your new password.');
      // If someone was already signed in on this browser, end that session so the new password is what counts.
      if (user) logout({ silent: true });
      onNavigate(`${ROUTES.login}?reset=1`, { replace: true });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'We could not reset your password. Please try again.';
      if (/invalid or has expired/i.test(message)) {
        setFormError(message);
        setLinkExpired(true);
      } else {
        setFormError(message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <p className="mb-5 text-[15px] leading-relaxed text-ink-600">
        Choose a new password for your account. You&apos;ll use it the next time you sign in.
      </p>
      {formError && <FormAlert>{formError}</FormAlert>}

      <form onSubmit={handleSubmit} noValidate className="space-y-4 sm:space-y-5">
        <PasswordField
          ref={passwordRef}
          label="New Password"
          name="new-password"
          autoComplete="new-password"
          placeholder="Create a password"
          value={password}
          error={errors.password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (errors.password) setErrors((p) => ({ ...p, password: validatePassword(e.target.value) ?? undefined }));
            if (confirm && errors.confirm) {
              setErrors((p) => ({ ...p, confirm: validateConfirmPassword(e.target.value, confirm) ?? undefined }));
            }
          }}
        />
        <PasswordStrength password={password} />
        <PasswordField
          ref={confirmRef}
          label="Confirm New Password"
          name="confirm-password"
          autoComplete="new-password"
          placeholder="Re-enter your new password"
          value={confirm}
          error={errors.confirm}
          onChange={(e) => {
            setConfirm(e.target.value);
            if (errors.confirm) setErrors((p) => ({ ...p, confirm: validateConfirmPassword(password, e.target.value) ?? undefined }));
          }}
        />
        <SubmitButton
          loading={submitting}
          loadingLabel="Updating password…"
          icon={<KeyRound className="h-5 w-5" aria-hidden="true" />}
        >
          Update Password
        </SubmitButton>
      </form>

      <button
        type="button"
        onClick={() => onNavigate(ROUTES.login)}
        className="touch-target mx-auto mt-6 flex items-center gap-2 text-[15px] font-bold text-brand-600 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to sign in
      </button>
    </>
  );
}
