import { Check, Circle } from 'lucide-react';
import { getPasswordStrength } from '@/utils/validators';

const BAR_COLORS = ['bg-slate-200', 'bg-rose-400', 'bg-amber-400', 'bg-lime-500', 'bg-emerald-500'];
const TEXT_COLORS = ['text-ink-400', 'text-rose-500', 'text-amber-600', 'text-lime-600', 'text-emerald-600'];

/** Four-segment meter plus a live checklist of the password rules. Renders nothing until the user types. */
export function PasswordStrength({ password }: { password: string }) {
  if (!password) return null;
  const { score, label, requirements } = getPasswordStrength(password);

  return (
    <div className="animate-fade-up rounded-2xl bg-mist-50/80 px-4 py-3" aria-live="polite">
      <div className="flex items-center gap-3">
        <div className="flex flex-1 gap-1.5" aria-hidden="true">
          {[1, 2, 3, 4].map((segment) => (
            <span
              key={segment}
              className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${
                score >= segment ? BAR_COLORS[score] : 'bg-slate-200'
              }`}
            />
          ))}
        </div>
        <span className={`w-12 text-right text-xs font-bold ${TEXT_COLORS[score]}`}>{label}</span>
      </div>
      <ul className="mt-2.5 grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2">
        {requirements.map((r) => (
          <li
            key={r.id}
            className={`flex items-center gap-1.5 text-xs transition-colors ${
              r.met ? 'text-emerald-600' : 'text-ink-500'
            }`}
          >
            {r.met ? (
              <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Circle className="h-3 w-3 shrink-0 opacity-50" aria-hidden="true" />
            )}
            <span>
              {r.label}
              <span className="sr-only">{r.met ? ' — met' : ' — not met yet'}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
