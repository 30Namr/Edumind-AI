import React, { useEffect, useState } from 'react';
import type { DifficultyLevel, QuizAttemptResult, QuizSession, SubjectItem } from '@/types';
import { learningService } from '@/services/learning.service';
import { examService } from '@/services/exam.service';
import { PageHeader } from '@/components/common/PageHeader';
import { useStudyTimer } from '@/hooks/useStudyTimer';
import { formatSecondsToClock } from '@/utils/formatters';

export function ExamPrepPage() {
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [subjectId, setSubjectId] = useState('');
  const [examDate, setExamDate] = useState('2026-12-20');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('Intermediate');
  const [durationMinutes, setDurationMinutes] = useState(20);
  const [examSession, setExamSession] = useState<QuizSession | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [report, setReport] = useState<QuizAttemptResult | null>(null);
  const { seconds, setSeconds } = useStudyTimer(Boolean(examSession && !report), 0);

  useEffect(() => {
    learningService.getSubjects().then((list) => {
      setSubjects(list);
      if (list[0]) setSubjectId(list[0].id);
    });
  }, []);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setReport(null);
    setAnswers({});
    setSeconds(0);
    const created = await examService.generateMockExam({
      subjectId,
      topicIds: [],
      examDate,
      difficulty,
      durationMinutes,
      questionCount: 8,
    });
    setExamSession(created);
  };

  const handleSubmitExam = async () => {
    if (!examSession) return;
    const res = await examService.submitMockExam(examSession.quizId, {
      answers: examSession.questions.map((q) => ({
        questionId: q.id,
        answer: answers[q.id] || '',
      })),
      timeTakenSeconds: seconds,
    });
    setReport(res);
    setExamSession(null);
  };

  return (
    <div>
      <PageHeader
        title="Exam Preparation Mode"
        subtitle="Timed mock examinations with readiness scoring and targeted revision advice."
      />

      {!examSession && !report && (
        <form onSubmit={handleGenerate} className="saas-card p-6 max-w-xl space-y-4">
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Exam Date</label>
              <input
                type="date"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Time Limit (mins)</label>
              <input
                type="number"
                min={5}
                max={180}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Difficulty</label>
            <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            >
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
            </select>
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold"
          >
            Generate Mock Examination
          </button>
        </form>
      )}

      {examSession && (
        <div className="space-y-4">
          <div className="saas-card p-4 flex items-center justify-between">
            <span className="text-sm font-semibold">Mock Exam: {examSession.subjectTitle}</span>
            <span className="font-mono text-sm font-bold text-teal-600">
              Elapsed: {formatSecondsToClock(seconds)}
            </span>
          </div>
          {examSession.questions.map((q, idx) => (
            <div key={q.id} className="saas-card p-5 space-y-2.5">
              <p className="text-sm font-semibold">
                {idx + 1}. {q.prompt}
              </p>
              {(q.options || []).map((opt) => (
                <label key={opt} className="flex items-center gap-2 text-xs sm:text-sm cursor-pointer">
                  <input
                    type="radio"
                    name={q.id}
                    checked={answers[q.id] === opt}
                    onChange={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                  />
                  <span>{opt}</span>
                </label>
              ))}
            </div>
          ))}
          <button
            type="button"
            onClick={handleSubmitExam}
            className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
          >
            Submit Mock Exam
          </button>
        </div>
      )}

      {report && (
        <div className="saas-card p-6 space-y-3">
          <h2 className="text-lg font-bold">Exam Readiness Report</h2>
          <p className="text-sm">
            Score: <strong>{report.score} / {report.totalQuestions}</strong> ({report.accuracy}%) •
            Readiness Score: <strong>{report.examReadinessScore ?? report.accuracy}%</strong>
          </p>
          <p className="text-sm text-teal-700 dark:text-teal-300">{report.suggestedNextStep}</p>
          <button
            type="button"
            onClick={() => setReport(null)}
            className="px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold"
          >
            New Mock Exam
          </button>
        </div>
      )}
    </div>
  );
}
