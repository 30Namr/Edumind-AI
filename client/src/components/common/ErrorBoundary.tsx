import React from 'react';
import { AlertTriangle } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected rendering error occurred.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[320px] saas-card p-8 flex flex-col items-center justify-center text-center">
          <AlertTriangle className="w-9 h-9 text-amber-500 mb-2" />
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Something went wrong
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{this.state.message}</p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="mt-4 px-4 py-2 rounded-xl bg-teal-600 text-white text-sm font-medium"
          >
            Try Again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
