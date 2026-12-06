import React, { useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useTheme } from '@/context/ThemeContext';
import { authService } from '@/services/auth.service';
import { validateConfirmPassword, validatePassword } from '@/utils/validators';
import type { ExplanationMode } from '@/types';
import { PageHeader } from '@/components/common/PageHeader';

const inputClass =
  'w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm';

type Notice = { kind: 'success' | 'error'; text: string } | null;

function NoticeBanner({ notice }: { notice: Notice }) {
  if (!notice) return null;
  const ok = notice.kind === 'success';
  return (
    <div
      role={ok ? 'status' : 'alert'}
      className={`p-3 rounded-xl border text-xs ${
        ok ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-700'
      }`}
    >
      {notice.text}
    </div>
  );
}

export function ProfileSettingsPage() {
  const { user, updateUserLocal, applySession } = useAuth();
  const { darkMode, setDarkMode } = useTheme();

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [educationLevel, setEducationLevel] = useState(user?.educationLevel || 'Undergraduate');
  const [learningGoals, setLearningGoals] = useState(user?.learningGoals || '');
  const [profileImage, setProfileImage] = useState(user?.profileImage || '');
  const [preferredLanguage, setPreferredLanguage] = useState(user?.preferences?.preferredLanguage || 'English');
  const [explanationStyle, setExplanationStyle] = useState<ExplanationMode>(user?.preferences?.explanationStyle || 'simple_english');
  const [dailyGoal, setDailyGoal] = useState(user?.preferences?.dailyStudyGoalMinutes || 45);
  const [notificationsEnabled, setNotificationsEnabled] = useState(user?.preferences?.notificationsEnabled ?? true);
  const [saving, setSaving] = useState(false);
  const [profileNotice, setProfileNotice] = useState<Notice>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changing, setChanging] = useState(false);
  const [passwordNotice, setPasswordNotice] = useState<Notice>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileNotice(null);
    setSaving(true);
    try {
      const updated = await authService.updateProfile({
        fullName,
        educationLevel,
        learningGoals,
        profileImage: profileImage.trim() ? profileImage.trim() : null,
        preferences: {
          preferredLanguage,
          explanationStyle,
          dailyStudyGoalMinutes: Number(dailyGoal),
          notificationsEnabled,
          darkMode,
        },
      });
      updateUserLocal(updated);
      setProfileNotice({ kind: 'success', text: 'Profile and adaptive learning preferences saved.' });
    } catch (err) {
      setProfileNotice({ kind: 'error', text: err instanceof Error ? err.message : 'Could not save your profile.' });
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordNotice(null);
    const problem =
      (!currentPassword && 'Enter your current password.') ||
      validatePassword(newPassword) ||
      validateConfirmPassword(newPassword, confirmPassword);
    if (problem) return setPasswordNotice({ kind: 'error', text: problem });

    setChanging(true);
    try {
      // Other devices are signed out; the response carries a fresh token so this one stays signed in.
      applySession(await authService.changePassword({ currentPassword, newPassword }));
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordNotice({ kind: 'success', text: 'Password updated. Your other devices have been signed out.' });
    } catch (err) {
      setPasswordNotice({ kind: 'error', text: err instanceof Error ? err.message : 'Could not change your password.' });
    } finally {
      setChanging(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Profile & Learning Preferences"
        subtitle="Changes immediately shape AI explanations, daily goals, and study recommendations."
      />

      <form onSubmit={handleSave} className="saas-card p-6 max-w-2xl space-y-4">
        <NoticeBanner notice={profileNotice} />

        <div className="flex items-center gap-4">
          {profileImage.trim() ? (
            <img
              src={profileImage}
              alt=""
              className="w-14 h-14 rounded-full object-cover border border-slate-200 dark:border-slate-700"
              onError={(e) => (e.currentTarget.style.display = 'none')}
            />
          ) : (
            <div className="w-14 h-14 rounded-full bg-teal-600 text-white flex items-center justify-center text-lg font-bold">
              {(fullName.trim()[0] || '?').toUpperCase()}
            </div>
          )}
          <div className="flex-1 min-w-0">
            <label className="block text-xs font-medium mb-1" htmlFor="profile-image">
              Profile picture (image link, https only)
            </label>
            <input
              id="profile-image"
              type="url"
              value={profileImage}
              onChange={(e) => setProfileImage(e.target.value)}
              placeholder="https://example.com/me.png"
              className={inputClass}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1">Full Name</label>
            <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Email</label>
            <input type="email" value={user?.email || ''} disabled className={`${inputClass} opacity-60`} />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1">Education Level</label>
            <select value={educationLevel} onChange={(e) => setEducationLevel(e.target.value)} className={inputClass}>
              <option>High School</option>
              <option>Undergraduate</option>
              <option>Postgraduate</option>
              <option>Self-Paced / Bootcamp</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Daily Study Goal (mins)</label>
            <input
              type="number"
              min={5}
              max={600}
              value={dailyGoal}
              onChange={(e) => setDailyGoal(Number(e.target.value))}
              className={inputClass}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1">Preferred Language</label>
            <input type="text" value={preferredLanguage} onChange={(e) => setPreferredLanguage(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Default Explanation Style</label>
            <select value={explanationStyle} onChange={(e) => setExplanationStyle(e.target.value as ExplanationMode)} className={inputClass}>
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
          <textarea rows={2} value={learningGoals} onChange={(e) => setLearningGoals(e.target.value)} className={inputClass} />
        </div>

        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
            <input type="checkbox" checked={darkMode} onChange={(e) => setDarkMode(e.target.checked)} />
            <span>Enable Dark Mode</span>
          </label>
          <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
            <input type="checkbox" checked={notificationsEnabled} onChange={(e) => setNotificationsEnabled(e.target.checked)} />
            <span>Study reminders &amp; notifications</span>
          </label>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-sm font-semibold"
        >
          {saving ? 'Saving…' : 'Save Preferences'}
        </button>
      </form>

      <form onSubmit={handleChangePassword} className="saas-card p-6 max-w-2xl space-y-4 mt-6">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">Change Password</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            You will stay signed in here; every other device is signed out.
          </p>
        </div>
        <NoticeBanner notice={passwordNotice} />
        <div>
          <label className="block text-xs font-medium mb-1">Current password</label>
          <input type="password" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className={inputClass} />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1">New password</label>
            <input type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Confirm new password</label>
            <input type="password" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className={inputClass} />
          </div>
        </div>
        <button
          type="submit"
          disabled={changing}
          className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-teal-600 dark:hover:bg-teal-700 disabled:opacity-60 text-white text-sm font-semibold"
        >
          {changing ? 'Updating…' : 'Update Password'}
        </button>
      </form>
    </div>
  );
}
