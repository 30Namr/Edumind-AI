import React from 'react';
import { Loader2 } from 'lucide-react';

interface SubmitButtonProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'type'> {
  loading?: boolean;
  loadingLabel?: string;
  icon?: React.ReactNode;
}

export function SubmitButton({
  loading = false,
  loadingLabel = 'Please wait…',
  icon,
  children,
  disabled,
  className = '',
  ...rest
}: SubmitButtonProps) {
  return (
    <button
      type="submit"
      disabled={disabled || loading}
      aria-busy={loading}
      className={`auth-gradient-btn group flex h-[54px] w-full items-center justify-center gap-2.5 rounded-2xl text-[17px] font-bold text-white shadow-teal transition-all duration-200 hover:-translate-y-0.5 hover:shadow-teal-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-80 disabled:hover:translate-y-0 sm:h-[58px] short:h-12 short:text-base ${className}`}
      {...rest}
    >
      {loading ? (
        <>
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
          <span>{loadingLabel}</span>
        </>
      ) : (
        <>
          {icon && <span className="transition-transform duration-200 group-hover:translate-x-0.5">{icon}</span>}
          <span>{children}</span>
        </>
      )}
    </button>
  );
}
