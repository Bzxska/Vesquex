import React from 'react';
import type { AppLanguage } from '../types/vesquex';
import { tx } from '../utils/i18n';

function getSavedLang(): AppLanguage {
  try {
    return localStorage.getItem('vesquex_lang_v1') === 'en' ? 'en' : 'mn';
  } catch {
    return 'mn';
  }
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const lang = getSavedLang();
    return {
      hasError: true,
      message:
        error?.message ||
        tx(lang, 'Системд гэнэтийн алдаа гарлаа.', 'An unexpected system error occurred.'),
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      const lang = getSavedLang();
      let friendlyMessage = tx(
        lang,
        'Vesquex хуудсыг ачаалах үед алдаа гарлаа. Хуудсаа дахин ачаалж оролдоно уу.',
        'Something went wrong while loading Vesquex. Please reload the page to try again.',
      );
      try {
        const parsed = JSON.parse(this.state.message) as { error?: string };
        if (parsed?.error) {
          friendlyMessage = parsed.error;
        }
      } catch {
        if (this.state.message) {
          friendlyMessage = this.state.message;
        }
      }

      return (
        <div className="min-h-screen y2k-space-bg text-[#F5F6FA] flex items-center justify-center p-6">
          <div className="max-w-md w-full y2k-space-panel border border-white/15 p-6 flex flex-col gap-4">
            <p className="font-mono text-[11px] uppercase tracking-widest text-[#FF6B78]">
              {tx(lang, 'Vesquex Сэргээх горим', 'Vesquex Recovery Mode')}
            </p>
            <h1 className="font-display text-2xl font-bold text-white">
              {tx(lang, 'Хуудсыг харуулах боломжгүй байна', 'Unable to display page')}
            </h1>
            <p className="text-xs text-[#9D9FAA] leading-relaxed break-words">
              {friendlyMessage}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="self-start px-4 py-2 y2k-chrome-btn text-xs font-bold cursor-pointer"
            >
              {tx(lang, 'Дахин ачаалах', 'Reload Page')}
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
