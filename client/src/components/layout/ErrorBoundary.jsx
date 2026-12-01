import { Component } from 'react';
import { AlertTriangle } from 'lucide-react';
import { isChunkLoadError } from '../../app/lazyPage';

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary caught:', error, errorInfo);
    this.setState({ errorInfo });
  }

  render() {
    if (this.state.hasError) {
      const stale = isChunkLoadError(this.state.error); // a page file that could not be loaded: usually a new version
      // inline: shown inside the layout (the sidebar and header stay); otherwise it fills the screen
      const wrapper = this.props.inline
        ? 'flex-1 flex items-center justify-center p-6'
        : 'min-h-screen bg-slate-50 flex items-center justify-center p-6 dark:bg-slate-800/50';
      return (
        <div className={wrapper}>
          <div className="max-w-md w-full bg-white rounded-2xl shadow-card border border-slate-100 p-8 text-center animate-scale-in dark:bg-slate-900 dark:border-slate-800">
            <div className="w-16 h-16 bg-red-50 rounded-2xl flex items-center justify-center mx-auto mb-4 dark:bg-red-500/10">
              <AlertTriangle className="w-8 h-8 text-red-500 dark:text-red-400" />
            </div>
            <h2 className="text-xl font-bold text-slate-900 mb-2 dark:text-white">
              {stale ? 'A new version is available' : 'Something went wrong'}
            </h2>
            <p className="text-slate-500 text-sm mb-6 dark:text-slate-400">
              {stale
                ? "This page couldn't be loaded, most likely because AlumiNet was just updated. Reload to get the latest version."
                : 'An unexpected error occurred. Please refresh the page or go back to the dashboard.'}
            </p>
            <div className="flex gap-3 justify-center">
              <button
                onClick={() => window.location.reload()}
                className="btn-primary"
              >
                {stale ? 'Reload' : 'Refresh Page'}
              </button>
              <button
                onClick={() => { this.setState({ hasError: false, error: null }); window.location.href = '/dashboard'; }}
                className="btn-secondary"
              >
                Go to Dashboard
              </button>
            </div>
            {import.meta.env.MODE === 'development' && this.state.error && (
              <details className="mt-6 text-left">
                <summary className="text-xs text-slate-400 cursor-pointer hover:text-slate-600 dark:hover:text-slate-200">
                  Error details (dev only)
                </summary>
                <pre className="mt-2 text-xs text-red-500 bg-red-50 rounded-lg p-3 overflow-auto max-h-40 dark:text-red-400 dark:bg-red-500/10">
                  {this.state.error.toString()}
                  {this.state.errorInfo?.componentStack}
                </pre>
              </details>
            )}
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default ErrorBoundary;
