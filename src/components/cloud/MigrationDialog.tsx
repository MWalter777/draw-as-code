'use client';
import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, CircleAlert, Download, FolderInput, Globe2, Loader2, Lock, Trash2 } from 'lucide-react';
import { tr } from '../../i18n';
import { deleteDocs, listDocs, loadDoc } from '../../store/persist';
import { cloudApi } from '../../cloud/client';
import { refreshWorkspace } from '../../cloud/controller';
import { MAX_DIAGRAM_BYTES, serializedBytes } from '../../cloud/limits';
import { useCloud, writableProjects } from '../../cloud/store';
import type { Diagram } from '../../model/types';
import { sanitizeDiagram, stableJson } from '../../cloud/sanitize';
import { codeOf, downloadDiagram, errorText, Modal, useCT, Warn } from './common';

type ItemState = 'idle' | 'copying' | 'checking' | 'ok' | 'already' | 'differs' | 'failed' | 'too_large';
interface Item { localId: string; diagram: Diagram; bytes: number; state: ItemState; error?: string }

/** The parts of a diagram that must survive the trip, in a stable form for comparison. */
export function canonical(d: Pick<Diagram, 'name' | 'direction' | 'nodes' | 'groups' | 'edges' | 'flows'>): string {
  return stableJson({ name: d.name.trim(), direction: d.direction, nodes: d.nodes, groups: d.groups, edges: d.edges, flows: d.flows });
}

/**
 * Copies diagrams from this browser into a cloud project. Each copy is written, then read
 * back and compared before it counts as done. Local originals are removed only afterwards,
 * only for verified copies, and only when the user confirms. Re-running is safe: the server
 * recognises diagrams it already received (by their local id) instead of duplicating them.
 */
export function MigrationDialog({ onClose }: { onClose: () => void }) {
  const ct = useCT();
  const ws = useCloud((s) => s.workspace);
  const [items, setItems] = useState<Item[] | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [dest, setDest] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [removed, setRemoved] = useState(false);
  /** Deleting diagrams from this browser (not moved anywhere): one id, or 'all'. */
  const [discard, setDiscard] = useState<string | null>(null);
  const [discarded, setDiscarded] = useState(0);

  const projects = useMemo(() => writableProjects(), [ws]); // eslint-disable-line react-hooks/exhaustive-deps
  const project = projects.find((p) => p.id === dest);
  const free = project ? Math.max(0, project.diagramLimit - project.diagrams.length) : 0;

  useEffect(() => {
    void (async () => {
      const metas = await listDocs();
      const loaded: Item[] = [];
      for (const m of metas) {
        const d = await loadDoc(m.id).catch(() => undefined);
        if (!d) continue;
        const bytes = serializedBytes(d);
        loaded.push({ localId: m.id, diagram: d, bytes, state: bytes > MAX_DIAGRAM_BYTES ? 'too_large' : 'idle' });
      }
      setItems(loaded);
    })();
  }, []);

  useEffect(() => {
    if (dest || !projects.length) return;
    const room = (p: (typeof projects)[number]) => p.diagrams.length < p.diagramLimit;
    setDest((projects.find((p) => p.isDefault && room(p)) ?? projects.find(room) ?? projects[0]).id);
  }, [projects, dest]);

  const patch = (localId: string, p: Partial<Item>) => setItems((list) => list?.map((it) => (it.localId === localId ? { ...it, ...p } : it)) ?? null);
  const toggle = (id: string) => setSelected((s) => {
    const n = new Set(s);
    if (n.has(id)) n.delete(id); else if (n.size < free) n.add(id);
    return n;
  });
  // Changing the destination changes the room and the visibility: ask again.
  const pickDest = (id: string) => { setDest(id); setSelected(new Set()); setConsent(false); };

  const run = async () => {
    if (!project || !items) return;
    setRunning(true);
    for (const it of items.filter((i) => selected.has(i.localId))) {
      patch(it.localId, { state: 'copying', error: undefined });
      try {
        const id = crypto.randomUUID();
        const sent = sanitizeDiagram(it.diagram, id);
        const name = sent.name;
        const res = await cloudApi.createDiagram({ id, projectId: project.id, name, content: sent, sourceLocalId: it.localId });
        patch(it.localId, { state: 'checking' });
        // Read it back and compare before treating the copy as safe.
        const { diagram } = await cloudApi.getDiagram(res.id);
        const same = canonical(sanitizeDiagram(diagram.content)) === canonical(sent);
        patch(it.localId, { state: same ? (res.created ? 'ok' : 'already') : res.created ? 'failed' : 'differs', error: same ? undefined : res.created ? 'verify' : undefined });
      } catch (e) {
        patch(it.localId, { state: 'failed', error: codeOf(e) });
      }
    }
    setRunning(false);
    setFinished(true);
    void refreshWorkspace();
  };

  const verified = items?.filter((i) => i.state === 'ok' || i.state === 'already') ?? [];
  const failed = items?.filter((i) => selected.has(i.localId) && !(i.state === 'ok' || i.state === 'already')) ?? [];
  const remove = async () => {
    await deleteDocs(verified.map((i) => i.localId));
    setRemoved(true);
    setConfirmRemove(false);
  };

  const discardNow = async () => {
    if (!items || !discard) return;
    const ids = discard === 'all' ? items.map((i) => i.localId) : [discard];
    await deleteDocs(ids);
    setItems(items.filter((i) => !ids.includes(i.localId)));
    setSelected((s) => new Set([...s].filter((id) => !ids.includes(id))));
    setDiscarded((n) => n + ids.length);
    setDiscard(null);
  };
  const discardName = discard && discard !== 'all' ? items?.find((i) => i.localId === discard)?.diagram.name ?? '' : '';

  const label = (it: Item) => {
    switch (it.state) {
      case 'copying': return <span className="flex items-center gap-1 text-sky-600"><Loader2 size={12} className="animate-spin" />{ct('mg.copying')}</span>;
      case 'checking': return <span className="flex items-center gap-1 text-sky-600"><Loader2 size={12} className="animate-spin" />{ct('mg.checking')}</span>;
      case 'ok': return <span className="flex items-center gap-1 text-emerald-600"><CheckCircle2 size={12} />{ct('mg.ok')}</span>;
      case 'already': return <span className="flex items-center gap-1 text-emerald-600"><CheckCircle2 size={12} />{ct('mg.already')}</span>;
      case 'differs': return <span className="text-amber-700 dark:text-amber-300">{ct('mg.differs')}</span>;
      case 'failed': return <span className="flex items-center gap-1 text-rose-600"><CircleAlert size={12} />{ct('mg.failed', { reason: it.error === 'verify' ? ct('err.invalid') : errorText(ct, it.error) })}</span>;
      case 'too_large': return <span className="text-amber-700 dark:text-amber-300">{ct('mg.tooLarge')}</span>;
      default: return null;
    }
  };

  const needsConsent = project?.visibility === 'public';
  const canRun = !!project && selected.size > 0 && selected.size <= free && (!needsConsent || consent) && !running;

  return (
    <Modal title={ct('mg.title')} onClose={() => { if (!running) onClose(); }} width={560} testId="migrate-dialog" icon={<FolderInput size={18} className="text-[var(--accent)]" />}>
      <p className="mb-3 text-[13px] leading-relaxed text-[var(--muted)]">{ct('mg.body')}</p>
      {discarded > 0 && <p className="mb-2 text-[12.5px] text-emerald-700 dark:text-emerald-400" role="status" data-testid="migrate-discarded">{ct('mg.deleted', { n: discarded })}</p>}
      {discard && (
        <Modal title={discard === 'all' ? ct('mg.deleteAll', { n: items?.length ?? 0 }) : ct('mg.deleteOne')} onClose={() => setDiscard(null)} width={420} testId="migrate-delete-dialog" icon={<Trash2 size={18} className="text-rose-600" />}>
          <p className="mb-4 text-[13.5px] leading-relaxed">{discard === 'all' ? ct('mg.deleteAllConfirm', { n: items?.length ?? 0 }) : ct('mg.deleteOneConfirm', { name: discardName })}</p>
          <div className="flex justify-end gap-2">
            <button className="dac-btn h-10" onClick={() => setDiscard(null)}>{tr('common.cancel')}</button>
            <button className="dac-btn h-10 !border-rose-500 !bg-rose-600 !text-white" onClick={() => void discardNow()} data-testid="migrate-delete-yes"><Trash2 size={14} /> {tr('common.delete')}</button>
          </div>
        </Modal>
      )}
      {!items ? <Loader2 className="animate-spin" /> : items.length === 0 ? <p className="text-[13px]">{ct('mg.none')}</p> : (
        <>
          {!finished && (
            <div className="mb-3 grid gap-1.5">
              <label className="text-[12px] font-semibold" htmlFor="mg-dest">{ct('mg.dest')}</label>
              <select id="mg-dest" className="dac-input h-9" value={dest ?? ''} onChange={(e) => pickDest(e.target.value)} disabled={running} data-testid="migrate-dest">
                {projects.map((p) => <option key={p.id} value={p.id}>{p.name} · {ct(p.visibility === 'public' ? 'pj.public' : 'pj.private')} · {ct('mg.slots', { free: Math.max(0, p.diagramLimit - p.diagrams.length), max: p.diagramLimit })}</option>)}
              </select>
              {project && (needsConsent
                ? <Warn tone="rose" testId="migrate-public-warning"><span className="flex items-start gap-1.5"><Globe2 size={14} className="mt-0.5 shrink-0" /><span>{ct('mg.publicWarn', { name: project.name })}</span></span></Warn>
                : <Warn tone="sky"><span className="flex items-start gap-1.5"><Lock size={14} className="mt-0.5 shrink-0" /><span>{ct('mg.privateNote', { name: project.name })}</span></span></Warn>)}
              {project && free === 0 && <Warn>{ct('mg.noRoom')}</Warn>}
            </div>
          )}
          <ul className="mb-3 grid gap-1.5" data-testid="migrate-list">
            {items.map((it) => (
              <li key={it.localId} className="flex items-center gap-2 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[12.5px]" data-testid="migrate-item" data-state={it.state}>
                {!finished && <input type="checkbox" className="h-4 w-4 accent-[var(--accent)]" checked={selected.has(it.localId)} disabled={running || it.state === 'too_large' || (!selected.has(it.localId) && selected.size >= free)} onChange={() => toggle(it.localId)} aria-label={it.diagram.name} data-testid="migrate-check" />}
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{it.diagram.name}</span>
                  <span className="block text-[11px]">{label(it)}</span>
                </span>
                <button className="dac-icon-btn !h-7 !w-7" title={ct('gl.download')} aria-label={`${ct('gl.download')}: ${it.diagram.name}`} onClick={() => downloadDiagram(it.diagram)}><Download size={13} /></button>
                {!running && <button className="dac-icon-btn !h-7 !w-7 hover:!text-rose-600" title={ct('mg.deleteOne')} aria-label={`${ct('mg.deleteOne')}: ${it.diagram.name}`} onClick={() => setDiscard(it.localId)} data-testid="migrate-delete"><Trash2 size={13} /></button>}
              </li>
            ))}
          </ul>
          {!finished && selected.size >= free && free > 0 && <p className="mb-2 text-[11.5px] text-[var(--muted)]">{ct('mg.full', { free })}</p>}
          {!finished && items.length > free && <p className="mb-2 text-[11.5px] text-[var(--muted)]" data-testid="migrate-over">{ct('mg.over', { n: items.length, free })}</p>}
          {!running && items.length > 0 && (
            <button className="dac-btn mb-3 !h-8 text-[12px] hover:!text-rose-600" onClick={() => setDiscard('all')} data-testid="migrate-delete-all"><Trash2 size={13} /> {ct('mg.deleteAll', { n: items.length })}</button>
          )}
          {!finished && needsConsent && (
            <label className="mb-3 flex cursor-pointer items-start gap-2 text-[12.5px] font-medium">
              <input type="checkbox" className="mt-0.5 h-4 w-4 accent-rose-600" checked={consent} onChange={(e) => setConsent(e.target.checked)} data-testid="migrate-consent" />
              {ct('mg.consent')}
            </label>
          )}
          {!finished ? (
            <button className="dac-btn dac-btn-primary" disabled={!canRun} onClick={() => void run()} data-testid="migrate-run">{running ? <Loader2 size={14} className="animate-spin" /> : null} {ct('mg.move', { n: selected.size })}</button>
          ) : (
            <div className="grid gap-2">
              <p className="text-[13px]" data-testid="migrate-summary">{ct('mg.summary', { ok: verified.length, failed: failed.length })}</p>
              {verified.length > 0 && !removed && (confirmRemove ? (
                <Warn tone="rose">
                  {ct('mg.removeConfirm', { n: verified.length })}
                  <span className="mt-2 flex gap-1.5">
                    <button className="dac-btn !h-7 !border-rose-500 !bg-rose-600 !text-white" onClick={() => void remove()} data-testid="migrate-remove-yes">{ct('mg.remove', { n: verified.length })}</button>
                    <button className="dac-btn !h-7" onClick={() => setConfirmRemove(false)}>{ct('mg.keepHere')}</button>
                  </span>
                </Warn>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <button className="dac-btn" onClick={() => setConfirmRemove(true)} data-testid="migrate-remove">{ct('mg.remove', { n: verified.length })}</button>
                  <button className="dac-btn" onClick={onClose}>{ct('mg.keepHere')}</button>
                </div>
              ))}
              {removed && <p className="text-[12.5px] text-emerald-600" data-testid="migrate-removed">{ct('mg.removed')}</p>}
              <button className="dac-btn justify-self-start" onClick={onClose}>OK</button>
            </div>
          )}
        </>
      )}
    </Modal>
  );
}
