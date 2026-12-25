import { Component, type ReactNode } from 'react';
import { count } from '../lib/usage/send';
import { crashOf, uncounted } from '../lib/usage/events';

/** When a screen breaks, say so and offer a way back, instead of a blank page (NFR-006, NFR-009). */
export default class CrashScreen extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() { return { broken: true }; }
  componentDidCatch(e: unknown) { if (!uncounted(location.pathname)) count('crash', crashOf(e)); } // nothing that happens on Get help is counted (SUP-009)
  render() {
    if (!this.state.broken) return this.props.children;
    return <main className="page px bg-twilight" style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center' }}><section className="glass pass" role="alert">
      <h1 className="quiz-title">Well, that wasn't meant to happen</h1>
      <p className="res-note">This screen tripped over itself. What you've saved on this phone is still here.</p>
      <button className="btn-sunset lobby-btn" onClick={() => location.reload()}>Try again</button>
      <button className="btn-ghost lobby-btn" onClick={() => location.assign('/today')}>Back to Today</button>
    </section></main>;
  }
}
