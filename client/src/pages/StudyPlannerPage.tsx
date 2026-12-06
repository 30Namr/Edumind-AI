import React, { useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import type { StudyPlanData } from '@/types';
import { plannerService } from '@/services/planner.service';
import { PageHeader } from '@/components/common/PageHeader';

export function StudyPlannerPage() {
  const [plans, setPlans] = useState<StudyPlanData[]>([]);
  const [goal, setGoal] = useState('');
  const [examDate, setExamDate] = useState('');
  const [dailyMinutes, setDailyMinutes] = useState(45);
  const [subjectsText, setSubjectsText] = useState('JavaScript, React');
  const [creating, setCreating] = useState(false);

  const loadPlans = () => {
    plannerService.getPlans().then(setPlans).catch(() => {});
  };

  useEffect(() => {
    loadPlans();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goal.trim() || !examDate) return;
    setCreating(true);
    try {
      await plannerService.createPlan({
        goal: goal.trim(),
        examDate,
        dailyStudyDurationMinutes: Number(dailyMinutes),
        subjects: subjectsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      });
      setGoal('');
      loadPlans();
    } finally {
      setCreating(false);
    }
  };

  const handleToggleSession = async (planId: string, sessionId: string, completed: boolean) => {
    await plannerService.toggleSessionComplete(planId, sessionId, !completed);
    loadPlans();
  };

  return (
    <div>
      <PageHeader
        title="Adaptive Study Planner"
        subtitle="Build a goal-driven schedule that adapts when sessions are missed or topics are mastered early."
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleCreate} className="lg:col-span-4 saas-card p-5 space-y-3.5 h-fit">
          <h2 className="text-sm font-semibold">Create New Study Plan</h2>
          <div>
            <label className="block text-xs font-medium mb-1">Learning / Exam Goal</label>
            <input
              type="text"
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              required
              placeholder="e.g., Prepare for JavaScript & React exam"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Target Exam Date</label>
            <input
              type="date"
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              required
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Daily Study Duration (mins)</label>
            <input
              type="number"
              min={15}
              max={360}
              value={dailyMinutes}
              onChange={(e) => setDailyMinutes(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Subjects (comma-separated)</label>
            <input
              type="text"
              value={subjectsText}
              onChange={(e) => setSubjectsText(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={creating}
            className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold"
          >
            {creating ? 'Generating Plan...' : 'Generate Adaptive Plan'}
          </button>
        </form>

        <div className="lg:col-span-8 space-y-4">
          {plans.map((plan) => (
            <div key={plan.id} className="saas-card p-5 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">{plan.goal}</h3>
                <span className="text-xs text-slate-500">Exam: {plan.examDate}</span>
              </div>
              {plan.adaptationNote && (
                <p className="text-xs text-teal-700 dark:text-teal-300 bg-teal-50/60 dark:bg-teal-950/30 px-3 py-2 rounded-xl">
                  {plan.adaptationNote}
                </p>
              )}
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {plan.sessions.map((s) => (
                  <div key={s.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        {s.day}:
                      </span>{' '}
                      <span>{s.topicTitle}</span>{' '}
                      <span className="text-slate-400">({s.durationMinutes}m • {s.activityType})</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleSession(plan.id, s.id, s.completed)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-medium ${
                        s.completed
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{s.completed ? 'Done' : 'Mark Done'}</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
