import { useEffect, useState } from 'react';
import type { MistakeAnalysisReport } from '@/types';
import { analyticsService } from '@/services/analytics.service';
import { PageHeader } from '@/components/common/PageHeader';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { QuizScoreTrendChart } from '@/charts/QuizScoreTrendChart';

export function MistakeAnalysisPage() {
  const [report, setReport] = useState<MistakeAnalysisReport | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    analyticsService
      .getMistakes()
      .then(setReport)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner label="Categorizing mistake patterns..." />;

  return (
    <div>
      <PageHeader
        title="Mistake Pattern Analysis"
        subtitle="Categorized error patterns and actionable recommendations to prevent repeats."
      />

      {report && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {report.categoryCounts.map((c) => (
              <div key={c.category} className="saas-card p-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    {c.category}
                  </h3>
                  <span className="text-sm font-bold text-teal-600">{c.count}</span>
                </div>
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{c.recommendation}</p>
              </div>
            ))}
          </div>

          <div className="saas-card p-5">
            <h2 className="text-base font-semibold mb-3">Accuracy & Error Trend</h2>
            <QuizScoreTrendChart
              data={report.trendPoints.map((t) => ({
                date: t.date,
                score: t.accuracy,
                topic: `${t.errors} mistakes`,
              }))}
            />
          </div>
        </div>
      )}
    </div>
  );
}
