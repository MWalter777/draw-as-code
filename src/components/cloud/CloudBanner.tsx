'use client';
import { useState } from 'react';
import { AlertTriangle, CloudOff, Download, Eye, GitMerge, ServerCrash } from 'lucide-react';
import { useCloud } from '../../cloud/store';
import { openCloudDiagram, resolveConflict, retrySaving, saveAsCopy } from '../../cloud/controller';
import { useStore } from '../../store/diagram';
import { downloadDiagram, errorText, useCT } from './common';

/**
 * One line under the top bar, only when something needs attention: unsaved changes while
 * offline, a conflict, a save that needs the user, view-only mode, or diagrams still saving
 * in the background. Nothing is shown while everything saves normally.
 */
export function CloudBanner() {
  const auth = useCloud((s) => s.auth);
  const health = useCloud((s) => s.health);
  const sync = useCloud((s) => s.sync);
  const background = useCloud((s) => s.background);
  const set = useCloud((s) => s.set);
  const ct = useCT();
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  if (auth !== 'signed_in') return null;

  const mine = () => downloadDiagram(useStore.getState().diagram);
  const bar = (tone: string, icon: React.ReactNode, text: string, actions: React.ReactNode, testId: string) => (
    <div className={`flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b px-3 py-2 text-[12.5px] ${tone}`} role="status" aria-live="polite" data-testid={testId}>
      <span className="flex min-w-0 flex-1 items-start gap-2">{icon}<span>{text}</span></span>
      <span className="flex flex-wrap gap-1.5">{actions}</span>
    </div>
  );
  const amber = 'border-amber-300 bg-amber-50 text-amber-900 dark:bg-amber-500/10 dark:text-amber-100';
  const rose = 'border-rose-300 bg-rose-50 text-rose-900 dark:bg-rose-500/10 dark:text-rose-100';
  const sky = 'border-sky-300 bg-sky-50 text-sky-900 dark:bg-sky-500/10 dark:text-sky-100';
  const btn = 'dac-btn !h-7 !bg-[var(--panel)] text-[12px]';

  if (sync.state === 'conflict') {
    return bar(rose, <GitMerge size={15} className="mt-0.5 shrink-0" />, ct('bn.conflict'), confirmDiscard ? (
      <>
        <span className="self-center font-medium">{ct('bn.takeTheirsConfirm')}</span>
        <button className={btn} onClick={() => { setConfirmDiscard(false); void resolveConflict('discard'); }} data-testid="conflict-discard-yes">{ct('bn.takeTheirs')}</button>
        <button className={btn} onClick={() => setConfirmDiscard(false)}>✕</button>
      </>
    ) : (
      <>
        <button className={btn} onClick={() => void resolveConflict('overwrite')} data-testid="conflict-keep-mine">{ct('bn.keepMine')}</button>
        <button className={btn} onClick={() => setConfirmDiscard(true)} data-testid="conflict-take-theirs">{ct('bn.takeTheirs')}</button>
        <button className={btn} onClick={() => void resolveConflict('copy')} data-testid="conflict-copy">{ct('bn.copy')}</button>
        <button className={btn} onClick={mine}><Download size={12} /> {ct('bn.download')}</button>
      </>
    ), 'banner-conflict');
  }

  if (sync.state === 'error') {
    const code = sync.error;
    return bar(rose, <AlertTriangle size={15} className="mt-0.5 shrink-0" />, errorText(ct, code), (
      <>
        {code === 'diagram_limit' && <button className={btn} onClick={() => set({ dialog: { kind: 'move', reason: 'full' } })} data-testid="banner-choose-project">{ct('act.chooseProject')}</button>}
        {code === 'terms_required' && <button className={btn} onClick={() => set({ dialog: { kind: 'terms' } })}>{ct('act.reviewTerms')}</button>}
        {(code === 'not_found' || code === 'forbidden') && <button className={btn} onClick={() => saveAsCopy()}>{ct('bn.saveCopy')}</button>}
        {code !== 'unauthenticated' && code !== 'too_large' && <button className={btn} onClick={retrySaving}>{ct('st.retry')}</button>}
        <button className={btn} onClick={mine}><Download size={12} /> {ct('bn.download')}</button>
      </>
    ), 'banner-error');
  }

  if (sync.unsynced && (health === 'offline' || health === 'degraded')) {
    return bar(amber, health === 'offline' ? <CloudOff size={15} className="mt-0.5 shrink-0" /> : <ServerCrash size={15} className="mt-0.5 shrink-0" />,
      health === 'offline' ? ct('bn.offline') : ct('bn.degraded'),
      <button className={btn} onClick={mine}><Download size={12} /> {ct('bn.download')}</button>, 'banner-offline');
  }

  if (sync.state === 'readonly') {
    return bar(sky, <Eye size={15} className="mt-0.5 shrink-0" />, ct('bn.readonly'),
      <button className={btn} onClick={() => saveAsCopy()} data-testid="banner-save-copy">{ct('bn.saveCopy')}</button>, 'banner-readonly');
  }

  const stuck = background.filter((b) => b.status.state === 'conflict' || b.status.state === 'error' || b.status.state === 'retrying');
  if (stuck.length) {
    const b = stuck[0];
    const state = b.status.state === 'conflict' ? ct('st.conflict') : b.status.state === 'error' ? errorText(ct, b.status.error) : ct('st.pending');
    return bar(amber, <AlertTriangle size={15} className="mt-0.5 shrink-0" />, ct('bn.background', { name: b.name, state }),
      <button className={btn} onClick={() => void openCloudDiagram(b.id)}>{ct('bn.open')}</button>, 'banner-background');
  }

  if (health === 'offline' || health === 'degraded') {
    return bar(amber, <CloudOff size={15} className="mt-0.5 shrink-0" />, health === 'offline' ? ct('bn.offlineClean') : ct('st.health.degraded'), null, 'banner-offline-clean');
  }
  return null;
}
