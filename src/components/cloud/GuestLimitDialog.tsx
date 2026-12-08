'use client';
import { useEffect, useMemo, useState } from 'react';
import { Download, HardDrive, LogIn } from 'lucide-react';
import { deleteDocs, listDocs, loadDoc, type DocMeta } from '../../store/persist';
import { guestPersist, refreshGuestCount } from '../../cloud/controller';
import { GUEST_DIAGRAM_LIMIT } from '../../cloud/limits';
import { useCloud } from '../../cloud/store';
import { useStore } from '../../store/diagram';
import { useLocale } from '../../store/locale';
import { downloadDiagram, Modal, useCT, Warn } from './common';

const CURRENT = '__current__';

/**
 * Guests can keep GUEST_DIAGRAM_LIMIT diagrams in this browser. When they start one more,
 * they choose which to keep. Nothing is deleted unless they tick the confirmation and press
 * the delete button; closing the dialog deletes nothing (the open diagram just stays unsaved).
 */
export function GuestLimitDialog({ onClose }: { onClose: () => void }) {
  const ct = useCT();
  const locale = useLocale((s) => s.locale);
  const cloudOn = useCloud((s) => s.auth) === 'guest';
  const set = useCloud((s) => s.set);
  const current = useStore((s) => s.diagram);
  const [docs, setDocs] = useState<DocMeta[] | null>(null);
  const [keep, setKeep] = useState<Set<string>>(new Set());
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const fmt = useMemo(() => new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' }), [locale]);

  useEffect(() => {
    void listDocs().then((d) => {
      setDocs(d);
      const currentSaved = d.some((m) => m.id === current.id);
      // Start with the open diagram and the most recent ones checked.
      const initial = currentSaved ? d.slice(0, GUEST_DIAGRAM_LIMIT).map((m) => m.id) : [CURRENT, ...d.slice(0, GUEST_DIAGRAM_LIMIT - 1).map((m) => m.id)];
      setKeep(new Set(initial));
    });
    // Only on open: later edits to the canvas must not reset the user's choices.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!docs) return null;
  const currentSaved = docs.some((m) => m.id === current.id);
  const rows: { id: string; name: string; sub: string }[] = [
    ...(currentSaved ? [] : [{ id: CURRENT, name: current.name, sub: ct('gl.current') }]),
    ...docs.map((m) => ({ id: m.id, name: m.name, sub: fmt.format(m.updatedAt) })),
  ];
  const removed = docs.filter((m) => !keep.has(m.id));
  const toggle = (id: string) => setKeep((k) => {
    const n = new Set(k);
    if (n.has(id)) n.delete(id); else if (n.size < GUEST_DIAGRAM_LIMIT) n.add(id);
    setConfirmed(false);
    return n;
  });
  const keepFirst = () => { setKeep(new Set(rows.slice(0, GUEST_DIAGRAM_LIMIT).map((r) => r.id))); setConfirmed(false); };
  const keepNone = () => { setKeep(new Set()); setConfirmed(false); };
  const download = async (id: string) => {
    if (id === CURRENT) return downloadDiagram(current);
    const d = await loadDoc(id);
    if (d) downloadDiagram(d);
  };
  const apply = async () => {
    setBusy(true);
    await deleteDocs(removed.map((m) => m.id));
    if (keep.has(CURRENT)) await guestPersist(useStore.getState().diagram, 'load');
    await refreshGuestCount();
    setDone(ct('gl.done', { n: removed.length }));
    setBusy(false);
  };
  const cancel = () => {
    if (!done) useStore.getState().toast(ct('gl.cancelled'), 'info');
    onClose();
  };

  return (
    <Modal title={ct('gl.title', { max: GUEST_DIAGRAM_LIMIT })} onClose={cancel} width={520} testId="guest-limit-dialog" icon={<HardDrive size={18} className="text-[var(--accent)]" />}>
      {done ? (
        <>
          <p className="mb-4 text-[13.5px]" data-testid="guest-limit-done">{done}</p>
          <button className="dac-btn dac-btn-primary" onClick={onClose}>OK</button>
        </>
      ) : (
        <>
          <p className="mb-3 text-[13px] leading-relaxed text-[var(--muted)]">{ct('gl.body', { max: GUEST_DIAGRAM_LIMIT })}</p>
          <div className="mb-2 flex flex-wrap gap-1.5">
            <button className="dac-btn !h-8 text-[12px]" onClick={keepFirst} data-testid="guest-keep-first">{ct('gl.keepFirst', { max: GUEST_DIAGRAM_LIMIT })}</button>
            <button className="dac-btn !h-8 text-[12px] hover:!text-rose-600" onClick={keepNone} data-testid="guest-keep-none">{ct('gl.removeAll')}</button>
          </div>
          <ul className="mb-3 grid gap-1.5" data-testid="guest-limit-list">
            {rows.map((r) => {
              const on = keep.has(r.id);
              return (
                <li key={r.id} className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[12.5px] ${on ? 'border-[var(--accent)]' : 'border-rose-300 bg-rose-500/5'}`}>
                  <input type="checkbox" className="h-4 w-4 accent-[var(--accent)]" checked={on} onChange={() => toggle(r.id)} disabled={!on && keep.size >= GUEST_DIAGRAM_LIMIT} aria-label={`${ct('gl.keep')}: ${r.name}`} data-testid="guest-keep" data-id={r.id} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{r.name}</span>
                    <span className="block text-[11px] text-[var(--muted)]">{r.sub}</span>
                  </span>
                  <button className="dac-btn !h-7 !px-2 text-[11.5px]" onClick={() => void download(r.id)} title={ct('gl.download')}><Download size={12} /> <span className="dac-hide-phone">{ct('gl.download')}</span></button>
                </li>
              );
            })}
          </ul>
          <p className="mb-2 text-[11.5px] text-[var(--muted)]">{ct('gl.pickMax', { max: GUEST_DIAGRAM_LIMIT })}</p>
          {removed.length > 0 && (
            <div className="mb-3 grid gap-2">
              <Warn tone="rose" testId="guest-limit-removed">
                <b>{ct('gl.willDelete')}</b> {removed.map((m) => `“${m.name}”`).join(', ')}
              </Warn>
              <button className="dac-btn justify-self-start" onClick={() => { for (const m of removed) void download(m.id); }}><Download size={13} /> {ct('gl.downloadAll')}</button>
              <label className="flex cursor-pointer items-start gap-2 text-[12.5px]">
                <input type="checkbox" className="mt-0.5 h-4 w-4 accent-rose-600" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} data-testid="guest-limit-confirm" />
                {ct('gl.confirm', { n: removed.length })}
              </label>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <button className="dac-btn !border-rose-500 !bg-rose-600 !text-white disabled:opacity-50" disabled={busy || removed.length === 0 || !confirmed} onClick={() => void apply()} data-testid="guest-limit-apply">
              {ct('gl.apply', { n: removed.length, k: keep.size })}
            </button>
            <button className="dac-btn" onClick={cancel} data-testid="guest-limit-cancel">{ct('gl.cancel')}</button>
            {cloudOn && <button className="dac-btn ml-auto" onClick={() => set({ dialog: { kind: 'signin' } })}><LogIn size={13} /> {ct('acc.signIn')}</button>}
          </div>
        </>
      )}
    </Modal>
  );
}
