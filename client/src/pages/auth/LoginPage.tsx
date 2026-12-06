import React, { useEffect, useRef, useState } from 'react';
import { LogIn, Lock, Mail } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useGoogleAuth } from '@/hooks/useGoogleAuth';
import { useToast } from '@/context/toast-context';
import { ROUTES } from '@/config/routes.config';
import { validateEmail } from '@/utils/validators';
import { FormAlert } from '@/components/auth/FormAlert';
import { GoogleButton } from '@/components/auth/GoogleButton';
import { PasswordField } from '@/components/auth/PasswordField';
import { SubmitButton } from '@/components/auth/SubmitButton';
import { TextField } from '@/components/auth/TextField';
import type { AuthPageProps } from './AuthShell';

type LoginMode = 'email' | 'password';

const TABS: { mode: LoginMode; label: string; icon: typeof Mail }[] = [
  { mode: 'email', label: 'Email Login', icon: Mail },
  { mode: 'password', label: 'Password Login', icon: Lock },
];

export function LoginPage({ onNavigate }: AuthPageProps) {
  const { login } = useAuth();
  const toast = useToast();
  const google = useGoogleAuth();

  const [mode, setMode] = useState<LoginMode>('email');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  // Shown after a successful password reset (the reset page links here with ?reset=1).
  const [justReset] = useState(() => new URLSearchParams(window.location.search).get('reset') === '1');

  useEffect(() => {
    if (window.matchMedia('(pointer: fine)').matches) emailRef.current?.focus();
  }, []);

  const switchMode = (next: LoginMode) => {
    setMode(next);
    // Both tabs use the same credentials; the tab just decides which field you land in first.
    (next === 'email' ? emailRef : passwordRef).current?.focus();
  };

  const validateField = (field: 'email' | 'password', value: string) => {
    const message = field === 'email' ? validateEmail(value) : value ? null : 'Password is required.';
    setErrors((prev) => ({ ...prev, [field]: message ?? undefined }));
    return message;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    google.clearError();

    const emailError = validateField('email', email);
    const passwordError = validateField('password', password);
    if (emailError || passwordError) {
      (emailError ? emailRef : passwordRef).current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const user = await login(email.trim(), password);
      toast.success(`Welcome back, ${user.fullName.split(' ')[0]}!`, 'Taking you to your learning space…');
      // App redirects to the right dashboard as soon as the session is set.
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to sign in. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const busy = submitting || google.busy;

  return (
    <>
      <div
        role="tablist"
        aria-label="Sign in method"
        className="mb-6 grid grid-cols-2 gap-1.5 rounded-2xl bg-mist-100 p-1.5 short:mb-4"
      >
        {TABS.map(({ mode: tabMode, label, icon: Icon }) => {
          const active = mode === tabMode;
          return (
            <button
              key={tabMode}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => switchMode(tabMode)}
              className={`flex h-11 items-center justify-center gap-2 rounded-xl short:h-10 text-[14px] font-semibold transition-all duration-200 sm:text-[15px] ${
                active
                  ? 'bg-mint-100 text-brand-700 shadow-sm ring-1 ring-brand-200/60'
                  : 'text-ink-600 hover:bg-white/70 hover:text-ink-900'
              }`}
            >
              <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
              {label}
            </button>
          );
        })}
      </div>

      {justReset && !formError && (
        <FormAlert variant="success">Password updated. Sign in with your new password.</FormAlert>
      )}
      {(formError || google.error) && <FormAlert>{formError || google.error}</FormAlert>}

      <form onSubmit={handleSubmit} noValidate role="tabpanel" className="space-y-5 short:space-y-3.5">
        <TextField
          ref={emailRef}
          label="Email Address"
          icon={Mail}
          type="email"
          name="email"
          inputMode="email"
          autoComplete="email"
          placeholder="student@edumind.ai"
          value={email}
          error={errors.email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (errors.email) validateField('email', e.target.value);
          }}
          onBlur={() => email && validateField('email', email)}
        />

        <PasswordField
          ref={passwordRef}
          label="Password"
          name="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          value={password}
          error={errors.password}
          labelAside={
            <button
              type="button"
              onClick={() => onNavigate(ROUTES.forgotPassword)}
              className="touch-target text-[13px] font-semibold text-brand-600 transition-colors hover:text-brand-800 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500"
            >
              Forgot password?
            </button>
          }
          onChange={(e) => {
            setPassword(e.target.value);
            if (errors.password) validateField('password', e.target.value);
          }}
        />

        <SubmitButton
          loading={submitting}
          loadingLabel="Signing in…"
          disabled={google.busy}
          icon={<LogIn className="h-5 w-5" aria-hidden="true" />}
        >
          Sign In
        </SubmitButton>
      </form>

      {/* Only offered when the server has Google sign-in configured. */}
      {google.clientId && (
        <>
          <div className="my-5 flex items-center gap-4 text-sm text-ink-500 short:my-3.5" aria-hidden="true">
            <span className="h-px flex-1 bg-[#d5e1ee]" />
            or
            <span className="h-px flex-1 bg-[#d5e1ee]" />
          </div>
          <GoogleButton
            clientId={google.clientId}
            disabled={busy}
            onCredential={google.onCredential}
            onLoadError={google.onLoadError}
          />
        </>
      )}

      <p className="mt-6 text-center text-[15px] text-ink-600 short:mt-4">
        New to EduMind AI?{' '}
        <button
          type="button"
          onClick={() => onNavigate(ROUTES.register)}
          className="touch-target font-bold text-brand-600 transition-colors hover:text-brand-800 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500"
        >
          Create a learner account
        </button>
      </p>
    </>
  );
}
