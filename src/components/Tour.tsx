import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, ChevronLeft, GraduationCap, Sparkles, Wand2, X } from 'lucide-react';
import { useReactFlow } from '@xyflow/react';
import { useStore } from '../store/diagram';
import { usePlayback } from '../store/playback';
import { addFlow, addNode, connect, updateFlow } from '../store/actions';
import { togglePlay } from './PlaybackBar';
import { emptyDiagram, type Diagram, type NodeKind } from '../model/types';
import { TOUR } from '../i18n/tour';
import { useLocale, useT } from '../store/locale';

/** Renders the tour's light markup: **bold**, [[key]], and a trailing "> tip" line. */
function rich(text: string): React.ReactNode {
  const [main, tip] = text.split('\n> ');
  const inline = (t: string) => t.split(/(\*\*[^*]+\*\*|\[\[[^\]]+\]\])/g).map((part, i) =>
    part.startsWith('**') ? <b key={i}>{part.slice(2, -2)}</b> : part.startsWith('[[') ? <kbd key={i}>{part.slice(2, -2)}</kbd> : part);
  return <>{inline(main)}{tip && <span className="mt-1 block text-[11.5px] text-[var(--muted)]">{inline(tip)}</span>}</>;
}

/*
  Optional guided tour: builds a minimal animated diagram (client → API → database) step by step.
  Each step highlights where to act, detects completion from app state, and offers "Do it for me".
*/

const SEEN_KEY = 'dac:tour-seen';
const TOUR_NAME = 'My first animated diagram';

interface Snapshot { d: Diagram; codeOpen: boolean; exportOpen: boolean; playing: boolean; time: number; activeFlowId?: string }

interface Step {
  title: string;
  body: React.ReactNode;
  /** CSS selector of the element to spotlight (may depend on state). */
  target?: (s: Snapshot) => string | undefined;
  /** Runs when the step is entered (switch tabs, etc.). */
  prepare?: () => void;
  done?: (s: Snapshot) => boolean;
  auto?: () => void;
  autoLabel?: string;
  /** Primary button instead of "Next" (used on the first and last step). */
  primary?: { label: string; run: () => void };
  optional?: boolean;
}

const byKind = (d: Diagram, k: NodeKind) => d.nodes.find((n) => n.kind === k);
const st = () => useStore.getState();

/** Ids of the three tour nodes and the edges between them (whatever the user named them). */
function parts(d: Diagram) {
  const c = byKind(d, 'browser'), s = byKind(d, 'service'), db = byKind(d, 'database');
  const e1 = c && s ? d.edges.find((e) => (e.from === c.id && e.to === s.id) || (e.from === s.id && e.to === c.id)) : undefined;
  const e2 = s && db ? d.edges.find((e) => (e.from === s.id && e.to === db.id) || (e.from === db.id && e.to === s.id)) : undefined;
  return { c, s, db, e1, e2 };
}

const nodeSel = (id?: string) => (id ? `.react-flow__node[data-id="${CSS.escape(id)}"]` : undefined);
const edgeSel = (id?: string) => (id ? `[data-testid="edge-${CSS.escape(id)}"]` : undefined);

// Tour nodes are placed on a simple row so "Do it for me" builds a tidy diagram.
const SLOT: Partial<Record<NodeKind, { x: number; y: number }>> = { browser: { x: 0, y: 0 }, service: { x: 300, y: 0 }, database: { x: 600, y: 0 } };

function useSteps(): Step[] {
  const rf = useReactFlow();
  const locale = useLocale((s) => s.locale);
  const T = TOUR[locale];
  const fit = () => setTimeout(() => rf.fitView({ padding: 0.35, duration: 400, maxZoom: 1.1 }), 60);
  const addKind = (k: NodeKind) => () => { if (!byKind(st().diagram, k)) { addNode(k, SLOT[k]!); fit(); } };
  const shapeStep = (k: NodeKind, key: 'client' | 'service' | 'database'): Step => ({
    title: T.shapeTitle.replace('{name}', T.names[key]),
    body: rich(T.shapeBody.replace('{name}', T.names[key]).replace('{extra}', T[key].body)),
    prepare: () => st().set({ leftTab: 'shapes' }),
    target: () => `[data-testid="shape-${k}"]`,
    done: (s) => !!byKind(s.d, k),
    auto: addKind(k),
  });

  return [
    {
      title: T.intro.title,
      body: rich(T.intro.body),
      primary: {
        label: T.intro.primary!,
        run: () => {
          const s = st();
          if (s.diagram.name !== TOUR_NAME || s.diagram.nodes.length) s.load(emptyDiagram(TOUR_NAME));
        },
      },
    },
    shapeStep('browser', 'client'),
    shapeStep('service', 'service'),
    shapeStep('database', 'database'),
    {
      title: T.connect1.title,
      body: rich(T.connect1.body),
      target: (s) => nodeSel(byKind(s.d, 'browser')?.id),
      done: (s) => !!parts(s.d).e1,
      auto: () => { const p = parts(st().diagram); if (p.c && p.s) connect(p.c.id, p.s.id); },
    },
    {
      title: T.connect2.title,
      body: rich(T.connect2.body),
      target: (s) => nodeSel(byKind(s.d, 'service')?.id),
      done: (s) => !!parts(s.d).e2,
      auto: () => { const p = parts(st().diagram); if (p.s && p.db) connect(p.s.id, p.db.id); },
    },
    {
      title: T.label.title,
      body: rich(T.label.body),
      prepare: () => st().set({ rightTab: 'inspect' }),
      target: (s) => edgeSel(parts(s.d).e1?.id),
      done: (s) => s.d.edges.some((e) => !!e.label),
      auto: () => {
        const e1 = parts(st().diagram).e1;
        if (e1) st().update((d) => ({ ...d, edges: d.edges.map((e) => (e.id === e1.id ? { ...e, label: 'HTTPS' } : e)) }), { origin: 'panel' });
      },
    },
    {
      title: T.flow.title,
      body: rich(T.flow.body),
      prepare: () => st().set({ rightTab: 'flows' }),
      target: () => '[data-testid="add-flow"]',
      done: (s) => s.d.flows.length > 0,
      auto: () => { if (!st().diagram.flows.length) addFlow(); },
    },
    {
      title: T.record.title,
      body: rich(T.record.body),
      prepare: () => { const s = st(); s.set({ rightTab: 'flows', recording: true, activeFlowId: s.activeFlowId ?? s.diagram.flows[0]?.id }); },
      target: () => '.react-flow__edges',
      done: (s) => (s.d.flows.find((f) => f.id === s.activeFlowId)?.steps.length ?? 0) >= 2,
      autoLabel: T.record.autoLabel,
      auto: () => {
        const s = st();
        const p = parts(s.diagram);
        const flowId = s.activeFlowId ?? s.diagram.flows[0]?.id;
        if (!flowId || !p.c || !p.s || !p.db) return;
        updateFlow(flowId, (f) => ({
          ...f,
          name: 'Load items',
          steps: [
            { from: p.c!.id, to: p.s!.id, label: 'GET /items' },
            { from: p.s!.id, to: p.db!.id, label: 'SELECT' },
            { from: p.db!.id, to: p.s!.id, label: 'rows' },
            { from: p.s!.id, to: p.c!.id, label: '200 OK' },
          ],
        }));
      },
    },
    {
      title: T.play.title,
      body: rich(T.play.body),
      prepare: () => st().set({ recording: false }),
      target: () => '[data-testid="play"]',
      done: (s) => s.playing || s.time > 0,
      auto: () => { if (!usePlayback.getState().playing) togglePlay(); },
    },
    {
      title: T.code.title,
      body: rich(T.code.body),
      target: () => '[data-testid="toggle-code"]',
      done: (s) => s.codeOpen,
      auto: () => st().set({ codeOpen: true }),
      optional: true,
    },
    {
      title: T.share.title,
      body: rich(T.share.body),
      target: () => '[data-testid="export-btn"]',
      done: (s) => s.exportOpen,
      auto: () => st().set({ exportOpen: true }),
      optional: true,
    },
    {
      title: T.done.title,
      body: rich(T.done.body),
      primary: { label: T.done.primary!, run: () => st().set({ leftTab: 'templates', exportOpen: false }) },
    },
  ];
}

export function startTour() {
  st().set({ tourStep: 0 });
}

export function Tour() {
  const step = useStore((s) => s.tourStep);
  const steps = useSteps();
  const t = useT();
  const d = useStore((s) => s.diagram);
  const codeOpen = useStore((s) => s.codeOpen);
  const exportOpen = useStore((s) => s.exportOpen);
  const activeFlowId = useStore((s) => s.activeFlowId);
  const playing = usePlayback((s) => s.playing);
  const time = usePlayback((s) => s.time > 0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [invite, setInvite] = useState(() => { try { return !localStorage.getItem(SEEN_KEY); } catch { return false; } });
  const advanced = useRef(-1);

  const snap: Snapshot = { d, codeOpen, exportOpen, playing, time: time ? 1 : 0, activeFlowId };
  const cur = step !== undefined ? steps[step] : undefined;
  const isDone = !!cur?.done?.(snap);
  const selector = cur?.target?.(snap);

  // Enter a step.
  useEffect(() => {
    if (step === undefined) return;
    steps[step]?.prepare?.();
    advanced.current = -1;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  // Auto-advance shortly after a step is completed.
  useEffect(() => {
    if (step === undefined || !isDone || advanced.current === step) return;
    advanced.current = step;
    const t = setTimeout(() => { if (useStore.getState().tourStep === step) go(step + 1); }, 900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDone, step]);

  // Track the spotlight target.
  useEffect(() => {
    if (!selector) { setRect(null); return; }
    let scrolled = false;
    const update = () => {
      const el = document.querySelector(selector) as HTMLElement | null;
      if (!el) { setRect(null); return; }
      if (!scrolled) { el.scrollIntoView?.({ block: 'nearest' }); scrolled = true; }
      const r = el.getBoundingClientRect();
      setRect((prev) => (prev && prev.x === r.x && prev.y === r.y && prev.width === r.width && prev.height === r.height ? prev : r));
    };
    update();
    const id = setInterval(update, 150);
    return () => clearInterval(id);
  }, [selector]);

  const markSeen = () => { try { localStorage.setItem(SEEN_KEY, '1'); } catch { /* ignore */ } setInvite(false); };
  const go = (i: number) => {
    if (i >= steps.length) { close(); return; }
    st().set({ tourStep: Math.max(0, i) });
  };
  const close = () => { st().set({ tourStep: undefined, recording: false }); markSeen(); };

  if (step === undefined) {
    if (!invite) return null;
    return (
      <div className="dac-tour-card fixed bottom-6 right-[300px] z-[65] w-[300px]" data-testid="tour-invite">
        <div className="mb-1 flex items-center gap-2 text-[13px] font-semibold"><Sparkles size={15} className="text-[var(--accent)]" /> {t('tour.newHere')}</div>
        <p className="mb-3 text-[12px] leading-5 text-[var(--muted)]">{t('tour.invite')}</p>
        <div className="flex gap-2">
          <button className="dac-btn dac-btn-primary flex-1 justify-center" onClick={() => { markSeen(); startTour(); }} data-testid="tour-invite-start">{t('tour.start')}</button>
          <button className="dac-btn" onClick={markSeen}>{t('tour.noThanks')}</button>
        </div>
      </div>
    );
  }
  if (!cur) return null;

  const pad = 6;
  return (
    <>
      {rect && (
        <div
          className="dac-spotlight pointer-events-none fixed z-[75]"
          style={{ left: rect.left - pad, top: rect.top - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 }}
        />
      )}
      <div className="dac-tour-card fixed left-[264px] top-[60px] z-[80] w-[340px]" role="dialog" aria-label={t('tour.label')} data-testid="tour">
        <div className="mb-2 flex items-center gap-2">
          <GraduationCap size={15} className="text-[var(--accent)]" />
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">{t('tour.progress', { n: step + 1, total: steps.length })}</span>
          {cur.optional && <span className="rounded-full bg-[var(--hover)] px-1.5 text-[10px] text-[var(--muted)]">{t('tour.optional')}</span>}
          <button className="dac-icon-btn ml-auto" title={t('tour.end')} onClick={close} data-testid="tour-close"><X size={14} /></button>
        </div>
        <div className="mb-1 h-1 overflow-hidden rounded-full bg-[var(--hover)]">
          <div className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-300" style={{ width: `${((step + (isDone ? 1 : 0)) / steps.length) * 100}%` }} />
        </div>
        <div className="mt-3 flex items-center gap-2 text-[14px] font-semibold" data-testid="tour-title">
          {isDone && <CheckCircle2 size={16} className="text-emerald-500" />}
          {cur.title}
        </div>
        <div className="mt-1.5 text-[12.5px] leading-5">{cur.body}</div>
        {isDone && <div className="mt-2 text-[12px] font-medium text-emerald-600">{t('tour.nice')}</div>}
        <div className="mt-4 flex items-center gap-2">
          {step > 0 && <button className="dac-icon-btn" title={t('common.back')} onClick={() => go(step - 1)}><ChevronLeft size={16} /></button>}
          {cur.auto && !isDone && (
            <button className="dac-btn" onClick={cur.auto} data-testid="tour-auto"><Wand2 size={13} /> {cur.autoLabel ?? t('tour.doIt')}</button>
          )}
          <div className="ml-auto flex gap-2">
            {cur.primary ? (
              <button className="dac-btn dac-btn-primary" onClick={() => { cur.primary!.run(); go(step + 1); }} data-testid="tour-primary">{cur.primary.label}</button>
            ) : (
              <button className={`dac-btn ${isDone ? 'dac-btn-primary' : ''}`} onClick={() => go(step + 1)} data-testid="tour-next">
                {isDone ? t('common.next') : cur.optional ? t('tour.skip') : t('tour.skipStep')}
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
