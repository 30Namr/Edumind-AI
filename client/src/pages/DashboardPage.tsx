import { useEffect, useState } from 'react';
import {
  Award,
  BookCheck,
  Clock,
  Flame,
  Gauge,
  Play,
  Sparkles,
  CalendarClock,
  BookOpen,
  ClipboardCheck,
  GraduationCap,
  History,
  Lightbulb,
  Target,
} from 'lucide-react';
import type { DashboardAnalytics } from '@/types';
import { analyticsService } from '@/services/analytics.service';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { WeeklyActivityChart } from '@/charts/WeeklyActivityChart';
import { formatMinutesToReadable, formatShortDate } from '@/utils/formatters';
import { ROUTES } from '@/config/routes.config';

export function DashboardPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  const [data, setData] = useState<DashboardAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    analyticsService
      .getDashboard()
      .then((res) => {
        if (mounted) setData(res);
      })
      .catch((err) => {
        if (mounted) setError(err instanceof Error ? err.message : 'Failed to load dashboard.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  if (loading) return <LoadingSpinner label="Calculating adaptive telemetry..." />;

  if (error || !data) {
    return (
      <EmptyState
        icon={Sparkles}
        title="Dashboard Data Unavailable"
        description={
          error ||
          'Start a lesson or complete an adaptive quiz so EduMind AI can compute your progress.'
        }
        actionLabel="Open Learning Workspace"
        onAction={() => onNavigate(ROUTES.workspace)}
      />
    );
  }

  const goalPct = Math.min(
    100,
    Math.round((data.kpis.studyTimeMinutes / Math.max(1, data.kpis.dailyGoalMinutes)) * 100)
  );

  return (
    <div>
      <PageHeader
        title={data.welcomeMessage || 'Welcome Back'}
        subtitle="Real-time mastery, retention estimates, and your next adaptive learning step."
        actions={
          <button
            type="button"
            onClick={() => onNavigate(ROUTES.quiz)}
            className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium transition-colors"
          >
            Take Adaptive Quiz
          </button>
        }
      />

      {/* Next Best Learning Step */}
      <div className="saas-card p-5 mb-6 border-l-4 border-l-teal-600 bg-gradient-to-r from-teal-50/50 to-white dark:from-teal-950/20 dark:to-slate-900">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-300">
              <Sparkles className="w-3.5 h-3.5" />
              Your Next Best Learning Step
            </span>
            <p className="mt-1.5 text-sm sm:text-base font-medium text-slate-900 dark:text-white">
              {data.nextStepRecommendation.message}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {data.nextStepRecommendation.subjectTitle} •{' '}
              {data.nextStepRecommendation.difficulty} • Suggested:{' '}
              {data.nextStepRecommendation.recommendedMinutes} mins
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate(ROUTES.workspace)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold shrink-0"
          >
            <Play className="w-4 h-4" />
            <span>Start Topic</span>
          </button>
        </div>
      </div>

      {/* 6 Required Dashboard Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 mb-6">
        <StatCard
          title="Knowledge Mastery"
          value={`${data.kpis.knowledgeMastery}%`}
          subtitle="Aggregate across active topics"
          icon={Gauge}
          accent="teal"
        />
        <StatCard
          title="Learning Streak"
          value={`${data.kpis.learningStreak} ${data.kpis.learningStreak === 1 ? 'day' : 'days'}`}
          subtitle="Consistent study momentum"
          icon={Flame}
          accent="amber"
        />
        <StatCard
          title="Study Time"
          value={formatMinutesToReadable(data.kpis.studyTimeMinutes)}
          subtitle={`${goalPct}% of ${formatMinutesToReadable(data.kpis.dailyGoalMinutes)} daily goal`}
          icon={Clock}
          accent="navy"
        />
        <StatCard
          title="Topics Completed"
          value={`${data.kpis.topicsCompleted} / ${data.kpis.totalTopics}`}
          subtitle="Mastered & completed modules"
          icon={BookCheck}
          accent="emerald"
        />
        <StatCard
          title="Retention Rate"
          value={`${data.kpis.retentionRate}%`}
          subtitle="Estimated recall (non-clinical estimate)"
          icon={Award}
          accent="teal"
        />
        <div className="saas-card p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Daily Study Goal
            </span>
            <span className="text-xs font-semibold text-teal-600">{goalPct}%</span>
          </div>
          <div className="my-3 w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-teal-600 rounded-full transition-all duration-300"
              style={{ width: `${goalPct}%` }}
            />
          </div>
          {data.continueLearning ? (
            <button
              type="button"
              onClick={() => onNavigate(ROUTES.workspace)}
              className="text-left text-xs font-medium text-teal-700 dark:text-teal-300 hover:underline truncate"
            >
              Continue: {data.continueLearning.topicTitle} — {data.continueLearning.lessonTitle}
            </button>
          ) : (
            <span className="text-xs text-slate-500">Pick a lesson in Workspace to begin</span>
          )}
        </div>
      </div>

      {/* Learning statistics from enrollments, lessons and quiz results */}
      {data.kpis.enrolledCourses !== undefined && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
          <StatCard
            title="Enrolled Courses"
            value={data.kpis.enrolledCourses}
            subtitle={`${data.kpis.lessonsCompleted ?? 0} lessons completed`}
            icon={GraduationCap}
            accent="teal"
          />
          <StatCard
            title="Completed Courses"
            value={data.kpis.completedCourses ?? 0}
            subtitle="Every lesson finished"
            icon={BookOpen}
            accent="emerald"
          />
          <StatCard
            title="Average Quiz Score"
            value={`${data.kpis.averageQuizScore ?? 0}%`}
            subtitle={`${data.kpis.quizzesTaken ?? 0} quiz${data.kpis.quizzesTaken === 1 ? '' : 'zes'} taken`}
            icon={Target}
            accent="amber"
          />
          <StatCard
            title="Lessons Completed"
            value={data.kpis.lessonsCompleted ?? 0}
            subtitle="Across all your courses"
            icon={ClipboardCheck}
            accent="navy"
          />
        </div>
      )}

      {/* Weekly Learning Activity + Weak Topics & Revisions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 saas-card p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Weekly Learning Activity
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Recorded study minutes from database logs
              </p>
            </div>
          </div>
          <WeeklyActivityChart data={data.weeklyActivity} />
        </div>

        <div className="space-y-5">
          <div className="saas-card p-5">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">
              Weak Topics Needing Attention
            </h2>
            {data.weakTopics.length === 0 ? (
              <p className="text-xs text-slate-500">No weak topics detected yet.</p>
            ) : (
              <ul className="space-y-2.5">
                {data.weakTopics.slice(0, 4).map((wt) => (
                  <li
                    key={wt.topicId}
                    className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60"
                  >
                    <div className="min-w-0 pr-2">
                      <p className="font-medium text-slate-800 dark:text-slate-200 truncate">
                        {wt.title}
                      </p>
                      <p className="text-slate-400 truncate">{wt.subject}</p>
                    </div>
                    <span className="font-semibold text-amber-600 shrink-0">{wt.mastery}%</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="saas-card p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                <CalendarClock className="w-4 h-4 text-teal-600" />
                Upcoming Revisions
              </h2>
              <button
                type="button"
                onClick={() => onNavigate(ROUTES.revision)}
                className="text-xs text-teal-600 hover:underline"
              >
                View all
              </button>
            </div>
            {data.upcomingRevisions.length === 0 ? (
              <p className="text-xs text-slate-500">No scheduled revisions due right now.</p>
            ) : (
              <ul className="space-y-2">
                {data.upcomingRevisions.slice(0, 3).map((rev) => (
                  <li
                    key={rev.id}
                    className="flex items-center justify-between text-xs py-1.5 border-b last:border-none border-slate-100 dark:border-slate-800"
                  >
                    <span className="font-medium truncate pr-2">{rev.topicTitle}</span>
                    <span className="text-slate-500 shrink-0">{formatShortDate(rev.scheduledFor)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
      {/* My courses, recommended lessons and recent activity (all from the database) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-6">
        <div className="saas-card p-5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-3 flex items-center gap-1.5">
            <GraduationCap className="w-4 h-4 text-teal-600" />
            My Courses
          </h2>
          {!data.courses || data.courses.length === 0 ? (
            <p className="text-xs text-slate-500">
              You are not enrolled in a course yet. Open the Learning Workspace to enroll.
            </p>
          ) : (
            <ul className="space-y-3.5">
              {data.courses.map((c) => (
                <li key={c.courseId}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-medium text-slate-800 dark:text-slate-200 truncate pr-2">{c.title}</span>
                    <span className="text-slate-500 shrink-0">
                      {c.completedLessons}/{c.totalLessons} • {c.progressPercentage}%
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-teal-600 rounded-full transition-all duration-300"
                      style={{ width: `${c.progressPercentage}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="saas-card p-5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-3 flex items-center gap-1.5">
            <Lightbulb className="w-4 h-4 text-amber-500" />
            Recommended Lessons
          </h2>
          {!data.recommendedLessons || data.recommendedLessons.length === 0 ? (
            <p className="text-xs text-slate-500">New recommendations appear as you learn.</p>
          ) : (
            <ul className="space-y-2">
              {data.recommendedLessons.map((l) => (
                <li key={l.lessonId}>
                  <button
                    type="button"
                    onClick={() => {
                      sessionStorage.setItem(
                        'edumind:openLesson',
                        JSON.stringify({ courseId: l.courseId, lessonId: l.lessonId })
                      );
                      onNavigate(ROUTES.workspace);
                    }}
                    className="w-full text-left text-xs p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 hover:bg-teal-50 dark:hover:bg-teal-950/40 transition-colors"
                  >
                    <span className="block font-medium text-slate-800 dark:text-slate-200 truncate">{l.title}</span>
                    <span className="block text-slate-400 truncate">
                      {l.courseTitle} • {l.masteryScore}% mastery
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="saas-card p-5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-3 flex items-center gap-1.5">
            <History className="w-4 h-4 text-teal-600" />
            Recent Activity
          </h2>
          {!data.recentActivity || data.recentActivity.length === 0 ? (
            <p className="text-xs text-slate-500">Your lessons, quizzes and AI questions will appear here.</p>
          ) : (
            <ul className="space-y-2">
              {data.recentActivity.map((a, i) => (
                <li
                  key={`${a.at}-${i}`}
                  className="flex items-start justify-between gap-2 text-xs py-1.5 border-b last:border-none border-slate-100 dark:border-slate-800"
                >
                  <span className="text-slate-700 dark:text-slate-300 line-clamp-2">{a.title}</span>
                  <span className="text-slate-400 shrink-0">{formatShortDate(a.at)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
