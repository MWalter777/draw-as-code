import type { DEdge, DGroup, DNode, Diagram, EdgeStyle, Flow, GroupKind, NodeKind, Rect } from '../model/types';
import { NODE_H, NODE_W, uid } from '../model/types';
import { allIds, computeGroupRects, descendantGroupIds, descendantNodeIds, findEdge, rectCenter, uniqueId } from '../model/geometry';
import { autoLayout, groupAt } from '../model/layout';
import { groupTitle, shapeTitle, tr } from '../i18n';
import { EMPTY_SEL, useStore } from './diagram';
import { usePlayback } from './playback';
import { trackEvent } from '../analytics/events';

const stopPlayback = () => usePlayback.getState().set({ playing: false, time: 0, activeEdges: new Set() });

const st = () => useStore.getState();

const FLOW_COLORS = ['#22c55e', '#0ea5e9', '#f59e0b', '#f43f5e', '#8b5cf6', '#14b8a6'];

export function addNode(kind: NodeKind, at: { x: number; y: number }, groupId?: string): string {
  let id = '';
  st().update((d) => {
    id = uniqueId(kind === 'loadbalancer' ? 'lb' : kind, allIds(d));
    const n: DNode = { id, kind, label: shapeTitle(kind), x: Math.round(at.x - NODE_W / 2), y: Math.round(at.y - NODE_H / 2), w: NODE_W, h: NODE_H };
    const g = groupId ?? groupAt(d, at);
    if (g) n.groupId = g;
    return fitGroups({ ...d, nodes: [...d.nodes, n] }, g ? [g] : []);
  });
  st().select({ nodes: [id] });
  return id;
}

export function addGroup(kind: GroupKind, at: { x: number; y: number }): string {
  let id = '';
  st().update((d) => {
    id = uniqueId(kind, allIds(d));
    const parentId = groupAt(d, at);
    const g: DGroup = { id, kind, label: groupTitle(kind), x: Math.round(at.x - 160), y: Math.round(at.y - 90), w: 320, h: 180 };
    if (parentId) g.parentId = parentId;
    return { ...d, groups: [...d.groups, g] };
  });
  st().select({ groups: [id] });
  return id;
}

export function connect(from: string, to: string, style: EdgeStyle = 'sync') {
  if (from === to) return;
  st().update((d) => {
    const id = `${from}->${to}`;
    if (d.edges.some((e) => e.id === id)) return d;
    const e: DEdge = { id, from, to, style };
    return { ...d, edges: [...d.edges, e] };
  });
}

export function moveNodes(ids: string[], dx: number, dy: number, opts: { checkpoint?: boolean } = {}) {
  if (!dx && !dy) return;
  const set = new Set(ids);
  st().update((d) => ({ ...d, nodes: d.nodes.map((n) => (set.has(n.id) ? { ...n, x: n.x + dx, y: n.y + dy } : n)) }), { checkpoint: opts.checkpoint ?? false });
}

export function setNodePosition(id: string, x: number, y: number) {
  st().update((d) => ({ ...d, nodes: d.nodes.map((n) => (n.id === id ? { ...n, x: Math.round(x), y: Math.round(y) } : n)) }), { checkpoint: false });
}

/** Move a group by moving everything inside it. */
export function moveGroup(id: string, toX: number, toY: number) {
  st().update(
    (d) => {
      const r = computeGroupRects(d).get(id);
      if (!r) return d;
      const dx = Math.round(toX - r.x), dy = Math.round(toY - r.y);
      if (!dx && !dy) return d;
      const nodes = new Set(descendantNodeIds(d, id));
      const groups = new Set([id, ...descendantGroupIds(d, id)]);
      return {
        ...d,
        nodes: d.nodes.map((n) => (nodes.has(n.id) ? { ...n, x: n.x + dx, y: n.y + dy } : n)),
        groups: d.groups.map((g) => (groups.has(g.id) ? { ...g, x: g.x + dx, y: g.y + dy } : g)),
      };
    },
    { checkpoint: false },
  );
}

/**
 * After a drag, a node joins whichever group it was dropped in (or leaves its group). Groups are
 * measured as they looked when the drag started (`before`): while dragging, a group stretches to
 * follow its member, and without the member it would shrink, so a small move to the side would
 * wrongly drop the node out of its own group.
 */
export function reparentAfterDrop(nodeIds: string[], before?: Map<string, Rect>) {
  st().update(
    (d) => {
      let changed = false;
      const joined: string[] = [];
      const nodes = d.nodes.map((n) => {
        if (!nodeIds.includes(n.id)) return n;
        const without: Diagram = { ...d, nodes: d.nodes.filter((x) => !nodeIds.includes(x.id)) };
        const target = before ? smallestContaining(before, rectCenter(n)) : groupAt(without, rectCenter(n));
        if (target === n.groupId) return n;
        changed = true;
        if (target) joined.push(target);
        const copy = { ...n };
        if (target) copy.groupId = target; else delete copy.groupId;
        return copy;
      });
      return changed ? fitGroups({ ...d, nodes }, joined) : d;
    },
    { checkpoint: false },
  );
}

/**
 * A new item joined these groups: they (and the groups around them) go back to fitting their
 * contents snugly, forgetting a size set with the resize handles.
 */
function fitGroups(d: Diagram, ids: string[]): Diagram {
  if (!ids.length || !d.groups.some((g) => g.sized)) return d;
  const fit = new Set<string>();
  const byId = new Map(d.groups.map((g) => [g.id, g]));
  for (const start of ids) {
    let id: string | undefined = start;
    while (id && !fit.has(id)) { fit.add(id); id = byId.get(id)?.parentId; }
  }
  return { ...d, groups: d.groups.map((g) => (fit.has(g.id) && g.sized ? (({ sized: _s, ...rest }) => rest)(g) : g)) };
}

function smallestContaining(rects: Map<string, Rect>, p: { x: number; y: number }): string | undefined {
  let best: { id: string; area: number } | undefined;
  for (const [id, r] of rects) {
    if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h && (!best || r.w * r.h < best.area)) best = { id, area: r.w * r.h };
  }
  return best?.id;
}

/** The group whose resize handle is being dragged: its position changes then mean "resize", not "move". */
export const resizing: { groupId?: string } = {};

/** Resize handles on a group: the new box is kept (the group still grows to fit its members). */
export function resizeGroup(id: string, box: Rect) {
  st().update(
    (d) => ({ ...d, groups: d.groups.map((g) => (g.id === id ? { ...g, x: Math.round(box.x), y: Math.round(box.y), w: Math.round(box.w), h: Math.round(box.h), sized: true } : g)) }),
    { checkpoint: false },
  );
}

export function deleteSelection() {
  const sel = st().selection;
  if (!sel.nodes.length && !sel.groups.length && !sel.edges.length) return;
  st().update((d) => {
    const groups = new Set(sel.groups);
    const nodes = new Set(sel.nodes);
    // Deleting a group keeps its children, re-parenting them to the group's parent.
    const parentOf = new Map(d.groups.map((g) => [g.id, g.parentId]));
    const lift = (gid?: string): string | undefined => { let g = gid; while (g && groups.has(g)) g = parentOf.get(g); return g; };
    const edges = new Set(sel.edges);
    const keptNodes = d.nodes.filter((n) => !nodes.has(n.id)).map((n) => {
      if (!n.groupId || !groups.has(n.groupId)) return n;
      const c = { ...n }; const p = lift(n.groupId); if (p) c.groupId = p; else delete c.groupId; return c;
    });
    const keptGroups = d.groups.filter((g) => !groups.has(g.id)).map((g) => {
      if (!g.parentId || !groups.has(g.parentId)) return g;
      const c = { ...g }; const p = lift(g.parentId); if (p) c.parentId = p; else delete c.parentId; return c;
    });
    return {
      ...d,
      nodes: keptNodes,
      groups: keptGroups,
      edges: d.edges.filter((e) => !edges.has(e.id) && !nodes.has(e.from) && !nodes.has(e.to)),
      flows: d.flows.map((f) => ({ ...f, steps: f.steps.filter((s) => !nodes.has(s.from) && !nodes.has(s.to)) })),
    };
  });
  st().select(EMPTY_SEL);
}

let clipboard: { nodes: DNode[]; edges: DEdge[] } | null = null;

export function copySelection() {
  const { diagram: d, selection } = st();
  const ids = new Set([...selection.nodes, ...selection.groups.flatMap((g) => descendantNodeIds(d, g))]);
  if (!ids.size) return false;
  clipboard = { nodes: d.nodes.filter((n) => ids.has(n.id)), edges: d.edges.filter((e) => ids.has(e.from) && ids.has(e.to)) };
  return true;
}

export function paste(offset = 40) {
  if (!clipboard) return;
  const clip = clipboard;
  const newIds: string[] = [];
  st().update((d) => {
    const taken = allIds(d);
    const map = new Map<string, string>();
    const nodes = clip.nodes.map((n) => {
      const id = uniqueId(n.id.replace(/\d+$/, ''), taken);
      taken.add(id);
      map.set(n.id, id);
      newIds.push(id);
      const c = { ...n, id, x: n.x + offset, y: n.y + offset };
      if (c.groupId && !d.groups.some((g) => g.id === c.groupId)) delete c.groupId;
      return c;
    });
    const edges = clip.edges.map((e) => ({ ...e, id: `${map.get(e.from)}->${map.get(e.to)}`, from: map.get(e.from)!, to: map.get(e.to)! }));
    return { ...d, nodes: [...d.nodes, ...nodes], edges: [...d.edges, ...edges] };
  });
  // Next paste goes further down.
  clipboard = { nodes: clip.nodes.map((n) => ({ ...n, x: n.x + offset, y: n.y + offset })), edges: clip.edges };
  st().select({ nodes: newIds });
}

export function duplicateSelection() {
  if (copySelection()) paste(32);
}

/** Rename a node or group id, updating every reference. */
export function renameId(oldId: string, wanted: string): string | undefined {
  const d = st().diagram;
  if (oldId === wanted) return oldId;
  const taken = allIds(d);
  taken.delete(oldId);
  const id = uniqueId(wanted, taken);
  if (!id) return undefined;
  const r = (x?: string) => (x === oldId ? id : x);
  st().update((d) => ({
    ...d,
    nodes: d.nodes.map((n) => ({ ...n, id: r(n.id)!, ...(n.groupId ? { groupId: r(n.groupId) } : {}) })),
    groups: d.groups.map((g) => ({ ...g, id: r(g.id)!, ...(g.parentId ? { parentId: r(g.parentId) } : {}) })),
    edges: d.edges.map((e) => (e.from === oldId || e.to === oldId ? { ...e, from: r(e.from)!, to: r(e.to)!, id: `${r(e.from)}->${r(e.to)}` } : e)),
    flows: d.flows.map((f) => ({ ...f, steps: f.steps.map((s) => ({ ...s, from: r(s.from)!, to: r(s.to)! })) })),
  }));
  const sel = st().selection;
  st().select({ nodes: sel.nodes.map((x) => r(x)!), groups: sel.groups.map((x) => r(x)!), edges: sel.edges });
  return id;
}

export type Align = 'left' | 'hcenter' | 'right' | 'top' | 'vcenter' | 'bottom' | 'hdist' | 'vdist';

export function alignSelection(mode: Align) {
  const ids = new Set(st().selection.nodes);
  if (ids.size < 2) return;
  st().update((d) => {
    const sel = d.nodes.filter((n) => ids.has(n.id));
    const minX = Math.min(...sel.map((n) => n.x)), maxX = Math.max(...sel.map((n) => n.x + n.w));
    const minY = Math.min(...sel.map((n) => n.y)), maxY = Math.max(...sel.map((n) => n.y + n.h));
    const pos = new Map<string, { x: number; y: number }>();
    if (mode === 'hdist' || mode === 'vdist') {
      const h = mode === 'hdist';
      const sorted = [...sel].sort((a, b) => (h ? a.x - b.x : a.y - b.y));
      const total = h ? maxX - minX : maxY - minY;
      const sizes = sorted.reduce((s, n) => s + (h ? n.w : n.h), 0);
      const gap = sorted.length > 1 ? (total - sizes) / (sorted.length - 1) : 0;
      let cur = h ? minX : minY;
      for (const n of sorted) {
        pos.set(n.id, h ? { x: Math.round(cur), y: n.y } : { x: n.x, y: Math.round(cur) });
        cur += (h ? n.w : n.h) + gap;
      }
    } else {
      for (const n of sel) {
        const p = { x: n.x, y: n.y };
        if (mode === 'left') p.x = minX;
        if (mode === 'right') p.x = maxX - n.w;
        if (mode === 'hcenter') p.x = Math.round((minX + maxX) / 2 - n.w / 2);
        if (mode === 'top') p.y = minY;
        if (mode === 'bottom') p.y = maxY - n.h;
        if (mode === 'vcenter') p.y = Math.round((minY + maxY) / 2 - n.h / 2);
        pos.set(n.id, p);
      }
    }
    return { ...d, nodes: d.nodes.map((n) => (pos.has(n.id) ? { ...n, ...pos.get(n.id)! } : n)) };
  });
}

export async function runAutoLayout() {
  trackEvent('layout_applied');
  const laid = await autoLayout(st().diagram);
  st().update(() => laid);
}

// ---- flows ---------------------------------------------------------------

export function addFlow(): string {
  let id = '';
  st().update((d) => {
    id = uid();
    const f: Flow = { id, name: tr('flows.defaultName', { n: d.flows.length + 1 }), color: FLOW_COLORS[d.flows.length % FLOW_COLORS.length], steps: [] };
    return { ...d, flows: [...d.flows, f] };
  }, { origin: 'panel' });
  stopPlayback();
  st().set({ activeFlowId: id, recording: true, rightTab: 'flows' });
  return id;
}

export function updateFlow(id: string, fn: (f: Flow) => Flow, checkpoint: boolean | 'coalesce' = true) {
  st().update((d) => ({ ...d, flows: d.flows.map((f) => (f.id === id ? fn(f) : f)) }), { origin: 'panel', checkpoint });
}

export function deleteFlow(id: string) {
  stopPlayback();
  st().update((d) => ({ ...d, flows: d.flows.filter((f) => f.id !== id) }), { origin: 'panel' });
  const next = st().diagram.flows[0]?.id;
  st().set({ activeFlowId: next, recording: false });
}

type RecState = { diagram: Diagram; activeFlowId?: string; recordFrom?: string };

/** Where the next recorded step starts: a node the user jumped to, else the end of the last step. */
export function recordCursorOf(s: RecState): string | undefined {
  if (s.recordFrom) return s.recordFrom;
  const steps = s.diagram.flows.find((f) => f.id === s.activeFlowId)?.steps;
  return steps?.[steps.length - 1]?.to;
}
export const recordCursor = () => recordCursorOf(st());

function appendStep(from: string, to: string) {
  const id = st().activeFlowId;
  if (!id) return;
  updateFlow(id, (f) => ({ ...f, steps: [...f.steps, { from, to }] }));
  st().set({ recordFrom: undefined });
}

/** Append a step from an arrow click. The direction follows where the data is (Shift forces backwards). */
export function recordEdgeStep(edgeId: string, reverse: boolean) {
  const { diagram: d, activeFlowId } = st();
  const e = d.edges.find((x) => x.id === edgeId);
  if (!e || !activeFlowId) return;
  const at = recordCursor();
  const back = reverse || (at !== undefined && at === e.to && at !== e.from);
  appendStep(back ? e.to : e.from, back ? e.from : e.to);
}

/**
 * Record by clicking nodes in the order the data travels. The first click sets where the data
 * starts; each next click adds a step. A node with no arrow to the current one becomes the new start.
 */
export function recordNodeClick(nodeId: string) {
  const { diagram: d, activeFlowId } = st();
  const flow = d.flows.find((f) => f.id === activeFlowId);
  if (!flow || !d.nodes.some((n) => n.id === nodeId)) return;
  const from = recordCursor();
  if (!from) { st().set({ recordFrom: nodeId }); return; }
  if (from === nodeId) return;
  if (!findEdge(d, from, nodeId)) {
    st().set({ recordFrom: nodeId });
    st().toast(tr('flows.recJump', { name: d.nodes.find((n) => n.id === nodeId)?.label ?? nodeId }), 'info');
    return;
  }
  appendStep(from, nodeId);
}

/** "Add step" button: continue from the last node to one it is connected to (editable afterwards). */
export function addFlowStep(flowId: string) {
  const d = st().diagram;
  const f = d.flows.find((x) => x.id === flowId);
  if (!f || !d.nodes.length) return;
  const from = f.steps[f.steps.length - 1]?.to ?? d.edges[0]?.from ?? d.nodes[0].id;
  const out = d.edges.find((e) => e.from === from)?.to ?? d.edges.find((e) => e.to === from)?.from;
  const to = out ?? d.nodes.find((n) => n.id !== from)?.id ?? from;
  updateFlow(flowId, (x) => ({ ...x, steps: [...x.steps, { from, to }] }));
}

/**
 * "Also at the same time" button: add a step to the moment that ends at `lastIndex`. It leaves from
 * the moment's first source towards a node it is connected to and not already sending to.
 */
export function addParallelStep(flowId: string, lastIndex: number) {
  const d = st().diagram;
  const f = d.flows.find((x) => x.id === flowId);
  if (!f || !f.steps[lastIndex]) return;
  let first = lastIndex;
  while (first > 0 && f.steps[first].parallel) first--;
  const moment = f.steps.slice(first, lastIndex + 1);
  const from = moment[0].from;
  const taken = new Set(moment.filter((x) => x.from === from).map((x) => x.to));
  const near = [...d.edges.filter((e) => e.from === from).map((e) => e.to), ...d.edges.filter((e) => e.to === from).map((e) => e.from)];
  const to = near.find((n) => !taken.has(n)) ?? d.nodes.find((n) => n.id !== from && !taken.has(n.id))?.id ?? moment[0].to;
  updateFlow(flowId, (x) => ({ ...x, steps: [...x.steps.slice(0, lastIndex + 1), { from, to, parallel: true }, ...x.steps.slice(lastIndex + 1)] }));
}

/** Turn recording on or off (playback stops so clicks don't fight a running animation). */
export function setRecording(on: boolean) {
  if (on) stopPlayback();
  st().set({ recording: on });
}

/** Undo while recording: forget a pending start node, or drop the last step. */
export function undoRecordStep() {
  const { activeFlowId, recordFrom } = st();
  if (recordFrom) { st().set({ recordFrom: undefined }); return; }
  if (activeFlowId) updateFlow(activeFlowId, (f) => ({ ...f, steps: f.steps.slice(0, -1) }));
}
