'use client';
import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Cloud, CloudOff, HardDrive, Loader2, RefreshCw, ServerCrash, Eye, Check } from 'lucide-react';
import { useCloud, projectById } from '../../cloud/store';
import { checkHealthNow, retrySaving, saveNow } from '../../cloud/controller';
import { GUEST_DIAGRAM_LIMIT } from '../../cloud/limits';
import { useLocale } from '../../store/locale';
import { useCT, errorText } from './common';

type Tone = 'ok' | 'warn' | 'bad' | 'busy' | 'muted';
const TONE: Record<Tone, string> = {
  ok: 'text-emerald-600 dark:text-emerald-400',
  warn: 'text-amber-600 dark:text-amber-400',
  bad: 'text-rose-600 dark:text-rose-400',
  busy: 'text-sky-600 dark:text-sky-400',
  muted: 'text-[var(--muted)]',
};

/**
 * Always-visible storage and connection status in the top bar.
 * Guests: "This browser n/5". Signed in: Online / Offline / Backend issues / Syncing, plus the
 * save state of the open diagram. Clicking it shows details and actions.
 */
export function CloudStatus() {
  const auth = useCloud((s) => s.auth);
  const health = useCloud((s) => s.health);
  const sync = useCloud((s) => s.sync);
  const guestCount = useCloud((s) => s.guestCount);
  const guestBlocked = useCloud((s) => s.guestBlocked);
  const active = useCloud((s) => s.active);
  const background = useCloud((s) => s.background);
  const ct = useCT();
  const locale = useLocale((s) => s.locale);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [open]);

  if (auth === 'unknown') return null;

  if (auth !== 'signed_in') {
    return (
      <span
        className={`dac-hide-phone inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border)] px-2 text-[12px] ${guestBlocked ? TONE.warn : TONE.muted}`}
        title={ct('st.browserTip', { n: guestCount, max: GUEST_DIAGRAM_LIMIT })}
        data-testid="cloud-status" data-state={guestBlocked ? 'guest-full' : 'guest'}
      >
        {guestBlocked ? <AlertTriangle size={14} /> : <HardDrive size={14} />}
        <span className="dac-label">{guestBlocked ? ct('st.browserFull') : ct('st.browser')}</span>
        <span className="tabular-nums">{guestCount}/{GUEST_DIAGRAM_LIMIT}</span>
      </span>
    );
  }

  const syncing = sync.state === 'saving' || (sync.unsynced && health === 'online' && (sync.state === 'pending' || sync.state === 'retrying'));
  // The connection label: Online only when the backend answers and nothing is waiting to sync.
  const conn: { label: string; tone: Tone; icon: React.ReactNode; state: string } =
    health === 'offline' ? { label: ct('st.offline'), tone: 'bad', icon: <CloudOff size={14} />, state: 'offline' }
    : health === 'degraded' ? { label: ct('st.degraded'), tone: 'warn', icon: <ServerCrash size={14} />, state: 'degraded' }
    : syncing ? { label: ct('st.syncing'), tone: 'busy', icon: <Loader2 size={14} className="animate-spin" />, state: 'syncing' }
    : health === 'online' ? { label: ct('st.online'), tone: 'ok', icon: <Cloud size={14} />, state: 'online' }
    : { label: ct('st.checking'), tone: 'muted', icon: <Loader2 size={14} className="animate-spin" />, state: 'unknown' };

  const save: { label: string; tone: Tone } | null =
    sync.state === 'conflict' ? { label: ct('st.conflict'), tone: 'bad' }
    : sync.state === 'error' ? { label: ct('st.error'), tone: 'bad' }
    : sync.state === 'readonly' ? { label: ct('st.readonly'), tone: 'muted' }
    : sync.state === 'saving' ? { label: ct('st.saving'), tone: 'busy' }
    : sync.unsynced && active && !active.exists ? { label: ct('st.new'), tone: 'warn' }
    : sync.unsynced ? { label: ct('st.pending'), tone: 'warn' }
    : sync.state === 'saved' ? { label: ct('st.saved'), tone: 'ok' }
    : null;

  const project = projectById(active?.projectId);
  const time = sync.lastSavedAt ? new Intl.DateTimeFormat(locale, { timeStyle: 'short' }).format(sync.lastSavedAt) : null;
  const healthText = health === 'online' ? ct('st.health.online') : health === 'offline' ? ct('st.health.offline') : health === 'degraded' ? ct('st.health.degraded') : ct('st.health.unknown');

  return (
    <div className="relative" ref={ref}>
      <button
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border)] px-2 text-[12px] hover:bg-[var(--hover)]"
        onClick={() => setOpen(!open)} aria-expanded={open} aria-label={`${conn.label}${save ? ` · ${save.label}` : ''}`}
        data-testid="cloud-status" data-state={conn.state} data-save={sync.state} data-unsynced={sync.unsynced ? '1' : '0'}
      >
        <span className={`inline-flex items-center gap-1 ${TONE[conn.tone]}`}>{conn.icon}<span className="dac-label">{conn.label}</span></span>
        {save && <span className={`dac-hide-phone ${TONE[save.tone]}`}>· {save.label}</span>}
        {background.length > 0 && <span className="rounded-full bg-amber-500/15 px-1.5 text-[10.5px] font-semibold text-amber-700 dark:text-amber-300">+{background.length}</span>}
      </button>
      {open && (
        <div className="absolute right-0 top-10 z-50 w-[300px] rounded-xl border border-[var(--border)] bg-[var(--panel)] p-3 text-[12.5px] shadow-xl" data-testid="cloud-status-panel">
          <div className="mb-1 font-semibold">{ct('st.details')}</div>
          <p className={`mb-2 ${TONE[conn.tone]}`}>{healthText}</p>
          {project && <p className="mb-1 text-[var(--muted)]">{ct('st.inProject', { name: project.name, vis: ct(project.visibility === 'public' ? 'pj.public' : 'pj.private') })}</p>}
          {save && <p className={`mb-1 ${TONE[save.tone]}`}>{save.label}{sync.state === 'error' ? `: ${errorText(ct, sync.error)}` : ''}</p>}
          {time && <p className="mb-2 flex items-center gap-1 text-[var(--muted)]"><Check size={12} /> {ct('st.savedAt', { time })}</p>}
          {(sync.state === 'readonly') && <p className="mb-2 flex items-center gap-1 text-[var(--muted)]"><Eye size={12} /> {ct('bn.readonly')}</p>}
          <div className="flex flex-wrap gap-1.5">
            {sync.unsynced && sync.state !== 'readonly' && sync.state !== 'conflict' && (
              <button className="dac-btn !h-7 text-[12px]" onClick={() => { retrySaving(); void saveNow(); }} data-testid="cloud-save-now"><RefreshCw size={12} /> {sync.state === 'error' || sync.state === 'retrying' ? ct('st.retry') : ct('st.save')}</button>
            )}
            {health !== 'online' && <button className="dac-btn !h-7 text-[12px]" onClick={checkHealthNow} data-testid="cloud-check-now"><RefreshCw size={12} /> {ct('st.retry')}</button>}
          </div>
        </div>
      )}
    </div>
  );
}
