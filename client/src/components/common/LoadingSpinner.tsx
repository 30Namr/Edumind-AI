
export function LoadingSpinner({ label = 'Loading learning data...' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-14 gap-3 text-slate-500 dark:text-slate-400">
      <div className="w-8 h-8 rounded-full border-2 border-teal-200 border-t-teal-600 animate-spin" />
      <p className="text-sm">{label}</p>
    </div>
  );
}
