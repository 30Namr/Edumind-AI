import { AlertCircle, CheckCircle2 } from 'lucide-react';

interface FormAlertProps {
  variant?: 'error' | 'success';
  children: React.ReactNode;
}

/** Persistent, screen-reader-announced message shown at the top of a form. */
export function FormAlert({ variant = 'error', children }: FormAlertProps) {
  const isError = variant === 'error';
  const Icon = isError ? AlertCircle : CheckCircle2;
  return (
    <div
      role={isError ? 'alert' : 'status'}
      className={`mb-5 flex animate-fade-up items-start gap-2.5 rounded-2xl border px-4 py-3 text-sm font-medium ${
        isError
          ? 'border-rose-200 bg-rose-50 text-rose-700'
          : 'border-emerald-200 bg-emerald-50 text-emerald-800'
      }`}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <p className="leading-snug">{children}</p>
    </div>
  );
}
