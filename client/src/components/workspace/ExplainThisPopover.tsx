import { useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import type { ExplanationMode } from '@/types';
import { aiService } from '@/services/ai.service';

const MODES: { value: ExplanationMode; label: string }[] = [
  { value: 'simple_english', label: 'Simple English' },
  { value: 'beginner', label: 'Like a Beginner' },
  { value: 'real_world', label: 'Real-World Example' },
  { value: 'step_by_step', label: 'Step-by-Step' },
  { value: 'hindi', label: 'Hindi' },
  { value: 'hinglish', label: 'Hinglish' },
];

export function ExplainThisPopover({
  concept,
  topic,
  subject,
  onClose,
}: {
  concept: string;
  topic?: string;
  subject?: string;
  onClose: () => void;
}) {
  const [selectedMode, setSelectedMode] = useState<ExplanationMode>('simple_english');
  const [explanation, setExplanation] = useState<string>('');
  const [loading, setLoading] = useState(false);

  const handleExplain = async (mode: ExplanationMode) => {
    setSelectedMode(mode);
    setLoading(true);
    try {
      const res = await aiService.explainConcept({ concept, topic, subject, mode });
      setExplanation(res.explanation);
    } catch (err) {
      setExplanation(
        err instanceof Error ? err.message : 'Unable to generate explanation right now.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="saas-card p-5 border-teal-200 dark:border-teal-800 bg-teal-50/30 dark:bg-teal-950/20">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 text-teal-700 dark:text-teal-300 font-semibold text-sm">
          <Sparkles className="w-4 h-4" />
          <span>Explain This: &ldquo;{concept}&rdquo;</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-lg text-slate-500 hover:bg-slate-200/60 dark:hover:bg-slate-800"
          aria-label="Close explanation panel"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {MODES.map((m) => (
          <button
            key={m.value}
            type="button"
            onClick={() => handleExplain(m.value)}
            className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
              selectedMode === m.value
                ? 'bg-teal-600 text-white'
                : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-teal-400'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="mt-4 rounded-xl bg-white dark:bg-slate-900 p-4 border border-slate-200/80 dark:border-slate-800 text-sm text-slate-700 dark:text-slate-200 leading-relaxed min-h-[84px]">
        {loading ? (
          <span className="text-slate-400 animate-pulse">Adapting explanation for you...</span>
        ) : explanation ? (
          <p className="whitespace-pre-line">{explanation}</p>
        ) : (
          <p className="text-slate-500">
            Select a style above to generate a personalized explanation for this concept.
          </p>
        )}
      </div>
    </div>
  );
}
