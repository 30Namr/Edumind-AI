import { motion } from 'framer-motion';
import type { LucideIcon } from 'lucide-react';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  accent?: 'teal' | 'emerald' | 'navy' | 'amber';
}

const ACCENT_STYLES = {
  teal: 'bg-teal-50 text-teal-600 dark:bg-teal-950/60 dark:text-teal-400',
  emerald: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400',
  navy: 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200',
  amber: 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400',
};

export function StatCard({ title, value, subtitle, icon: Icon, accent = 'teal' }: StatCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      className="saas-card p-5 flex items-start justify-between gap-4"
    >
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {title}
        </p>
        <p className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
          {value}
        </p>
        {subtitle && (
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">{subtitle}</p>
        )}
      </div>
      <div className={`p-2.5 rounded-xl shrink-0 ${ACCENT_STYLES[accent]}`}>
        <Icon className="w-5 h-5" />
      </div>
    </motion.div>
  );
}
