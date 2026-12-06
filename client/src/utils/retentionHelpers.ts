export function getRetentionRiskStyles(risk: 'Low' | 'Medium' | 'High'): {
  label: string;
  dotClass: string;
  pillClass: string;
} {
  switch (risk) {
    case 'Low':
      return {
        label: 'Strong Retention',
        dotClass: 'bg-emerald-500',
        pillClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      };
    case 'Medium':
      return {
        label: 'Revision Recommended',
        dotClass: 'bg-amber-500',
        pillClass: 'bg-amber-50 text-amber-700 border-amber-200',
      };
    case 'High':
      return {
        label: 'At Risk of Forgetting',
        dotClass: 'bg-rose-500',
        pillClass: 'bg-rose-50 text-rose-700 border-rose-200',
      };
  }
}
