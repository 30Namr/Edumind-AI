import React, { useState } from 'react';
import {
  LayoutDashboard,
  BookOpen,
  Bot,
  ClipboardCheck,
  Network,
  AlertCircle,
  SearchX,
  TrendingUp,
  CalendarClock,
  CalendarRange,
  GraduationCap,
  Sparkles,
  BarChart3,
  Award,
  Settings,
  ShieldCheck,
  Menu,
  X,
  LogOut,
  Moon,
  Sun,
} from 'lucide-react';
import { ROUTES } from '@/config/routes.config';
import { useAuth } from '@/hooks/useAuth';
import { useTheme } from '@/context/ThemeContext';
import { CognitivePacingBanner } from '@/components/workspace/CognitivePacingBanner';

export type NavRouteKey = keyof typeof ROUTES;

interface DashboardLayoutProps {
  activeRoute: string;
  onNavigate: (path: string) => void;
  children: React.ReactNode;
}

const NAV_ITEMS: { label: string; path: string; icon: React.ComponentType<{ className?: string }>; adminOnly?: boolean }[] = [
  { label: 'Dashboard', path: ROUTES.dashboard, icon: LayoutDashboard },
  { label: 'Learning Workspace', path: ROUTES.workspace, icon: BookOpen },
  { label: 'AI Personal Tutor', path: ROUTES.tutor, icon: Bot },
  { label: 'Adaptive Quiz', path: ROUTES.quiz, icon: ClipboardCheck },
  { label: 'Knowledge Map', path: ROUTES.knowledgeMap, icon: Network },
  { label: 'Learning Gaps', path: ROUTES.learningGaps, icon: AlertCircle },
  { label: 'Mistake Analysis', path: ROUTES.mistakeAnalysis, icon: SearchX },
  { label: 'Retention', path: ROUTES.retention, icon: TrendingUp },
  { label: 'Smart Revision', path: ROUTES.revision, icon: CalendarClock },
  { label: 'Study Planner', path: ROUTES.studyPlanner, icon: CalendarRange },
  { label: 'Exam Prep', path: ROUTES.examPrep, icon: GraduationCap },
  { label: 'Content Studio', path: ROUTES.contentStudio, icon: Sparkles },
  { label: 'Analytics', path: ROUTES.analytics, icon: BarChart3 },
  { label: 'Achievements', path: ROUTES.achievements, icon: Award },
  { label: 'Profile & Settings', path: ROUTES.profile, icon: Settings },
  { label: 'Admin Panel', path: ROUTES.admin, icon: ShieldCheck, adminOnly: true },
];

export function DashboardLayout({ activeRoute, onNavigate, children }: DashboardLayoutProps) {
  const { user, logout } = useAuth();
  const { darkMode, toggleDarkMode } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);

  const visibleNav = NAV_ITEMS.filter((item) => !item.adminOnly || user?.role === 'admin');

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
        <button
          type="button"
          onClick={() => {
            onNavigate(ROUTES.dashboard);
            setMobileOpen(false);
          }}
          className="flex items-center gap-2.5 text-left"
        >
          <div className="w-8 h-8 rounded-xl bg-teal-600 text-white flex items-center justify-center font-bold text-sm">
            E
          </div>
          <div>
            <span className="font-bold text-slate-900 dark:text-white tracking-tight text-sm block">
              EduMind AI
            </span>
            <span className="text-[11px] text-teal-600 dark:text-teal-400 font-medium">
              Adaptive Intelligence
            </span>
          </div>
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {visibleNav.map((item) => {
          const Icon = item.icon;
          const active = activeRoute === item.path;
          return (
            <button
              key={item.path}
              type="button"
              onClick={() => {
                onNavigate(item.path);
                setMobileOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                active
                  ? 'bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-teal-600 dark:text-teal-400' : ''}`} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-200/80 dark:border-slate-800">
        {user && (
          <div className="px-3 py-2 mb-2 rounded-xl bg-slate-50 dark:bg-slate-800/60">
            <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
              {user.fullName}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {user.educationLevel} • {user.streakDays}d streak
            </p>
          </div>
        )}
        <button
          type="button"
          onClick={() => logout()}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <aside className="hidden lg:block w-64 shrink-0 bg-white dark:bg-slate-900 border-r border-slate-200/80 dark:border-slate-800 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white dark:bg-slate-900 h-full shadow-elevated z-10">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 glass-panel px-4 sm:px-7 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 hidden sm:inline">
              Personalized Adaptive Learning Workspace
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate(ROUTES.tutor)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-medium transition-colors"
            >
              <Bot className="w-3.5 h-3.5" />
              <span>Ask AI Tutor</span>
            </button>
            <button
              type="button"
              onClick={toggleDarkMode}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Toggle theme"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-7 py-6 max-w-7xl w-full mx-auto">
          <CognitivePacingBanner onSimplify={() => onNavigate(ROUTES.tutor)} />
          {children}
        </main>
      </div>
    </div>
  );
}
