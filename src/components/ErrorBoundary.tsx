import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('TalkMate ErrorBoundary caught:', error, info);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    let friendly = 'Something went wrong while loading this view.';
    try {
      const parsed = JSON.parse(this.state.message) as { error?: string; path?: string };
      if (parsed.error?.includes('Missing or insufficient permissions')) {
        friendly = `Permission denied while accessing ${parsed.path || 'database'}. Please check your sign-in status or account permissions.`;
      } else if (parsed.error) {
        friendly = parsed.error;
      }
    } catch {
      friendly = this.state.message || friendly;
    }

    return (
      <div className="min-h-screen bg-[#F8F7FC] flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-[#19172B]/10 rounded-3xl p-8 text-center shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-[#E45C65]/10 text-[#E45C65] flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h1 className="font-display text-xl font-bold text-[#19172B] mb-2">
            Unable to display this screen
          </h1>
          <p className="text-sm text-[#848297] leading-relaxed mb-6">{friendly}</p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#7257E8] text-white text-sm font-semibold hover:bg-[#5E43D6] transition-colors whitespace-nowrap"
          >
            <RefreshCw className="w-4 h-4" />
            Try Again
          </button>
        </div>
      </div>
    );
  }
}
