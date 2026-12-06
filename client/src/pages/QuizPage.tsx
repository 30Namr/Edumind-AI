import { useEffect, useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import type { DifficultyLevel, QuizAttemptResult, QuizSession, SubjectItem } from '@/types';
import { learningService } from '@/services/learning.service';
import { quizService } from '@/services/quiz.service';
import { useCognitiveLoad } from '@/hooks/useCognitiveLoad';
import { useStudyTimer } from '@/hooks/useStudyTimer';
import { PageHeader } from '@/components/common/PageHeader';
import { Badge } from '@/components/common/Badge';
import { formatSecondsToClock } from '@/utils/formatters';

export function QuizPage() {
  const { recordAnswerOutcome } = useCognitiveLoad();
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [subjectId, setSubjectId] = useState('');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('Intermediate');
  const [session, setSession] = useState<QuizSession | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<QuizAttemptResult | null>(null);
  const [loading, setLoading] = useState(false);
  const { seconds, setSeconds } = useStudyTimer(Boolean(session && !result), 0);

  useEffect(() => {
    learningService.getSubjects().then((list) => {
      setSubjects(list);
      if (list[0]) setSubjectId(list[0].id);
    });
  }, []);

  const startQuiz = async () => {
    setLoading(true);
    setResult(null);
    setAnswers({});
    setCurrentIdx(0);
    setSeconds(0);
    try {
      const generated = await quizService.generateQuiz({
        subjectId: subjectId || undefined,
        difficulty,
        questionCount: 6,
      });
      setSession(generated);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectAnswer = (questionId: string, answer: string, correctAnswer: string) => {
    setAnswers((prev) => ({ ...prev, [questionId]: answer }));
    recordAnswerOutcome(answer.trim().toLowerCase() === correctAnswer.trim().toLowerCase());
  };

  const handleSubmit = async () => {
    if (!session) return;
    setLoading(true);
    try {
      const payloadAnswers = session.questions.map((q) => ({
        questionId: q.id,
        answer: answers[q.id] || '',
      }));
      const res = await quizService.submitQuiz(session.quizId, {
        answers: payloadAnswers,
        timeTakenSeconds: seconds,
      });
      setResult(res);
      setSession(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Adaptive Quiz Engine"
        subtitle="Difficulty adapts dynamically to your answers and saves real attempt telemetry."
      />

      {!session && !result && (
        <div className="saas-card p-6 max-w-xl space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1">Subject</label>
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Starting Difficulty</label>
            <div className="flex gap-2">
              {(['Beginner', 'Intermediate', 'Advanced'] as DifficultyLevel[]).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setDifficulty(lvl)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold border ${
                    difficulty === lvl
                      ? 'bg-teal-600 text-white border-teal-600'
                      : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={startQuiz}
            disabled={loading}
            className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold"
          >
            {loading ? 'Generating Adaptive Quiz...' : 'Start Quiz'}
          </button>
        </div>
      )}

      {session && session.questions[currentIdx] && (
        <div className="saas-card p-6 max-w-2xl space-y-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>
              Question {currentIdx + 1} of {session.questions.length}
            </span>
            <div className="flex items-center gap-2">
              <Badge variant="teal">{session.questions[currentIdx].difficulty}</Badge>
              <span className="font-mono font-semibold">{formatSecondsToClock(seconds)}</span>
            </div>
          </div>

          <p className="text-base font-semibold text-slate-900 dark:text-white">
            {session.questions[currentIdx].prompt}
          </p>

          {session.questions[currentIdx].options && session.questions[currentIdx].options!.length > 0 ? (
            <div className="space-y-2.5">
              {session.questions[currentIdx].options!.map((opt) => {
                const q = session.questions[currentIdx];
                const picked = answers[q.id] === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handleSelectAnswer(q.id, opt, q.correctAnswer)}
                    className={`w-full text-left px-4 py-3 rounded-xl text-sm border transition-colors ${
                      picked
                        ? 'bg-teal-50 border-teal-500 text-teal-900 dark:bg-teal-950/50 dark:text-teal-200 font-medium'
                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:border-teal-300'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          ) : (
            <input
              type="text"
              value={answers[session.questions[currentIdx].id] || ''}
              onChange={(e) =>
                setAnswers((prev) => ({
                  ...prev,
                  [session.questions[currentIdx].id]: e.target.value,
                }))
              }
              placeholder="Type your answer..."
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
          )}

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium disabled:opacity-40"
            >
              Previous
            </button>

            {currentIdx < session.questions.length - 1 ? (
              <button
                type="button"
                onClick={() => setCurrentIdx((i) => i + 1)}
                className="px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold"
              >
                Next Question
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSubmit}
                disabled={loading}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
              >
                {loading ? 'Evaluating...' : 'Submit Quiz'}
              </button>
            )}
          </div>
        </div>
      )}

      {result && (
        <div className="space-y-5">
          <div className="saas-card p-6 grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <p className="text-xs text-slate-500">Score</p>
              <p className="text-2xl font-bold text-teal-600">
                {result.score} / {result.totalQuestions}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Accuracy</p>
              <p className="text-2xl font-bold">{result.accuracy}%</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Time Taken</p>
              <p className="text-2xl font-bold">{formatSecondsToClock(result.timeTakenSeconds)}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Suggested Next Step</p>
              <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mt-1">
                {result.suggestedNextStep}
              </p>
            </div>
          </div>

          <div className="saas-card p-6 space-y-3">
            <h3 className="text-sm font-semibold">Question Review</h3>
            {result.breakdown.map((b) => (
              <div
                key={b.questionId}
                className="p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 text-xs space-y-1"
              >
                <div className="flex items-center gap-2 font-semibold">
                  {b.isCorrect ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  )}
                  <span>{b.prompt}</span>
                </div>
                <p className="text-slate-500">
                  Your answer: <strong>{b.userAnswer || '—'}</strong> • Correct:{' '}
                  <strong>{b.correctAnswer}</strong>
                </p>
                <p className="text-slate-600 dark:text-slate-300">{b.explanation}</p>
              </div>
            ))}
            <button
              type="button"
              onClick={() => setResult(null)}
              className="px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold"
            >
              Take Another Quiz
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
