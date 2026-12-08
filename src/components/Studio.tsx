'use client';

import { useEffect, useRef, useState } from 'react';
import { ReactFlowProvider, useReactFlow } from '@xyflow/react';
import { Info, Upload, X } from 'lucide-react';
import { isLocale, shapeTitle, templateText, tr } from '../i18n';
import { useLocale, useT } from '../store/locale';
import { useStore } from '../store/diagram';
import { lastDocId, listDocs, loadDoc } from '../store/persist';
import { loadTemplate } from '../library/load';
import { TEMPLATES } from '../library/templates';
import { emptyDiagram, uid } from '../model/types';
import { bootCloud, editorChanged, guestPersist, openCloudDiagram, saveNow, startCloudRuntime } from '../cloud/controller';
import { cloudApi } from '../cloud/client';
import { useCloud } from '../cloud/store';
import { cloudText } from '../i18n/cloud';
import { CloudBanner } from './cloud/CloudBanner';
import { CloudDialogs } from './cloud/CloudDialogs';
import { decodeShare, shareFromHash } from '../io/share';
import { trackEvent } from '../analytics/events';
import { diagramSize, installStudioTracking } from '../analytics/studio';
import { copySelection, deleteSelection, duplicateSelection, paste } from '../store/actions';
import { Canvas } from '../canvas/Canvas';
import { TopBar, useImportFile } from './TopBar';
import { Library } from './Library';
import { Inspector } from './Inspector';
import { FlowPanel } from './FlowPanel';
import { PlaybackBar, toggleFollow, togglePlay } from './PlaybackBar';
import dynamic from 'next/dynamic';

// Heavy parts load on first use, so the canvas appears quickly.
const CodePanel = dynamic(() => import('./CodePanel').then((m) => m.CodePanel), {
  ssr: false,
  loading: () => <div className="p-4 text-[12px] text-[var(--muted)]">{tr('common.loadingEditor')}</div>,
});
const ExportDialog = dynamic(() => import('./ExportDialog').then((m) => m.ExportDialog), { ssr: false });
const CommandPalette = dynamic(() => import('./CommandPalette').then((m) => m.CommandPalette), { ssr: false });
const AiDialog = dynamic(() => import('./AiDialog').then((m) => m.AiDialog), { ssr: false });
const RepoDialog = dynamic(() => import('./RepoDialog').then((m) => m.RepoDialog), { ssr: false });
import { Toasts } from './Toasts';
import { SupportDialog, SupportNudge } from './SupportDialog';
import { FeedbackDialog } from './FeedbackDialog';
import { Boundary } from './errors/Boundary';
import { Tour } from './Tour';
import { usePlayback } from '../store/playback';
import { useNarrow } from './useNarrow';

export function Studio() {
  return (
    <ReactFlowProvider>
      <StudioInner />
    </ReactFlowProvider>
  );
}

function isTyping(e: KeyboardEvent) {
  const t = e.target as HTMLElement | null;
  return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable || !!t.closest('.cm-editor'));
}

function StudioInner() {
  const theme = useStore((s) => s.theme);
  const codeOpen = useStore((s) => s.codeOpen);
  const rightTab = useStore((s) => s.rightTab);
  const set = useStore((s) => s.set);
  const narrow = useNarrow();
  const tt = useT();
  useLocale((s) => s.locale); // re-render the whole studio (and canvas subtitles) on language change
  const exportOpen = useStore((s) => s.exportOpen);
  const paletteOpen = useStore((s) => s.paletteOpen);
  const aiOpen = useStore((s) => s.aiOpen);
  const repoOpen = useStore((s) => s.repoOpen);
  const leftOpen = useStore((s) => s.leftOpen);
  const rightOpen = useStore((s) => s.rightOpen);
  const [ready, setReady] = useState(false);
  const [dragging, setDragging] = useState(false);
  const rf = useReactFlow();
  const importFile = useImportFile();
  const dragDepth = useRef(0);
  const booted = useRef(false);

  // Theme class on <html> (Tailwind dark variant + CSS tokens).
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => installStudioTracking(), []);

  // Initial document: a share link if present, else the last opened, else the flagship template.
  useEffect(() => {
    // Run once: Strict Mode mounts effects twice, and a second run would load the last
    // document over a shared one (the share fragment is already gone by then).
    if (booted.current) return;
    booted.current = true;
    (async () => {
      // ?lang=es (links from the Spanish landing page) switches the studio language.
      const lang = new URLSearchParams(location.search).get('lang');
      if (isLocale(lang)) useLocale.getState().setLocale(lang);
      // Guest or signed in: decides where diagrams are kept before anything is opened.
      const mode = await bootCloud();
      if (mode === 'signed_in') useStore.getState().set({ leftTab: 'docs' });
      const ct = (k: Parameters<typeof cloudText>[1]) => cloudText(useLocale.getState().locale, k);
      {
        const q = new URLSearchParams(location.search);
        const flags = ['signed_in', 'linked', 'account_deleted', 'auth_error'];
        if (flags.some((f) => q.has(f))) {
          if (q.has('auth_error')) useStore.getState().toast(ct('acc.failed'), 'error');
          if (q.has('account_deleted')) useStore.getState().toast(ct('acc.deleted'), 'success');
          if (q.has('linked') && mode === 'signed_in') useStore.getState().toast(ct('acc.linkedOk'), 'success');
          if (q.has('signed_in') && mode === 'signed_in') {
            useStore.getState().toast(ct('acc.welcome'), 'success');
            // Offer to move this browser's diagrams (the terms dialog comes first if pending).
            if ((await listDocs()).length && !useCloud.getState().dialog) useCloud.getState().set({ dialog: { kind: 'migrate' } });
          }
          for (const f of flags) q.delete(f);
          history.replaceState(null, '', location.pathname + (q.size ? `?${q}` : '') + location.hash);
        }
        // /app?project=<id>: show that project in the panel (e.g. after accepting an invitation).
        const project = q.get('project');
        if (project && mode === 'signed_in') {
          useCloud.getState().set({ projectId: project });
          useStore.getState().set({ leftTab: 'docs' });
        }
        // /app?d=<id>: a cloud diagram. Signed in: open it (saving follows your role). Guest: open a copy.
        const did = q.get('d');
        if (did) {
          q.delete('d');
          q.delete('project');
          history.replaceState(null, '', location.pathname + (q.size ? `?${q}` : ''));
          try {
            if (mode === 'signed_in') await openCloudDiagram(did);
            else {
              const { diagram } = await cloudApi.getDiagram(did);
              useStore.getState().load({ ...diagram.content, id: uid() });
            }
            trackEvent('editor_opened', { source: 'cloud_link', ...diagramSize() });
            setReady(true);
            return;
          } catch {
            // Private (or deleted) diagram: the server answers as if it did not exist. Show a
            // blank canvas, never another diagram that could be mistaken for the private one.
            // Guests are offered sign-in, which comes back to this same link.
            useStore.getState().toast(ct(mode === 'signed_in' ? 'err.privateLink' : 'err.privateLinkGuest'), 'error');
            if (mode === 'guest') useCloud.getState().set({ dialog: { kind: 'signin', next: `/app?d=${encodeURIComponent(did)}` } });
            useStore.getState().load({ ...emptyDiagram(), name: ct('err.privateTitle') });
            trackEvent('editor_opened', { source: 'cloud_link_blocked' });
            setReady(true);
            return;
          }
        }
      }
      const shared = shareFromHash(location.hash);
      if (shared) {
        // Drop the fragment so a reload doesn't re-import over later edits.
        history.replaceState(null, '', location.pathname + location.search);
        try {
          const d = await decodeShare(shared);
          useStore.getState().load(d);
          useStore.getState().set({ activeFlowId: d.flows[0]?.id });
          useStore.getState().toast(tr('toast.sharedOpened', { name: d.name }), 'success');
          trackEvent('editor_opened', { source: 'shared_link', ...diagramSize() });
          trackEvent('shared_diagram_opened', diagramSize());
          setReady(true);
          return;
        } catch (e) {
          useStore.getState().toast((e as Error).message, 'error');
          trackEvent('diagram_import_failed', { source: 'shared_link', error_type: 'invalid_link' });
        }
      }
      // /app?template=<id> (links from the landing page) opens a template.
      const params = new URLSearchParams(location.search);
      const tpl = params.get('template');
      if (tpl && TEMPLATES.some((t) => t.id === tpl)) {
        history.replaceState(null, '', location.pathname);
        const d = await loadTemplate(tpl);
        d.name = templateText(TEMPLATES.find((x) => x.id === tpl)!).name;
        useStore.getState().load(d);
        useStore.getState().set({ activeFlowId: d.flows[0]?.id });
        useStore.getState().toast(tr('toast.templateOpened', { name: d.name }), 'success');
        trackEvent('editor_opened', { source: 'template_link', template_id: tpl });
        trackEvent('diagram_template_selected', { template_id: tpl, template_category: TEMPLATES.find((t) => t.id === tpl)?.category, section: 'website' });
        trackEvent('diagram_created', { source: 'template', template_id: tpl });
        setReady(true);
        return;
      }
      if (params.get('new') === '1') {
        history.replaceState(null, '', location.pathname);
        useStore.getState().load(emptyDiagram());
        trackEvent('editor_opened', { source: 'blank_link' });
        trackEvent('diagram_created', { source: 'blank' });
        setReady(true);
        return;
      }
      if (mode === 'signed_in') {
        // Signed in: reopen the most recently changed cloud diagram (nothing is read from browser storage).
        const recent = (useCloud.getState().workspace?.projects ?? []).flatMap((p) => p.diagrams).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
        if (recent) {
          try {
            await openCloudDiagram(recent.id);
            trackEvent('editor_opened', { source: 'resume', ...diagramSize() });
            setReady(true);
            return;
          } catch { /* offline: start from a template in memory */ }
        }
        useStore.getState().load(await loadTemplate('microservices'));
        trackEvent('editor_opened', { source: 'first_visit', ...diagramSize() });
        setReady(true);
        return;
      }
      const id = await lastDocId();
      const saved = id ? await loadDoc(id).catch(() => undefined) : undefined;
      useStore.getState().load(saved ?? (await loadTemplate('microservices')));
      trackEvent('editor_opened', { source: saved ? 'resume' : 'first_visit', ...diagramSize() });
      setReady(true);
    })();
  }, [rf]);

  // Autosave. Signed in: every change goes to the cloud sync engine (it debounces, keeps
  // unsaved changes in memory only, retries and detects conflicts). Guest: this browser,
  // debounced, within the guest limit.
  useEffect(() => {
    if (!ready) return;
    let t: number | undefined;
    let edited = false;
    const unsub = useStore.subscribe((s, prev) => {
      if (s.diagram === prev.diagram) return;
      if (useCloud.getState().auth === 'signed_in') { editorChanged(s.diagram, s.origin); return; }
      if (s.origin !== 'load') edited = true;
      window.clearTimeout(t);
      t = window.setTimeout(() => {
        const how = edited ? 'edit' : 'load';
        edited = false;
        guestPersist(useStore.getState().diagram, how).catch(() => {});
      }, 500);
    });
    const s = useStore.getState();
    if (useCloud.getState().auth === 'signed_in') editorChanged(s.diagram, 'load');
    else guestPersist(s.diagram, 'load').catch(() => {});
    const stop = startCloudRuntime();
    return () => { unsub(); window.clearTimeout(t); stop(); };
  }, [ready]);

  // Keyboard shortcuts.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = useStore.getState();
      const mod = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();
      if (mod && k === 'k') { e.preventDefault(); s.set({ paletteOpen: !s.paletteOpen }); return; }
      if (mod && k === 'e') { e.preventDefault(); s.set({ exportOpen: true }); return; }
      if (mod && k === 'i') { e.preventDefault(); s.set({ aiOpen: true }); return; }
      if (mod && k === '/') { e.preventDefault(); s.set({ codeOpen: !s.codeOpen }); return; }
      if (mod && k === 's') {
        e.preventDefault();
        void saveNow().then((r) => { if (r === 'saved') s.toast(tr('toast.saved'), 'success'); }).catch(() => {});
        return;
      }
      if (isTyping(e)) return;
      if (mod && k === 'z' && !e.shiftKey) { e.preventDefault(); s.undo(); return; }
      if ((mod && k === 'y') || (mod && k === 'z' && e.shiftKey)) { e.preventDefault(); s.redo(); return; }
      if (mod && k === 'd') { e.preventDefault(); duplicateSelection(); return; }
      if (mod && k === 'c') { copySelection(); return; }
      if (mod && k === 'v') { paste(); return; }
      if (mod && k === 'a') { e.preventDefault(); s.select({ nodes: s.diagram.nodes.map((n) => n.id) }); return; }
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); deleteSelection(); return; }
      if (e.key === ' ') { e.preventDefault(); togglePlay(); return; }
      if (e.key === 'Escape') { s.select({}); s.set({ recording: false }); usePlayback.getState().set({ playing: false }); return; }
      if (k === 'f' && !mod) { rf.fitView({ padding: 0.15, duration: 400 }); return; }
      if (k === 'c' && !mod) { toggleFollow(() => rf.fitView({ padding: 0.15, duration: 600, maxZoom: 1.2 })); return; }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [rf]);

  // Drop a file anywhere to import it.
  const hasFiles = (e: React.DragEvent) => e.dataTransfer.types.includes('Files');

  return (
    <div
      className="dac-studio flex h-[100dvh] flex-col bg-[var(--bg)] text-[var(--text)]"
      onDragEnter={(e) => { if (hasFiles(e)) { dragDepth.current++; setDragging(true); } }}
      onDragLeave={(e) => { if (hasFiles(e) && --dragDepth.current <= 0) { dragDepth.current = 0; setDragging(false); } }}
      onDragOver={(e) => { if (hasFiles(e)) e.preventDefault(); }}
      onDrop={(e) => {
        if (!hasFiles(e)) return;
        e.preventDefault();
        dragDepth.current = 0;
        setDragging(false);
        const f = e.dataTransfer.files[0];
        if (f) importFile(f);
      }}
    >
      <Boundary name="top bar"><TopBar /></Boundary>
      <Boundary name="cloud banner" fallback={null}><CloudBanner /></Boundary>
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* On narrow screens the side panels are drawers over the canvas. */}
        {narrow && (leftOpen || rightOpen || codeOpen) && (
          <div className="dac-backdrop" onClick={() => set({ leftOpen: false, rightOpen: false, codeOpen: false })} data-testid="drawer-backdrop" />
        )}
        {(!narrow || leftOpen) && (
          <aside className={narrow ? 'dac-drawer dac-drawer-left' : 'w-[248px] shrink-0 border-r border-[var(--border)] bg-[var(--panel)]'} data-testid="library-panel">
            <Boundary name="library"><Library /></Boundary>
          </aside>
        )}
        <main className="relative min-w-0 flex-1">
          <StudioHeading />
          <Boundary name="canvas"><Canvas /></Boundary>
          {narrow && !rightOpen && <SelectionChip />}
          <Boundary name="playback bar" fallback={null}><PlaybackBar /></Boundary>
        </main>
        {codeOpen && (
          <section className={narrow ? 'dac-drawer dac-drawer-code' : 'w-[380px] shrink-0 border-l border-[var(--border)] bg-[var(--panel)] max-[1180px]:w-[320px]'}>
            <Boundary name="code panel"><CodePanel /></Boundary>
          </section>
        )}
        {(!narrow || rightOpen) && (
        <aside className={narrow ? 'dac-drawer dac-drawer-right flex flex-col' : 'flex w-[284px] shrink-0 flex-col border-l border-[var(--border)] bg-[var(--panel)]'} data-testid="details-panel">
          <div className="flex gap-1 border-b border-[var(--border)] p-2">
            {(['inspect', 'flows'] as const).map((t) => (
              <button
                key={t}
                onClick={() => set({ rightTab: t })}
                data-testid={`tab-${t}`}
                className={`flex-1 rounded-lg px-2 py-1.5 text-[12px] font-medium transition ${rightTab === t ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : 'text-[var(--muted)] hover:bg-[var(--hover)]'}`}
              >
                {t === 'inspect' ? tt('studio.inspector') : tt('studio.flows')}
              </button>
            ))}
            {narrow && <button className="dac-icon-btn" onClick={() => set({ rightOpen: false })} aria-label={tt('studio.closeDetails')} data-testid="close-details"><X size={16} /></button>}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto"><Boundary key={rightTab} name={rightTab === 'inspect' ? 'inspector' : 'flow panel'}>{rightTab === 'inspect' ? <ReadOnlyFieldset><Inspector /></ReadOnlyFieldset> : <FlowPanel />}</Boundary></div>
        </aside>
        )}
      </div>
      {dragging && (
        <div className="pointer-events-none fixed inset-0 z-50 grid place-items-center bg-indigo-500/10 backdrop-blur-[2px]">
          <div className="rounded-2xl border-2 border-dashed border-indigo-400 bg-[var(--panel)] px-10 py-8 text-center shadow-2xl">
            <Upload className="mx-auto mb-2 text-indigo-500" />
            <div className="font-semibold">{tt('studio.drop')}</div>
            <div className="text-[12px] text-[var(--muted)]">.dac.json · .drawio · Mermaid · DSL</div>
          </div>
        </div>
      )}
      {exportOpen && <Boundary name="export dialog" variant="modal" onClose={() => set({ exportOpen: false })}><ExportDialog /></Boundary>}
      {paletteOpen && <Boundary name="command palette" variant="modal" onClose={() => set({ paletteOpen: false })}><CommandPalette /></Boundary>}
      {aiOpen && <Boundary name="AI dialog" variant="modal" onClose={() => set({ aiOpen: false })}><AiDialog /></Boundary>}
      {repoOpen && <Boundary name="GitHub dialog" variant="modal" onClose={() => set({ repoOpen: false })}><RepoDialog /></Boundary>}
      <Boundary name="tour" fallback={null}><Tour /></Boundary>
      <Boundary name="cloud dialog" variant="modal" onClose={() => useCloud.getState().set({ dialog: null })}><CloudDialogs /></Boundary>
      <Toasts />
      <SupportNudge />
      <Boundary name="support dialog" fallback={null}><SupportDialog /></Boundary>
      <Boundary name="feedback dialog" fallback={null}><FeedbackDialog /></Boundary>
    </div>
  );
}

/** Phones: a tap selects a node; this chip opens its details (what it is, comment, settings). */
function SelectionChip() {
  const node = useStore((s) => (s.selection.nodes.length === 1 ? s.diagram.nodes.find((n) => n.id === s.selection.nodes[0]) : undefined));
  const set = useStore((s) => s.set);
  const t = useT();
  if (!node) return null;
  return (
    <button className="dac-sel-chip" onClick={() => set({ rightOpen: true, rightTab: 'inspect' })} data-testid="selection-chip">
      <Info size={14} /> <span className="truncate font-medium">{node.label}</span>
      <span className="text-[var(--muted)]">· {shapeTitle(node.kind)} · {t('studio.details')}</span>
    </button>
  );
}

/** The studio's page heading, for screen readers: the open diagram's name. */
function StudioHeading() {
  const name = useStore((s) => s.diagram.name);
  return <h1 className="sr-only">{name || tr('app.untitled')}</h1>;
}

/** Disables every field and button inside while the open diagram is view only. */
function ReadOnlyFieldset({ children }: { children: React.ReactNode }) {
  const readOnly = useStore((s) => s.readOnly);
  return <fieldset disabled={readOnly} className="contents" data-readonly={readOnly || undefined}>{children}</fieldset>;
}
