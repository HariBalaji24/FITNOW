import { Component } from "react";

/* Catches a crash while rendering, so one bad response shows a message instead of a blank page. */
export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error, info) {
    console.error("Page crashed:", error, info.componentStack);
  }

  /* Moving to another page clears the error. */
  componentDidUpdate(prev) {
    if (this.state.failed && prev.resetKey !== this.props.resetKey) this.setState({ failed: false });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main role="alert" className="mx-auto flex min-h-[70vh] max-w-xl flex-col justify-center px-5 py-32">
        <h1 className="font-display text-5xl font-black uppercase">Something went wrong</h1>
        <p className="mt-3 text-white/70">This page hit an error. Your data is safe. Reload to try again.</p>
        <div className="mt-6 flex gap-3">
          <button
            onClick={() => window.location.reload()}
            className="rounded-md bg-gold px-6 py-3.5 text-sm font-bold uppercase tracking-wider text-ink"
          >
            Reload
          </button>
          <a href="/" className="rounded-md border border-white/30 px-6 py-3.5 text-sm font-bold uppercase tracking-wider hover:border-gold hover:text-gold">
            Home
          </a>
        </div>
      </main>
    );
  }
}
