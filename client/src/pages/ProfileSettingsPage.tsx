import React, { useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useTheme } from '@/context/ThemeContext';
import { authService } from '@/services/auth.service';
import type { ExplanationMode } from '@/types';
import { PageHeader } from '@/components/common/PageHeader';

export function ProfileSettingsPage() {
  const { user, updateUserLocal } = useAuth();
  const { darkMode, setDarkMode } = useTheme();
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [learningGoals, setLearningGoals] = useState(user?.learningGoals || '');
  const [preferredLanguage, setPreferredLanguage] = useState(
    user?.preferences?.preferredLanguage || 'English'
  );
  const [explanationStyle, setExplanationStyle] = useState<ExplanationMode>(
    user?.preferences?.explanationStyle || 'simple_english'
  );
  const [dailyGoal, setDailyGoal] = useState(user?.preferences?.dailyStudyGoalMinutes || 45);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedMsg(null);
    const updated = await authService.updateProfile({
      fullName,
      learningGoals,
      preferences: {
        preferredLanguage,
        explanationStyle,
        dailyStudyGoalMinutes: Number(dailyGoal),
        notificationsEnabled: true,
        darkMode,
      },
    });
    updateUserLocal(updated);
    setSavedMsg('Profile and adaptive learning preferences saved.');
  };

  return (
    <div>
      <PageHeader
        title="Profile & Learning Preferences"
        subtitle="Changes immediately shape AI explanations, daily goals, and study recommendations."
      />

      <form onSubmit={handleSave} className="saas-card p-6 max-w-2xl space-y-4">
        {savedMsg && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
            {savedMsg}
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1">Full Name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Daily Study Goal (mins)</label>
            <input
              type="number"
              min={10}
              max={480}
              value={dailyGoal}
              onChange={(e) => setDailyGoal(Number(e.target.value))}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1">Preferred Language</label>
            <input
              type="text"
              value={preferredLanguage}
              onChange={(e) => setPreferredLanguage(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Default Explanation Style</label>
            <select
              value={explanationStyle}
              onChange={(e) => setExplanationStyle(e.target.value as ExplanationMode)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            >
              <option value="simple_english">Simple English</option>
              <option value="beginner">Like a Beginner</option>
              <option value="real_world">Real-World Example</option>
              <option value="step_by_step">Step-by-Step</option>
              <option value="hindi">Hindi</option>
              <option value="hinglish">Hinglish</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium mb-1">Learning Goals</label>
          <textarea
            rows={2}
            value={learningGoals}
            onChange={(e) => setLearningGoals(e.target.value)}
            className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
          />
        </div>

        <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
          <input
            type="checkbox"
            checked={darkMode}
            onChange={(e) => setDarkMode(e.target.checked)}
          />
          <span>Enable Dark Mode</span>
        </label>

        <button
          type="submit"
          className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold"
        >
          Save Preferences
        </button>
      </form>
    </div>
  );
}
