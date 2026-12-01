'use client';
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw, X } from 'lucide-react';
import { tr } from '../../i18n';

type Props = {
  /** Short name for logs, e.g. "code panel". */
  name: string;
  children: ReactNode;
  /** What to show instead. Defaults to a small "this part hit an error · Try again" card. */
  fallback?: ReactNode;
  /** 'modal' shows the default fallback as a dialog with a Close button (for dialogs that crash). */
  variant?: 'panel' | 'modal';
  /** Called by the Close button of the modal fallback; should unmount the dialog. */
  onClose?: () => void;
};

/**
 * Keeps an error inside one part of the page: a broken panel or dialog shows a small
 * message with "Try again" instead of taking the whole studio down with it.
 */
export class Boundary extends Component<Props, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(`[draw-as-code] the ${this.props.name} crashed`, error, info.componentStack);
  }

  retry = () => this.setState({ error: null });

  render() {
    if (!this.state.error) return this.props.children;
    if (this.props.fallback !== undefined) return this.props.fallback;
    const card = (
      <div className="m-3 grid gap-2 rounded-xl border border-amber-300/70 bg-amber-500/10 p-3 text-[12.5px]" role="alert" data-testid="boundary-fallback" data-boundary={this.props.name}>
        <div className="flex items-start gap-2 font-medium"><AlertTriangle size={15} className="mt-0.5 shrink-0 text-amber-600" /> {tr('err.panel')}</div>
        <div className="flex gap-2">
          <button className="dac-btn !h-7 text-[12px]" onClick={this.retry} data-testid="boundary-retry"><RotateCcw size={13} /> {tr('err.retry')}</button>
          {this.props.onClose && <button className="dac-btn !h-7 text-[12px]" onClick={() => { this.setState({ error: null }); this.props.onClose!(); }}><X size={13} /> {tr('common.close')}</button>}
        </div>
      </div>
    );
    if (this.props.variant !== 'modal') return card;
    return (
      <div className="dac-modal-backdrop">
        <div className="dac-modal w-[360px] max-w-[calc(100vw-16px)] text-[var(--text)]" role="dialog" aria-modal="true">{card}</div>
      </div>
    );
  }
}
