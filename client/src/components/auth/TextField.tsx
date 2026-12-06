import React, { forwardRef, useId } from 'react';
import { AlertCircle, type LucideIcon } from 'lucide-react';

export interface TextFieldProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'id'> {
  label: string;
  icon?: LucideIcon;
  error?: string | null;
  /** Content placed after the input inside the field border (e.g. a show/hide button). */
  trailing?: React.ReactNode;
  /** Content aligned to the right of the label (e.g. "Forgot password?"). */
  labelAside?: React.ReactNode;
  /** Short helper text shown under the field when there is no error. */
  hint?: string;
}

export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  { label, icon: Icon, error, trailing, labelAside, hint, className = '', ...inputProps },
  ref
) {
  const id = useId();
  const messageId = `${id}-message`;
  const hasMessage = Boolean(error || hint);

  return (
    <div className={className}>
      <div className="mb-2 flex items-center justify-between gap-3 short:mb-1.5">
        <label htmlFor={id} className="text-[15px] font-bold text-ink-900">
          {label}
        </label>
        {labelAside}
      </div>

      <div
        className="auth-field flex h-[52px] items-center gap-3 rounded-2xl border border-[#d5e1ee] bg-white px-4 shadow-field sm:h-14 short:h-12"
        data-invalid={Boolean(error)}
      >
        {Icon && <Icon className="h-5 w-5 shrink-0 text-ink-400" aria-hidden="true" />}
        <input
          ref={ref}
          id={id}
          aria-invalid={Boolean(error)}
          aria-describedby={hasMessage ? messageId : undefined}
          className="h-full min-w-0 flex-1 bg-transparent text-base text-ink-900 outline-none placeholder:text-ink-400 sm:text-[15px]"
          {...inputProps}
        />
        {trailing}
      </div>

      {error ? (
        <p
          id={messageId}
          role="alert"
          className="mt-1.5 flex animate-fade-up items-center gap-1.5 text-[13px] font-medium text-rose-600"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {error}
        </p>
      ) : hint ? (
        <p id={messageId} className="mt-1.5 text-[13px] text-ink-500">
          {hint}
        </p>
      ) : null}
    </div>
  );
});
