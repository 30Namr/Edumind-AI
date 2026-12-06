import { useCallback, useEffect, useState } from 'react';
import { ROUTES } from '@/config/routes.config';
import { useAuth } from '@/hooks/useAuth';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { ProtectedRoute } from '@/components/common/ProtectedRoute';
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { AuthShell } from '@/pages/auth/AuthShell';
import { AUTH_PATHS, GUEST_ONLY_PATHS, buildLoginUrl, getPostLoginPath, getRedirectParam } from '@/utils/authRedirect';
import { OnboardingPage } from '@/pages/OnboardingPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { WorkspacePage } from '@/pages/WorkspacePage';
import { AITutorPage } from '@/pages/AITutorPage';
import { QuizPage } from '@/pages/QuizPage';
import { KnowledgeMapPage } from '@/pages/KnowledgeMapPage';
import { LearningGapsPage } from '@/pages/LearningGapsPage';
import { MistakeAnalysisPage } from '@/pages/MistakeAnalysisPage';
import { RetentionPage } from '@/pages/RetentionPage';
import { SmartRevisionPage } from '@/pages/SmartRevisionPage';
import { StudyPlannerPage } from '@/pages/StudyPlannerPage';
import { ExamPrepPage } from '@/pages/ExamPrepPage';
import { ContentStudioPage } from '@/pages/ContentStudioPage';
import { AnalyticsPage } from '@/pages/AnalyticsPage';
import { AchievementsPage } from '@/pages/AchievementsPage';
import { ProfileSettingsPage } from '@/pages/ProfileSettingsPage';
import { AdminDashboardPage } from '@/pages/admin/AdminDashboardPage';

export default function App() {
  const { user, loading, sessionEndedBy } = useAuth();
  const [currentPath, setCurrentPath] = useState<string>(() => {
    const p = window.location.pathname;
    return p && p !== '/' ? p : ROUTES.dashboard;
  });

  useEffect(() => {
    const onPopState = () => {
      const p = window.location.pathname;
      setCurrentPath(p && p !== '/' ? p : ROUTES.dashboard);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Accepts "/path" or "/path?query"; `replace` swaps the history entry instead of adding one.
  const navigate = useCallback((to: string, options?: { replace?: boolean }) => {
    const url = new URL(to, window.location.origin);
    const target = url.pathname + url.search;
    if (target === window.location.pathname + window.location.search) return;
    window.history[options?.replace ? 'replaceState' : 'pushState']({}, '', target);
    setCurrentPath(url.pathname && url.pathname !== '/' ? url.pathname : ROUTES.dashboard);
  }, []);

  // Route guard: signed-out visitors go to sign-in (remembering where they were headed), and
  // signed-in users who open sign-in / register are sent on to their dashboard.
  useEffect(() => {
    if (loading) return;
    if (!user && !AUTH_PATHS.includes(currentPath)) {
      // After an explicit sign-out start fresh; after expiry or a deep link, resume where they were.
      navigate(sessionEndedBy === 'logout' ? ROUTES.login : buildLoginUrl(currentPath), { replace: true });
    } else if (user && GUEST_ONLY_PATHS.includes(currentPath)) {
      navigate(getPostLoginPath(user, getRedirectParam()), { replace: true });
    }
  }, [user, loading, currentPath, sessionEndedBy, navigate]);

  if (AUTH_PATHS.includes(currentPath)) {
    const redirecting = loading || (user && GUEST_ONLY_PATHS.includes(currentPath));
    if (redirecting) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
          <LoadingSpinner label="Loading your learning space..." />
        </div>
      );
    }
    return <AuthShell path={currentPath} onNavigate={navigate} />;
  }
  if (currentPath === ROUTES.onboarding) {
    return (
      <ProtectedRoute allowUnonboarded>
        <OnboardingPage />
      </ProtectedRoute>
    );
  }

  const renderPage = () => {
    switch (currentPath) {
      case ROUTES.dashboard:
        return <DashboardPage onNavigate={navigate} />;
      case ROUTES.workspace:
        return <WorkspacePage />;
      case ROUTES.tutor:
        return <AITutorPage />;
      case ROUTES.quiz:
        return <QuizPage />;
      case ROUTES.knowledgeMap:
        return <KnowledgeMapPage />;
      case ROUTES.learningGaps:
        return <LearningGapsPage />;
      case ROUTES.mistakeAnalysis:
        return <MistakeAnalysisPage />;
      case ROUTES.retention:
        return <RetentionPage />;
      case ROUTES.revision:
        return <SmartRevisionPage />;
      case ROUTES.studyPlanner:
        return <StudyPlannerPage />;
      case ROUTES.examPrep:
        return <ExamPrepPage />;
      case ROUTES.contentStudio:
        return <ContentStudioPage />;
      case ROUTES.analytics:
        return <AnalyticsPage />;
      case ROUTES.achievements:
        return <AchievementsPage />;
      case ROUTES.profile:
        return <ProfileSettingsPage />;
      case ROUTES.admin:
        return (
          <ProtectedRoute requireAdmin>
            <AdminDashboardPage />
          </ProtectedRoute>
        );
      default:
        return <DashboardPage onNavigate={navigate} />;
    }
  };

  return (
    <ErrorBoundary>
      <ProtectedRoute>
        <DashboardLayout activeRoute={currentPath} onNavigate={navigate}>
          {renderPage()}
        </DashboardLayout>
      </ProtectedRoute>
    </ErrorBoundary>
  );
}
