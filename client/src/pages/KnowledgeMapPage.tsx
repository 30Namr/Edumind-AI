import { useEffect, useState } from 'react';
import { Lock, CheckCircle2 } from 'lucide-react';
import type { TopicNode } from '@/types';
import { analyticsService } from '@/services/analytics.service';
import { PageHeader } from '@/components/common/PageHeader';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { getStatusBadgeClasses } from '@/utils/masteryHelpers';

export function KnowledgeMapPage() {
  const [nodes, setNodes] = useState<TopicNode[]>([]);
  const [selected, setSelected] = useState<TopicNode | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    analyticsService
      .getMasteryMap()
      .then((list) => {
        setNodes(list);
        if (list[0]) setSelected(list[0]);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner label="Loading knowledge map..." />;

  return (
    <div>
      <PageHeader
        title="Knowledge Mapping System"
        subtitle="Interactive topic nodes with mastery scores (0–100), prerequisite locks, and status."
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-3.5 h-fit">
          {nodes.map((node) => (
            <button
              key={node.id}
              type="button"
              onClick={() => setSelected(node)}
              className={`saas-card p-4 text-left transition-all ${
                selected?.id === node.id ? 'ring-2 ring-teal-500' : ''
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] text-slate-400">{node.subjectTitle}</p>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                    {node.title}
                  </h3>
                </div>
                {!node.isUnlocked ? (
                  <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                ) : node.masteryScore >= 85 ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : null}
              </div>

              <div className="mt-3 flex items-center justify-between gap-2">
                <span
                  className={`text-[11px] px-2.5 py-0.5 rounded-full border font-medium ${getStatusBadgeClasses(
                    node.status
                  )}`}
                >
                  {node.status}
                </span>
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                  {node.masteryScore}%
                </span>
              </div>
            </button>
          ))}
        </div>

        <div className="lg:col-span-4 saas-card p-5 h-fit">
          {selected ? (
            <div className="space-y-3">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {selected.title}
              </h2>
              <p className="text-xs text-slate-500">
                {selected.subjectTitle} • {selected.courseTitle}
              </p>
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                  <p className="text-[11px] text-slate-500">Mastery Score</p>
                  <p className="text-lg font-bold text-teal-600">{selected.masteryScore}%</p>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                  <p className="text-[11px] text-slate-500">Retention Est.</p>
                  <p className="text-lg font-bold">{selected.retentionScore}%</p>
                </div>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Recommended Activity
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {selected.recommendedAction}
                </p>
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-500">Select a node to inspect details.</p>
          )}
        </div>
      </div>
    </div>
  );
}
