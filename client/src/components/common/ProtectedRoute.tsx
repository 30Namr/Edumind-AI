import React from 'react';
import { useAuth } from '@/hooks/useAuth';
import { LoadingSpinner } from './LoadingSpinner';
import { OnboardingPage } from '@/pages/OnboardingPage';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requireAdmin?: boolean;
  allowUnonboarded?: boolean;
}

function FullPageSpinner({ label }: { label: string }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
      <LoadingSpinner label={label} />
    </div>
  );
}

/**
 * Gate for signed-in-only pages. Signed-out visitors are redirected to /login by App (which keeps
 * the page they asked for); this component only shows a placeholder while that happens.
 */
export function ProtectedRoute({
  children,
  requireAdmin = false,
  allowUnonboarded = false,
}: ProtectedRouteProps) {
  const { user, loading } = useAuth();

  if (loading) {
    return <FullPageSpinner label="Verifying learner session..." />;
  }

  if (!user) {
    return <FullPageSpinner label="Redirecting to sign in..." />;
  }

  if (!allowUnonboarded && !user.onboardingCompleted && user.role !== 'admin') {
    return <OnboardingPage />;
  }

  if (requireAdmin && user.role !== 'admin') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6">
        <div className="saas-card p-8 max-w-md text-center">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Admin Access Required</h2>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Your account does not have administrator privileges for this section.
          </p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
