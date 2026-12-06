import type { DifficultyLevel, MasteryStatus } from '@/types';

export function getMasteryStatus(score: number, started = true): MasteryStatus {
  if (!started && score === 0) return 'Not Started';
  if (score >= 85) return 'Mastered';
  if (score >= 55) return 'Learning';
  return 'Needs Practice';
}

export function getRecommendedDifficulty(masteryScore: number): DifficultyLevel {
  if (masteryScore >= 75) return 'Advanced';
  if (masteryScore >= 45) return 'Intermediate';
  return 'Beginner';
}

export function getStatusBadgeClasses(status: MasteryStatus): string {
  switch (status) {
    case 'Mastered':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800';
    case 'Learning':
      return 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800';
    case 'Needs Practice':
      return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800';
    default:
      return 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700';
  }
}
