import React, { useState } from 'react';
import { Compass } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { authService } from '@/services/auth.service';
import { ROUTES } from '@/config/routes.config';

const DIAGNOSTIC_QUESTIONS = [
  {
    id: 'q1',
    topic: 'JavaScript Variables & Scope',
    question: 'Which declaration is block-scoped and cannot be reassigned?',
    options: ['var', 'let', 'const', 'function'],
    correctIndex: 2,
  },
  {
    id: 'q2',
    topic: 'Arrays & Iteration',
    question: 'Which array method transforms every element and returns a new array?',
    options: ['forEach()', 'map()', 'splice()', 'find()'],
    correctIndex: 1,
  },
  {
    id: 'q3',
    topic: 'Asynchronous Flow',
    question: 'What does an async function always return?',
    options: ['A boolean', 'A Promise', 'A callback', 'An array'],
    correctIndex: 1,
  },
];

export function OnboardingPage() {
  const { user, updateUserLocal } = useAuth();
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [goals, setGoals] = useState(user?.learningGoals || '');
  const [submitting, setSubmitting] = useState(false);

  const handleFinish = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const formatted = Object.entries(answers).map(([questionId, selectedOption]) => ({
        questionId,
        selectedOption,
      }));
      const res = await authService.completeOnboarding({
        initialAnswers: formatted,
        preferredSubjects: user?.preferredSubjects || ['JavaScript'],
        learningGoals: goals,
      });
      updateUserLocal(res.profile);
      window.history.pushState({}, '', ROUTES.dashboard);
      window.dispatchEvent(new PopStateEvent('popstate'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4 py-8">
      <div className="w-full max-w-2xl saas-card p-7">
        <div className="flex items-center gap-2.5 mb-2">
          <Compass className="w-5 h-5 text-teal-600" />
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            Initial Knowledge Calibration
          </h1>
        </div>
        <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
          Answer a quick baseline check so EduMind AI can calibrate your starting difficulty and
          recommend your first topic.
        </p>

        <form onSubmit={handleFinish} className="space-y-5">
          {DIAGNOSTIC_QUESTIONS.map((q, idx) => (
            <div
              key={q.id}
              className="p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40"
            >
              <p className="text-xs font-medium text-teal-700 dark:text-teal-300">
                Question {idx + 1} • {q.topic}
              </p>
              <p className="text-sm font-semibold text-slate-900 dark:text-white mt-1">
                {q.question}
              </p>
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                {q.options.map((opt, oIdx) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: oIdx }))}
                    className={`text-left px-3 py-2 rounded-xl text-xs font-medium border transition-colors ${
                      answers[q.id] === oIdx
                        ? 'bg-teal-600 text-white border-teal-600'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          ))}

          <div>
            <label className="block text-xs font-medium mb-1">Confirm Your Primary Goal</label>
            <input
              type="text"
              value={goals}
              onChange={(e) => setGoals(e.target.value)}
              placeholder="e.g., Build strong fundamentals and ace upcoming assessments"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold"
          >
            {submitting ? 'Building Personalized Path...' : 'Launch My Adaptive Dashboard'}
          </button>
        </form>
      </div>
    </div>
  );
}
