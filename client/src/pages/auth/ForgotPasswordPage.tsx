import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Mail, MailCheck, Send } from 'lucide-react';
import { authService } from '@/services/auth.service';
import { useToast } from '@/context/toast-context';
import { ROUTES } from '@/config/routes.config';
import { validateEmail } from '@/utils/validators';
import { FormAlert } from '@/components/auth/FormAlert';
import { SubmitButton } from '@/components/auth/SubmitButton';
import { TextField } from '@/components/auth/TextField';
import type { AuthPageProps } from './AuthShell';

const RESEND_COOLDOWN_SECONDS = 30;

export function ForgotPasswordPage({ onNavigate }: AuthPageProps) {
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [sentMessage, setSentMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const emailRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const send = async () => {
    const error = validateEmail(email);
    setFieldError(error);
    if (error) {
      emailRef.current?.focus();
      return;
    }
    setFormError(null);
    setLoading(true);
    try {
      const res = await authService.forgotPassword(email.trim());
      setSentMessage(res.message);
      setCooldown(RESEND_COOLDOWN_SECONDS);
      toast.success('Check your inbox', 'If that email is registered, a reset link is on its way.');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'We could not send the reset link. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void send();
  };

  const backToSignIn = (
    <button
      type="button"
      onClick={() => onNavigate(ROUTES.login)}
      className="touch-target mx-auto mt-6 flex items-center gap-2 text-[15px] font-bold text-brand-600 transition-colors hover:text-brand-800 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      Back to sign in
    </button>
  );

  if (sentMessage) {
    return (
      <div className="animate-fade-up text-center">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-mint-100 text-brand-600 ring-8 ring-mint-50">
          <MailCheck className="h-8 w-8" aria-hidden="true" />
        </span>
        <h3 className="mt-5 text-xl font-extrabold text-ink-900">Check your email</h3>
        <p className="mt-2 text-[15px] leading-relaxed text-ink-600" role="status">
          {sentMessage}
        </p>
        <p className="mt-3 break-all text-sm font-semibold text-ink-800">{email.trim()}</p>

        <button
          type="button"
          onClick={() => void send()}
          disabled={cooldown > 0 || loading}
          className="mt-6 h-12 w-full rounded-2xl border border-[#d5e1ee] bg-white text-[15px] font-semibold text-ink-800 shadow-field transition-all hover:-translate-y-0.5 hover:border-brand-300 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
        >
          {loading ? 'Sending…' : cooldown > 0 ? `Send another link in ${cooldown}s` : 'Send another link'}
        </button>
        <button
          type="button"
          onClick={() => {
            setSentMessage(null);
            setCooldown(0);
          }}
          className="touch-target mt-3 text-sm font-semibold text-ink-500 hover:text-ink-800 hover:underline"
        >
          Use a different email
        </button>
        {backToSignIn}
      </div>
    );
  }

  return (
    <>
      <p className="mb-5 text-[15px] leading-relaxed text-ink-600">
        Enter the email you registered with and we&apos;ll send you a secure link to choose a new password.
      </p>
      {formError && <FormAlert>{formError}</FormAlert>}

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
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
          error={fieldError}
          onChange={(e) => {
            setEmail(e.target.value);
            if (fieldError) setFieldError(validateEmail(e.target.value));
          }}
          onBlur={() => email && setFieldError(validateEmail(email))}
        />
        <SubmitButton
          loading={loading}
          loadingLabel="Sending link…"
          icon={<Send className="h-5 w-5" aria-hidden="true" />}
        >
          Send Reset Link
        </SubmitButton>
      </form>
      {backToSignIn}
    </>
  );
}
