import { useEffect, useState } from 'react';
import { Check, Calendar } from 'lucide-react';
import type { RevisionTask } from '@/types';
import { revisionService } from '@/services/revision.service';
import { PageHeader } from '@/components/common/PageHeader';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { formatShortDate } from '@/utils/formatters';

export function SmartRevisionPage() {
  const [buckets, setBuckets] = useState<{
    today: RevisionTask[];
    upcoming: RevisionTask[];
    overdue: RevisionTask[];
    completed: RevisionTask[];
  }>({ today: [], upcoming: [], overdue: [], completed: [] });
  const [tab, setTab] = useState<'today' | 'upcoming' | 'overdue' | 'completed'>('today');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const data = await revisionService.getRevisions();
      setBuckets(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleComplete = async (id: string) => {
    await revisionService.completeRevision(id);
    load();
  };

  const handleReschedule = async (id: string) => {
    const tomorrow = new Date(Date.now() + 86400000).toISOString();
    await revisionService.rescheduleRevision(id, tomorrow);
    load();
  };

  if (loading) return <LoadingSpinner label="Loading spaced revision schedule..." />;

  const list = buckets[tab] || [];

  return (
    <div>
      <PageHeader
        title="Smart Spaced Revision"
        subtitle="Dynamic intervals calculated from mastery, forgetting risk, and past quiz accuracy."
      />

      <div className="flex flex-wrap gap-2 mb-5">
        {(['today', 'overdue', 'upcoming', 'completed'] as const).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold capitalize border ${
              tab === key
                ? 'bg-teal-600 text-white border-teal-600'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
            }`}
          >
            {key} ({buckets[key]?.length || 0})
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {list.map((task) => (
          <div key={task.id} className="saas-card p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] text-slate-400">
                {task.subjectTitle} • {task.intervalLabel}
              </p>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                {task.topicTitle}
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Scheduled: {formatShortDate(task.scheduledFor)} • Mastery: {task.masteryScore}%
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {tab !== 'completed' && (
                <>
                  <button
                    type="button"
                    onClick={() => handleComplete(task.id)}
                    className="p-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white"
                    title="Mark revision complete"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReschedule(task.id)}
                    className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                    title="Reschedule to tomorrow"
                  >
                    <Calendar className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
