import React, { useEffect, useState } from 'react';
import type { DifficultyLevel, GeneratedMaterial } from '@/types';
import { aiService } from '@/services/ai.service';
import { PageHeader } from '@/components/common/PageHeader';

const TOOLS: GeneratedMaterial['toolType'][] = [
  'Topic Explanation',
  'Study Notes',
  'Flashcards',
  'Practice Quiz',
  'Chapter Summary',
  'Important Questions',
  'Practice Exercises',
];

export function ContentStudioPage() {
  const [subject, setSubject] = useState('JavaScript');
  const [topic, setTopic] = useState('Closures & Lexical Scope');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('Intermediate');
  const [language, setLanguage] = useState('English');
  const [toolType, setToolType] = useState<GeneratedMaterial['toolType']>('Study Notes');
  const [activeDoc, setActiveDoc] = useState<GeneratedMaterial | null>(null);
  const [library, setLibrary] = useState<GeneratedMaterial[]>([]);
  const [loading, setLoading] = useState(false);

  const loadLibrary = () => {
    aiService.getSavedContent().then(setLibrary).catch(() => {});
  };

  useEffect(() => {
    loadLibrary();
  }, []);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const generated = await aiService.generateContent({
        subject,
        topic,
        difficulty,
        language,
        toolType,
      });
      setActiveDoc(generated);
      loadLibrary();
    } finally {
      setLoading(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!activeDoc) return;
    const updated = await aiService.saveEditedContent(
      activeDoc.id,
      activeDoc.content,
      activeDoc.title
    );
    setActiveDoc(updated);
    loadLibrary();
  };

  return (
    <div>
      <PageHeader
        title="AI Content Studio"
        subtitle="Generate notes, flashcards, summaries, and practice sets and edit them in your library."
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleGenerate} className="lg:col-span-4 saas-card p-5 space-y-3 h-fit">
          <div>
            <label className="block text-xs font-medium mb-1">Material Type</label>
            <select
              value={toolType}
              onChange={(e) => setToolType(e.target.value as GeneratedMaterial['toolType'])}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            >
              {TOOLS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Subject</label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Topic</label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Difficulty</label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              >
                <option>Beginner</option>
                <option>Intermediate</option>
                <option>Advanced</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Language</label>
              <input
                type="text"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold"
          >
            {loading ? 'Generating...' : 'Generate & Save to Library'}
          </button>
        </form>

        <div className="lg:col-span-8 space-y-4">
          {activeDoc && (
            <div className="saas-card p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold">{activeDoc.title}</h2>
                <button
                  type="button"
                  onClick={handleSaveEdit}
                  className="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
                >
                  Save Edits
                </button>
              </div>
              <textarea
                rows={12}
                value={activeDoc.content}
                onChange={(e) => setActiveDoc({ ...activeDoc, content: e.target.value })}
                className="w-full p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono"
              />
            </div>
          )}

          <div className="saas-card p-5">
            <h3 className="text-sm font-semibold mb-3">Saved Library ({library.length})</h3>
            <div className="space-y-2">
              {library.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveDoc(item)}
                  className="w-full text-left p-3 rounded-xl border border-slate-200/70 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 flex items-center justify-between text-xs"
                >
                  <span className="font-semibold">{item.title}</span>
                  <span className="text-slate-400">{item.toolType}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
