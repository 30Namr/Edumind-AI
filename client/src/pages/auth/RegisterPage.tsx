import React, { useRef, useState } from 'react';
import { ChevronDown, Mail, User, UserPlus } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useGoogleAuth } from '@/hooks/useGoogleAuth';
import { useToast } from '@/context/toast-context';
import { ROUTES } from '@/config/routes.config';
import {
  validateConfirmPassword,
  validateEmail,
  validateFullName,
  validatePassword,
} from '@/utils/validators';
import { FormAlert } from '@/components/auth/FormAlert';
import { GoogleButton } from '@/components/auth/GoogleButton';
import { PasswordField } from '@/components/auth/PasswordField';
import { PasswordStrength } from '@/components/auth/PasswordStrength';
import { SubmitButton } from '@/components/auth/SubmitButton';
import { TextField } from '@/components/auth/TextField';
import { ApiRequestError } from '@/services/apiClient';
import type { AuthPageProps } from './AuthShell';

const SUBJECT_CHOICES = [
  'JavaScript',
  'React',
  'Node.js',
  'Python',
  'Database Management System',
  'Computer Networks',
];

type FieldName = 'fullName' | 'email' | 'password' | 'confirm';

const inputBase =
  'auth-field w-full rounded-2xl border border-[#d5e1ee] bg-white px-4 text-base text-ink-900 outline-none placeholder:text-ink-400 sm:text-[15px]';

export function RegisterPage({ onNavigate }: AuthPageProps) {
  const { register } = useAuth();
  const toast = useToast();
  const google = useGoogleAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Optional learning profile (kept from the original sign-up form; defaults apply if left closed)
  const [showProfile, setShowProfile] = useState(false);
  const [educationLevel, setEducationLevel] = useState('Undergraduate');
  const [classOrSemester, setClassOrSemester] = useState('Semester 1');
  const [preferredSubjects, setPreferredSubjects] = useState<string[]>(['JavaScript', 'React']);
  const [learningGoals, setLearningGoals] = useState('');

  const refs = {
    fullName: useRef<HTMLInputElement>(null),
    email: useRef<HTMLInputElement>(null),
    password: useRef<HTMLInputElement>(null),
    confirm: useRef<HTMLInputElement>(null),
  };

  const validators: Record<FieldName, (value: string) => string | null> = {
    fullName: validateFullName,
    email: validateEmail,
    password: validatePassword,
    confirm: (value) => validateConfirmPassword(password, value),
  };

  const validateField = (field: FieldName, value: string) => {
    const message = validators[field](value);
    setErrors((prev) => ({ ...prev, [field]: message ?? undefined }));
    return message;
  };

  const toggleSubject = (subject: string) =>
    setPreferredSubjects((prev) =>
      prev.includes(subject) ? prev.filter((s) => s !== subject) : [...prev, subject]
    );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    google.clearError();

    const values: Record<FieldName, string> = { fullName, email, password, confirm };
    const order: FieldName[] = ['fullName', 'email', 'password', 'confirm'];
    const nextErrors: Partial<Record<FieldName, string>> = {};
    for (const field of order) {
      const message = validators[field](values[field]);
      if (message) nextErrors[field] = message;
    }
    setErrors(nextErrors);
    const firstInvalid = order.find((f) => nextErrors[f]);
    if (firstInvalid) {
      refs[firstInvalid].current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const user = await register({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        educationLevel,
        classOrSemester: classOrSemester.trim() || 'Semester 1',
        preferredSubjects: preferredSubjects.length ? preferredSubjects : ['JavaScript'],
        learningGoals: learningGoals.trim(),
      });
      toast.success(`Welcome to EduMind AI, ${user.fullName.split(' ')[0]}!`, 'Your account is ready.');
      // App sends new learners straight to onboarding.
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 409) {
        setErrors((prev) => ({ ...prev, email: 'An account with this email already exists.' }));
        refs.email.current?.focus();
      } else {
        setFormError(err instanceof Error ? err.message : 'Registration failed. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const busy = submitting || google.busy;

  return (
    <>
      {(formError || google.error) && <FormAlert>{formError || google.error}</FormAlert>}

      <form onSubmit={handleSubmit} noValidate className="space-y-4 sm:space-y-5 short:space-y-3.5">
        <TextField
          ref={refs.fullName}
          label="Full Name"
          icon={User}
          name="name"
          autoComplete="name"
          placeholder="Your full name"
          value={fullName}
          error={errors.fullName}
          onChange={(e) => {
            setFullName(e.target.value);
            if (errors.fullName) validateField('fullName', e.target.value);
          }}
          onBlur={() => fullName && validateField('fullName', fullName)}
        />

        <div>
          <TextField
            ref={refs.email}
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
          {errors.email?.includes('already exists') && (
            <button
              type="button"
              onClick={() => onNavigate(ROUTES.login)}
              className="touch-target mt-1 text-[13px] font-semibold text-brand-600 hover:underline"
            >
              Sign in to that account instead
            </button>
          )}
        </div>

        <PasswordField
          ref={refs.password}
          label="Password"
          name="new-password"
          autoComplete="new-password"
          placeholder="Create a password"
          value={password}
          error={errors.password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (errors.password) validateField('password', e.target.value);
            if (confirm && errors.confirm) {
              setErrors((prev) => ({
                ...prev,
                confirm: validateConfirmPassword(e.target.value, confirm) ?? undefined,
              }));
            }
          }}
        />
        <PasswordStrength password={password} />

        <PasswordField
          ref={refs.confirm}
          label="Confirm Password"
          name="confirm-password"
          autoComplete="new-password"
          placeholder="Re-enter your password"
          value={confirm}
          error={errors.confirm}
          onChange={(e) => {
            setConfirm(e.target.value);
            if (errors.confirm) validateField('confirm', e.target.value);
          }}
          onBlur={() => confirm && validateField('confirm', confirm)}
        />

        {/* Optional learning profile */}
        <div className="rounded-2xl border border-[#d5e1ee] bg-white/60">
          <button
            type="button"
            onClick={() => setShowProfile((v) => !v)}
            aria-expanded={showProfile}
            className="flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left text-[14px] font-semibold text-ink-800 transition-colors hover:bg-mist-50"
          >
            <span>
              Personalize your learning profile <span className="font-normal text-ink-500">(optional)</span>
            </span>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-ink-500 transition-transform duration-200 ${showProfile ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>

          {showProfile && (
            <div className="animate-fade-up space-y-4 border-t border-[#e3ecf5] px-4 pb-4 pt-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block text-[13px] font-semibold text-ink-800">
                  Education level
                  <select
                    value={educationLevel}
                    onChange={(e) => setEducationLevel(e.target.value)}
                    className={`${inputBase} mt-1.5 h-11`}
                  >
                    <option>High School</option>
                    <option>Undergraduate</option>
                    <option>Postgraduate</option>
                    <option>Self-Paced / Bootcamp</option>
                  </select>
                </label>
                <label className="block text-[13px] font-semibold text-ink-800">
                  Class / semester
                  <input
                    type="text"
                    value={classOrSemester}
                    onChange={(e) => setClassOrSemester(e.target.value)}
                    maxLength={40}
                    className={`${inputBase} mt-1.5 h-11`}
                  />
                </label>
              </div>

              <fieldset>
                <legend className="text-[13px] font-semibold text-ink-800">Preferred subjects</legend>
                <div className="mt-2 flex flex-wrap gap-2">
                  {SUBJECT_CHOICES.map((subject) => {
                    const active = preferredSubjects.includes(subject);
                    return (
                      <button
                        key={subject}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleSubject(subject)}
                        className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                          active
                            ? 'border-brand-600 bg-brand-600 text-white'
                            : 'border-[#d5e1ee] bg-white text-ink-600 hover:border-brand-300'
                        }`}
                      >
                        {subject}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <label className="block text-[13px] font-semibold text-ink-800">
                Learning goals
                <textarea
                  rows={2}
                  value={learningGoals}
                  onChange={(e) => setLearningGoals(e.target.value)}
                  maxLength={500}
                  placeholder="e.g., Master full-stack JavaScript and prepare for semester exams."
                  className={`${inputBase} mt-1.5 resize-none py-2.5`}
                />
              </label>
            </div>
          )}
        </div>

        <SubmitButton
          loading={submitting}
          loadingLabel="Creating account…"
          disabled={google.busy}
          icon={<UserPlus className="h-5 w-5" aria-hidden="true" />}
        >
          Create Account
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
        Already have an account?{' '}
        <button
          type="button"
          onClick={() => onNavigate(ROUTES.login)}
          className="touch-target font-bold text-brand-600 transition-colors hover:text-brand-800 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500"
        >
          Sign in
        </button>
      </p>
    </>
  );
}
