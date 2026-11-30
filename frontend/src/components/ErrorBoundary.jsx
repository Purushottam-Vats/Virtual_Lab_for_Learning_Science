import { Component } from 'react';
import { tr } from '../translations';

// Stops a crash inside one simulation from blanking the whole page.
export default class ErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error) { if (import.meta.env?.MODE !== 'test') console.error('[simulation]', error); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div role="alert" className="rounded-xl bg-red-50 px-4 py-6 text-sm text-red-700">
        <p className="font-semibold">{tr('sim.crash', 'This simulation ran into a problem.')}</p>
        <p className="mt-1">{tr('sim.crashHelp', 'Your recorded observations are safe. Try resetting the simulation.')}</p>
        <button type="button" className="btn-secondary mt-3" onClick={() => { this.setState({ error: null }); this.props.onReset?.(); }}>{tr('ws.reset', 'Reset simulation')}</button>
      </div>
    );
  }
}
