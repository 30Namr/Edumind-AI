import { useEffect, useState } from 'react';
import { Award, Lock } from 'lucide-react';
import type { AchievementItem } from '@/types';
import { apiRequest } from '@/services/apiClient';
import { PageHeader } from '@/components/common/PageHeader';

export function AchievementsPage() {
  const [items, setItems] = useState<AchievementItem[]>([]);

  useEffect(() => {
    apiRequest<AchievementItem[]>('/achievements').then(setItems).catch(() => {});
  }, []);

  return (
    <div>
      <PageHeader
        title="Achievements & Milestones"
        subtitle="Educational milestones earned through consistent study, mastery, and revision."
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map((a) => (
          <div
            key={a.id}
            className={`saas-card p-5 ${a.unlocked ? 'border-emerald-200 dark:border-emerald-800' : 'opacity-75'}`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="p-2 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-600">
                <Award className="w-5 h-5" />
              </span>
              {!a.unlocked && <Lock className="w-4 h-4 text-slate-400" />}
            </div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">{a.title}</h3>
            <p className="text-xs text-slate-500 mt-1">{a.description}</p>
            <div className="mt-3">
              <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                <span>Progress</span>
                <span>
                  {Math.min(a.progress, a.target)} / {a.target}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-teal-600 rounded-full"
                  style={{ width: `${Math.min(100, (a.progress / Math.max(1, a.target)) * 100)}%` }}
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
