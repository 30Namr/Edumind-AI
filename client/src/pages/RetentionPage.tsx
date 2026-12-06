import { useEffect, useState } from 'react';
import type { TopicNode } from '@/types';
import { analyticsService } from '@/services/analytics.service';
import { PageHeader } from '@/components/common/PageHeader';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { RetentionCurveChart } from '@/charts/RetentionCurveChart';
import { getRetentionRiskStyles } from '@/utils/retentionHelpers';
import { formatShortDate } from '@/utils/formatters';

export function RetentionPage() {
  const [items, setItems] = useState<TopicNode[]>([]);
  const [curve, setCurve] = useState<{ day: string; estimatedRetention: number }[]>([]);
  const [disclaimer, setDisclaimer] = useState(
    'Retention scores are learning estimates based on study recency, quiz performance, and revision history rather than exact neurological measurements.'
  );
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    analyticsService
      .getRetention()
      .then((res) => {
        setItems(res.items);
        setCurve(res.curve);
        if (res.disclaimer) setDisclaimer(res.disclaimer);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner label="Estimating knowledge retention..." />;

  return (
    <div>
      <PageHeader
        title="Retention Prediction"
        subtitle="Estimated recall strength and forgetting risk across studied topics."
      />

      <div className="mb-5 p-3.5 rounded-xl bg-slate-100 dark:bg-slate-800/70 text-xs text-slate-600 dark:text-slate-300">
        {disclaimer}
      </div>

      <div className="saas-card p-5 mb-6">
        <h2 className="text-sm font-semibold mb-3">Estimated Retention Trajectory</h2>
        <RetentionCurveChart data={curve} />
      </div>

      <div className="saas-card overflow-x-auto">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
            <tr>
              <th className="py-3 px-4">Topic</th>
              <th className="py-3 px-4">Retention Est.</th>
              <th className="py-3 px-4">Last Studied</th>
              <th className="py-3 px-4">Next Revision</th>
              <th className="py-3 px-4">Risk Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {items.map((item) => {
              const riskStyle = getRetentionRiskStyles(item.forgettingRisk);
              return (
                <tr key={item.id}>
                  <td className="py-3 px-4 font-medium">{item.title}</td>
                  <td className="py-3 px-4 font-bold tabular-nums">{item.retentionScore}%</td>
                  <td className="py-3 px-4 text-slate-500">{formatShortDate(item.lastStudiedAt)}</td>
                  <td className="py-3 px-4 text-slate-500">
                    {formatShortDate(item.nextRevisionAt)}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-medium ${riskStyle.pillClass}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${riskStyle.dotClass}`} />
                      {riskStyle.label}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
