import { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected issue occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Application boundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F3E8D5] text-[#49352F] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#FAF4EA] border border-[#D8C5A7] rounded-2xl p-8 text-center shadow-sm">
            <h1 className="font-serif text-3xl font-semibold mb-3">We encountered a brief interruption</h1>
            <p className="text-sm text-[#6B524A] mb-6 leading-relaxed">
              Please refresh to return to DRAPE N GRACE. Your shopping bag remains safely saved.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-6 py-2.5 bg-[#49352F] text-[#F3E8D5] rounded-full text-sm font-medium hover:bg-[#3A2924] transition-colors cursor-pointer"
            >
              Reload Storefront
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
