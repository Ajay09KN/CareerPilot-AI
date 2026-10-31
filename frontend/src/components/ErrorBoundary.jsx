import { Component } from 'react';

export class ErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error) { if (import.meta.env.DEV) console.error(error); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="grid min-h-[60vh] place-items-center px-4 text-center">
        <div className="max-w-md">
          <h1 className="text-2xl font-bold text-ink">Something went wrong</h1>
          <p className="mt-2 text-sm text-muted">The page hit an unexpected error. Your data is safe. Reloading usually fixes it.</p>
          <button className="btn-primary mt-5" onClick={() => window.location.reload()}>Reload page</button>
        </div>
      </div>
    );
  }
}
