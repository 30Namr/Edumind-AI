import { HeartHandshake, X } from 'lucide-react';
import { useCognitiveLoad } from '@/hooks/useCognitiveLoad';

export function CognitivePacingBanner({ onSimplify }: { onSimplify?: () => void }) {
  const { pacingBannerVisible, dismissPacingBanner } = useCognitiveLoad();

  if (!pacingBannerVisible) return null;

  return (
    <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/90 dark:bg-emerald-950/40 p-4 mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-start gap-3">
        <div className="p-2 rounded-xl bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 shrink-0">
          <HeartHandshake className="w-5 h-5" />
        </div>
        <div>
          <p className="text-sm font-medium text-emerald-950 dark:text-emerald-100">
            You have been working on a difficult concept. Let&apos;s simplify it and take it one
            step at a time.
          </p>
          <p className="text-xs text-emerald-800/80 dark:text-emerald-300/80 mt-0.5">
            Consider a short break or a smaller step-by-step example before continuing.
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {onSimplify && (
          <button
            type="button"
            onClick={onSimplify}
            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium"
          >
            Simplify Step
          </button>
        )}
        <button
          type="button"
          onClick={dismissPacingBanner}
          className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-200/60"
          aria-label="Dismiss pacing notice"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
