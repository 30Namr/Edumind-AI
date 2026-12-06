import { useEffect, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import type { LearningGapItem } from '@/types';
import { analyticsService } from '@/services/analytics.service';
import { PageHeader } from '@/components/common/PageHeader';
import { Badge } from '@/components/common/Badge';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';

export function LearningGapsPage() {
  const [gaps, setGaps] = useState<LearningGapItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    analyticsService
      .getGaps()
      .then(setGaps)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner label="Analyzing learning gaps..." />;

  return (
    <div>
      <PageHeader
        title="Learning Gap Detection"
        subtitle="Prioritized prerequisite, consistency, and retention gaps detected from your attempts."
      />

      {gaps.length === 0 ? (
        <EmptyState
          icon={AlertCircle}
          title="No Critical Learning Gaps Detected"
          description="Keep practicing quizzes and lessons to continuously monitor concept mastery."
        />
      ) : (
        <div className="space-y-3.5">
          {gaps.map((g) => (
            <div key={g.id} className="saas-card p-5 space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <span className="text-xs text-slate-400">{g.subjectTitle}</span>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                    {g.topicTitle}
                  </h3>
                </div>
                <Badge
                  variant={g.severity === 'High' ? 'rose' : g.severity === 'Medium' ? 'amber' : 'teal'}
                >
                  {g.severity} Severity
                </Badge>
              </div>
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                {g.gapIdentified}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                <strong>Evidence:</strong> {g.evidence}
              </p>
              <p className="text-xs text-teal-700 dark:text-teal-300 bg-teal-50/60 dark:bg-teal-950/30 p-3 rounded-xl">
                <strong>Recommended Action:</strong> {g.recommendedAction}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
