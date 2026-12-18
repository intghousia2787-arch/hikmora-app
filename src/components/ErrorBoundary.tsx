import React from 'react';
import { ShieldAlert, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Qalbi OS ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      let displayDetail = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message) as {
          error?: string;
          operationType?: string;
          path?: string;
        };
        if (parsed.error) {
          displayDetail = `${parsed.error} (${parsed.operationType || 'db'} · ${
            parsed.path || 'unknown'
          })`;
        }
      } catch {
        // Keep original string
      }

      return (
        <div className="min-h-screen bg-[#FAF8F5] dark:bg-[#042F2E] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white dark:bg-[#064E3B] rounded-3xl border border-stone-200 dark:border-[#F59E0B]/30 p-8 text-center shadow-sm">
            <div className="w-14 h-14 rounded-2xl bg-amber-50 dark:bg-[#042F2E] text-[#D97706] dark:text-[#F59E0B] flex items-center justify-center mx-auto mb-5">
              <ShieldAlert className="w-7 h-7" />
            </div>
            <h2 className="text-xl font-semibold text-slate-900 dark:text-[#F8FAFC] mb-2">
              Something interrupted Qalbi OS
            </h2>
            <p className="text-sm text-slate-600 dark:text-emerald-100/85 mb-6 break-words">
              {displayDetail}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#065F46] dark:bg-[#F59E0B] text-white dark:text-slate-950 text-sm font-semibold hover:bg-emerald-900 dark:hover:bg-amber-400 transition-colors min-h-[44px]"
            >
              <RotateCcw className="w-4 h-4" />
              Reload Application
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
