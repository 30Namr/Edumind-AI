import { useEffect, useState } from 'react';
import { BookOpen, CheckCircle2, GraduationCap, Sparkles } from 'lucide-react';
import type { LessonData, SubjectItem, TopicNode } from '@/types';
import { learningService } from '@/services/learning.service';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { CodeBlock } from '@/components/workspace/CodeBlock';
import { ExplainThisPopover } from '@/components/workspace/ExplainThisPopover';

export function WorkspacePage() {
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('');
  const [topics, setTopics] = useState<TopicNode[]>([]);
  const [selectedTopicId, setSelectedTopicId] = useState<string>('');
  const [lessons, setLessons] = useState<LessonData[]>([]);
  const [activeLesson, setActiveLesson] = useState<LessonData | null>(null);
  const [explainConcept, setExplainConcept] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [completing, setCompleting] = useState(false);
  const [enrolling, setEnrolling] = useState(false);
  // The dashboard can ask to open one lesson ("Recommended Lessons"); read it once.
  const [openHint] = useState<{ courseId?: string; lessonId?: string } | null>(() => {
    try {
      const raw = sessionStorage.getItem('edumind:openLesson');
      sessionStorage.removeItem('edumind:openLesson');
      return raw ? (JSON.parse(raw) as { courseId?: string; lessonId?: string }) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    learningService
      .getSubjects()
      .then((list) => {
        setSubjects(list);
        const wanted = openHint?.courseId ? list.find((s) => s.id === openHint.courseId) : undefined;
        if (list.length > 0) setSelectedSubjectId((wanted ?? list[0]).id);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!selectedSubjectId) return;
    learningService.getSubjectById(selectedSubjectId).then((detail) => {
      const flatTopics: TopicNode[] = [];
      detail.courses.forEach((c) => c.modules.forEach((m) => flatTopics.push(...m.topics)));
      setTopics(flatTopics);
      if (flatTopics.length > 0) {
        const wanted = openHint?.lessonId ? flatTopics.find((t) => t.id === openHint.lessonId && t.isUnlocked) : undefined;
        setSelectedTopicId((wanted ?? flatTopics[0]).id);
      }
      else {
        setSelectedTopicId('');
        setLessons([]);
        setActiveLesson(null);
      }
    });
  }, [selectedSubjectId]);

  useEffect(() => {
    if (!selectedTopicId) return;
    learningService.getTopicById(selectedTopicId).then((detail) => {
      setLessons(detail.lessons);
      setActiveLesson(detail.lessons[0] || null);
      setExplainConcept(null);
    });
  }, [selectedTopicId]);

  const refreshSubjects = async () => {
    try {
      setSubjects(await learningService.getSubjects());
    } catch {
      /* the lesson list still works; progress numbers refresh on the next visit */
    }
  };

  const selectedSubject = subjects.find((s) => s.id === selectedSubjectId);

  const handleToggleEnrollment = async () => {
    if (!selectedSubject) return;
    setEnrolling(true);
    try {
      if (selectedSubject.enrolled) await learningService.leaveCourse(selectedSubject.id);
      else await learningService.enrollInCourse(selectedSubject.id);
      await refreshSubjects();
    } finally {
      setEnrolling(false);
    }
  };

  const handleCompleteLesson = async () => {
    if (!activeLesson) return;
    setCompleting(true);
    try {
      await learningService.completeLesson(activeLesson.id, activeLesson.durationMinutes || 15);
      setActiveLesson({ ...activeLesson, completed: true });
      setLessons((prev) =>
        prev.map((l) => (l.id === activeLesson.id ? { ...l, completed: true } : l))
      );
      await refreshSubjects(); // course progress bar + enrollment status
    } finally {
      setCompleting(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading curriculum workspace..." />;

  return (
    <div>
      <PageHeader
        title="Personalized Learning Workspace"
        subtitle="Structured as Course → Lesson → Assessment with adaptive explanations."
      />

      <div className="flex flex-wrap gap-2 mb-5">
        {subjects.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setSelectedSubjectId(s.id)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
              selectedSubjectId === s.id
                ? 'bg-teal-600 text-white border-teal-600'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800'
            }`}
          >
            {s.title}
          </button>
        ))}
      </div>

      {selectedSubject && (
        <div className="saas-card p-4 mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <GraduationCap className="w-4 h-4 text-teal-600 shrink-0" />
              <span className="truncate">{selectedSubject.title}</span>
              {selectedSubject.difficultyLevel && (
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                  {selectedSubject.difficultyLevel}
                </span>
              )}
            </p>
            <p className="mt-0.5 text-xs text-slate-500 truncate">
              {selectedSubject.category ? `${selectedSubject.category} • ` : ''}
              {selectedSubject.lessonCount ?? selectedSubject.topicCount} lessons
              {selectedSubject.enrolled ? ` • ${selectedSubject.completedLessons ?? 0} completed` : ''}
            </p>
            {selectedSubject.enrolled && (
              <div className="mt-2 w-full sm:w-72 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-teal-600 rounded-full transition-all duration-300"
                  style={{ width: `${selectedSubject.progressPercentage ?? 0}%` }}
                />
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={handleToggleEnrollment}
            disabled={enrolling}
            className={`px-4 py-2 rounded-xl text-xs font-semibold shrink-0 disabled:opacity-60 transition-colors ${
              selectedSubject.enrolled
                ? 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50'
                : 'bg-teal-600 hover:bg-teal-700 text-white'
            }`}
          >
            {enrolling ? 'Please wait…' : selectedSubject.enrolled ? 'Leave course' : 'Enroll in course'}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 saas-card p-4 space-y-2 h-fit">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 px-2 mb-2">
            Topics in Subject
          </h2>
          {topics.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title="No Topics Available"
              description="Select another subject or add curriculum topics from the Admin Panel."
            />
          ) : (
            topics.map((t) => (
              <button
                key={t.id}
                type="button"
                disabled={!t.isUnlocked}
                onClick={() => setSelectedTopicId(t.id)}
                className={`w-full text-left px-3 py-2.5 rounded-xl text-xs transition-colors flex items-center justify-between ${
                  selectedTopicId === t.id
                    ? 'bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-200 font-semibold'
                    : t.isUnlocked
                    ? 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                    : 'opacity-50 cursor-not-allowed text-slate-400'
                }`}
              >
                <span className="truncate pr-2">{t.title}</span>
                <span className="shrink-0 font-medium">{t.masteryScore}%</span>
              </button>
            ))
          )}
        </div>

        <div className="lg:col-span-8 space-y-4">
          {lessons.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {lessons.map((l, idx) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setActiveLesson(l)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium shrink-0 border ${
                    activeLesson?.id === l.id
                      ? 'bg-slate-900 text-white border-slate-900 dark:bg-teal-600 dark:border-teal-600'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  Lesson {idx + 1}: {l.title}
                </button>
              ))}
            </div>
          )}

          {explainConcept && (
            <ExplainThisPopover
              concept={explainConcept}
              topic={topics.find((t) => t.id === selectedTopicId)?.title}
              subject={subjects.find((s) => s.id === selectedSubjectId)?.title}
              onClose={() => setExplainConcept(null)}
            />
          )}

          {!activeLesson ? (
            <EmptyState
              icon={BookOpen}
              title="Select a Lesson to Begin"
              description="Choose a topic on the left to view its structured lesson, code examples, and practice questions."
            />
          ) : (
            <article className="saas-card p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    {activeLesson.title}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Estimated time: {activeLesson.durationMinutes} mins
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setExplainConcept(activeLesson.title)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-700 text-xs font-semibold"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Explain This</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCompleteLesson}
                    disabled={completing || activeLesson.completed}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{activeLesson.completed ? 'Completed' : 'Mark Complete'}</span>
                  </button>
                </div>
              </div>

              <section>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Introduction
                </h3>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {activeLesson.introduction}
                </p>
              </section>

              <section>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Learning Objectives
                </h3>
                <ul className="list-disc list-inside text-sm text-slate-700 dark:text-slate-300 space-y-1">
                  {activeLesson.objectives.map((obj) => (
                    <li key={obj}>{obj}</li>
                  ))}
                </ul>
              </section>

              <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-teal-50/50 dark:bg-teal-950/20 border border-teal-100 dark:border-teal-900">
                  <h4 className="text-xs font-semibold text-teal-800 dark:text-teal-300 mb-1">
                    Simple Explanation
                  </h4>
                  <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                    {activeLesson.simpleExplanation}
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700">
                  <h4 className="text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                    Real-World Example
                  </h4>
                  <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                    {activeLesson.realWorldExample}
                  </p>
                </div>
              </section>

              <section>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Detailed Explanation
                </h3>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                  {activeLesson.detailedExplanation}
                </p>
              </section>

              {activeLesson.codeExample && (
                <CodeBlock
                  code={activeLesson.codeExample.code}
                  language={activeLesson.codeExample.language}
                  caption={activeLesson.codeExample.caption}
                />
              )}

              <section>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Key Takeaways & Summary
                </h3>
                <ul className="space-y-1 text-sm text-slate-700 dark:text-slate-300 mb-2">
                  {activeLesson.importantPoints.map((pt) => (
                    <li key={pt} className="flex items-start gap-2">
                      <span className="text-teal-600 font-bold">•</span>
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
                <p className="text-xs sm:text-sm p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/20 text-emerald-950 dark:text-emerald-200 border border-emerald-200/70 dark:border-emerald-800">
                  <strong>Summary:</strong> {activeLesson.summary}
                </p>
              </section>
            </article>
          )}
        </div>
      </div>
    </div>
  );
}
