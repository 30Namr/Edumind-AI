import { useEffect, useState } from 'react';
import type { DashboardAnalytics } from '@/types';
import { analyticsService } from '@/services/analytics.service';
import { PageHeader } from '@/components/common/PageHeader';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { SubjectPerformanceChart } from '@/charts/SubjectPerformanceChart';
import { QuizScoreTrendChart } from '@/charts/QuizScoreTrendChart';

export function AnalyticsPage() {
  const [data, setData] = useState<DashboardAnalytics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    analyticsService
      .getDashboard()
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner label="Computing database-backed analytics..." />;

  return (
    <div>
      <PageHeader
        title="Student Analytics & Learning Insights"
        subtitle="Calculated directly from your study sessions, quiz attempts, and topic mastery records."
      />

      {data && (
        <div className="space-y-6">
          <div className="saas-card p-5">
            <h2 className="text-base font-semibold mb-2">Learning Insights</h2>
            <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
              {data.learningInsights.map((insight) => (
                <li key={insight} className="flex items-start gap-2">
                  <span className="text-teal-600 font-bold">•</span>
                  <span>{insight}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="saas-card p-5">
              <h3 className="text-sm font-semibold mb-3">Subject-Wise Mastery & Accuracy</h3>
              <SubjectPerformanceChart data={data.subjectPerformance} />
            </div>
            <div className="saas-card p-5">
              <h3 className="text-sm font-semibold mb-3">Quiz Score History</h3>
              <QuizScoreTrendChart data={data.quizHistory} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
