import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

export function CodeBlock({
  code,
  language = 'javascript',
  caption,
}: {
  code: string;
  language?: string;
  caption?: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-900 text-slate-100 my-3">
      <div className="flex items-center justify-between px-4 py-2 bg-slate-800/90 border-b border-slate-700/70 text-xs">
        <span className="font-mono text-teal-300 uppercase">{language}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 text-slate-300 hover:text-white transition-colors"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="p-4 overflow-x-auto text-xs sm:text-sm font-mono leading-relaxed">
        <code>{code}</code>
      </pre>
      {caption && (
        <div className="px-4 py-2 bg-slate-950/60 text-xs text-slate-400 border-t border-slate-800">
          {caption}
        </div>
      )}
    </div>
  );
}
