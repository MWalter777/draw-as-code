import { create } from 'zustand';
import type { Diagram } from '../model/types';
import { emptyDiagram } from '../model/types';
import { computeGroupRects } from '../model/geometry';
import type { ThemeName } from '../render/theme';

export type Origin = 'canvas' | 'code' | 'load' | 'panel';

export interface Selection { nodes: string[]; groups: string[]; edges: string[] }
export const EMPTY_SEL: Selection = { nodes: [], groups: [], edges: [] };

export interface Toast { id: number; message: string; kind: 'info' | 'success' | 'error' }

interface UpdateOpts { origin?: Origin; checkpoint?: boolean | 'coalesce' }

interface State {
  diagram: Diagram;
  past: Diagram[];
  future: Diagram[];
  lastCheckpoint: number;
  origin: Origin;
  /** Bumped on every model change; used by the code panel to detect external edits. */
  revision: number;
  selection: Selection;
  theme: ThemeName;
  codeOpen: boolean;
  rightTab: 'inspect' | 'flows';
  leftTab: 'shapes' | 'templates' | 'docs';
  /** Guided tour: undefined = closed, otherwise the current step index. */
  tourStep?: number;
  activeFlowId?: string;
  recording: boolean;
  /** While recording: where the packet starts when the flow has no step yet, or after a jump. */
  recordFrom?: string;
  ambient: boolean;
  toasts: Toast[];
  exportOpen: boolean;
  paletteOpen: boolean;
  aiOpen: boolean;
  repoOpen: boolean;
  /** Small screens: the shapes/templates drawer and the inspector/flows drawer. */
  leftOpen: boolean;
  rightOpen: boolean;
  /**
   * View-only document (a project shared with the "viewer" role, or someone else's public
   * diagram): every edit is refused, so nothing can change on screen that could not be saved.
   */
  readOnly: boolean;
  /** Shown (at most every few seconds) when an edit is refused. */
  readOnlyNotice: string;

  load: (d: Diagram, origin?: Origin) => void;
  setReadOnly: (on: boolean, notice?: string) => void;
  update: (fn: (d: Diagram) => Diagram, opts?: UpdateOpts) => void;
  checkpoint: () => void;
  undo: () => void;
  redo: () => void;
  select: (sel: Partial<Selection>, additive?: boolean) => void;
  set: (patch: Partial<Pick<State, 'theme' | 'codeOpen' | 'rightTab' | 'leftTab' | 'tourStep' | 'activeFlowId' | 'recording' | 'recordFrom' | 'ambient' | 'exportOpen' | 'paletteOpen' | 'aiOpen' | 'repoOpen' | 'leftOpen' | 'rightOpen'>>) => void;
  toast: (message: string, kind?: Toast['kind']) => void;
}

const HISTORY = 100;

/** Keep each group's fallback rect in sync with its computed bounds so empty groups keep their shape. */
function normalize(d: Diagram): Diagram {
  if (!d.groups.length) return d;
  const rects = computeGroupRects(d);
  let changed = false;
  const groups = d.groups.map((g) => {
    const r = rects.get(g.id);
    if (!r || (r.x === g.x && r.y === g.y && r.w === g.w && r.h === g.h)) return g;
    changed = true;
    return { ...g, ...r };
  });
  return changed ? { ...d, groups } : d;
}

let toastId = 0;

export const useStore = create<State>((set, get) => ({
  diagram: emptyDiagram(),
  past: [],
  future: [],
  lastCheckpoint: 0,
  origin: 'load',
  revision: 0,
  selection: EMPTY_SEL,
  theme: (typeof localStorage !== 'undefined' && safeGet('dac:theme') === 'dark') ? 'dark' : 'light',
  // Code panel opens by default only when there's room for it next to the canvas.
  codeOpen: safeGet('dac:code') ? safeGet('dac:code') === '1' : typeof window !== 'undefined' && window.innerWidth >= 1600,
  rightTab: 'inspect',
  leftTab: 'shapes',
  tourStep: undefined,
  activeFlowId: undefined,
  recording: false,
  ambient: safeGet('dac:ambient') !== '0',
  toasts: [],
  exportOpen: false,
  paletteOpen: false,
  aiOpen: false,
  repoOpen: false,
  leftOpen: false,
  rightOpen: false,
  readOnly: false,
  readOnlyNotice: 'This diagram is view only.',

  load: (d, origin = 'load') =>
    set((s) => ({
      diagram: normalize(d),
      past: [],
      future: [],
      origin,
      revision: s.revision + 1,
      selection: EMPTY_SEL,
      activeFlowId: d.flows[0]?.id,
      recording: false,
    })),

  setReadOnly: (on, notice) => set((s) => ({ readOnly: on, readOnlyNotice: notice ?? s.readOnlyNotice, ...(on ? { recording: false, selection: s.selection } : {}) })),

  update: (fn, opts = {}) => {
    const s = get();
    if (s.readOnly) { refuse(s); return; }
    const next = normalize(fn(s.diagram));
    if (next === s.diagram) return;
    let past = s.past;
    const now = Date.now();
    const cp = opts.checkpoint ?? true;
    if (cp === true || (cp === 'coalesce' && now - s.lastCheckpoint > 1200)) {
      past = [...s.past, s.diagram].slice(-HISTORY);
    }
    set({
      diagram: next,
      past,
      future: cp ? [] : s.future,
      lastCheckpoint: cp ? now : s.lastCheckpoint,
      origin: opts.origin ?? 'canvas',
      revision: s.revision + 1,
    });
  },

  checkpoint: () => set((s) => ({ past: [...s.past, s.diagram].slice(-HISTORY), future: [], lastCheckpoint: Date.now() })),

  undo: () => {
    const s = get();
    if (s.readOnly) return;
    const prev = s.past[s.past.length - 1];
    if (!prev) return;
    set({ diagram: prev, past: s.past.slice(0, -1), future: [s.diagram, ...s.future], origin: 'panel', revision: s.revision + 1 });
  },
  redo: () => {
    const s = get();
    if (s.readOnly) return;
    const next = s.future[0];
    if (!next) return;
    set({ diagram: next, past: [...s.past, s.diagram], future: s.future.slice(1), origin: 'panel', revision: s.revision + 1 });
  },

  select: (sel, additive) =>
    set((s) => {
      const base = additive ? s.selection : EMPTY_SEL;
      const merge = (a: string[], b?: string[]) => (b ? (additive ? [...new Set([...a, ...b])] : b) : a);
      const selection = { nodes: merge(base.nodes, sel.nodes), groups: merge(base.groups, sel.groups), edges: merge(base.edges, sel.edges) };
      return { selection, rightTab: s.rightTab };
    }),

  set: (patch) => {
    if (patch.theme) safeSet('dac:theme', patch.theme);
    if (patch.codeOpen !== undefined) safeSet('dac:code', patch.codeOpen ? '1' : '0');
    if (patch.ambient !== undefined) safeSet('dac:ambient', patch.ambient ? '1' : '0');
    // Leaving recording mode, or switching flow, forgets the recording cursor.
    set(patch.recording === false || patch.activeFlowId !== undefined ? { recordFrom: undefined, ...patch } : patch);
  },

  toast: (message, kind = 'info') => {
    const id = ++toastId;
    set((s) => ({ toasts: [...s.toasts, { id, message, kind }] }));
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), kind === 'error' ? 6000 : 3200);
  },
}));

let lastRefusal = 0;
/** One notice per few seconds, however many edits are refused (a drag makes dozens). */
function refuse(s: State) {
  const now = Date.now();
  if (now - lastRefusal < 4000) return;
  lastRefusal = now;
  s.toast(s.readOnlyNotice, 'info');
}

function safeGet(k: string): string | null {
  try { return localStorage.getItem(k); } catch { return null; }
}
function safeSet(k: string, v: string) {
  try { localStorage.setItem(k, v); } catch { /* ignore */ }
}
