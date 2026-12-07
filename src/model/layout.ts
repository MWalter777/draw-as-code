import ELK, { type ElkNode, type ElkExtendedEdge } from 'elkjs/lib/elk.bundled.js';
import type { DGroup, Diagram, DNode } from './types';
import { GROUP_HEADER, GROUP_PAD, computeGroupRects, contains } from './geometry';
import { shapeOf } from '../library/shapes';

const elk = new ELK();

const isAlgorithm = (d: Diagram) => d.nodes.some((n) => shapeOf(n.kind).category === 'algorithm');

/** Full automatic layout using ELK's layered algorithm with nested groups. */
export async function autoLayout(d: Diagram): Promise<Diagram> {
  if (d.groups.some((g) => g.sized)) d = { ...d, groups: d.groups.map(({ sized: _s, ...g }) => g) };
  if (d.groups.some((g) => g.kind === 'lane')) return laneLayout(d);
  const groupIds = new Set(d.groups.map((g) => g.id));
  const elkNodes = new Map<string, ElkNode>();
  const root: ElkNode = {
    id: '__root',
    layoutOptions: {
      'elk.algorithm': 'layered',
      'elk.direction': d.direction === 'TB' ? 'DOWN' : 'RIGHT',
      'elk.hierarchyHandling': 'INCLUDE_CHILDREN',
      'elk.layered.spacing.nodeNodeBetweenLayers': '110',
      'elk.spacing.nodeNode': '48',
      'elk.layered.nodePlacement.strategy': 'NETWORK_SIMPLEX',
      'elk.layered.crossingMinimization.semiInteractive': 'true',
      'elk.edgeRouting': 'SPLINES',
      'elk.edgeLabels.inline': 'true',
      'elk.layered.spacing.edgeNodeBetweenLayers': '30',
      // Algorithms read in the order they are written: loops point back up instead of turning
      // the flowchart upside down, and a tree's first child stays on the left.
      ...(isAlgorithm(d) ? {
        'elk.layered.cycleBreaking.strategy': 'MODEL_ORDER',
        'elk.layered.considerModelOrder.strategy': 'NODES_AND_EDGES',
        'elk.layered.crossingMinimization.forceNodeModelOrder': 'true',
        'elk.layered.crossingMinimization.semiInteractive': 'false',
      } : {}),
    },
    children: [],
    edges: [],
  };
  for (const g of d.groups) {
    elkNodes.set(g.id, {
      id: g.id,
      children: [],
      layoutOptions: { 'elk.padding': `[top=${GROUP_PAD + GROUP_HEADER},left=${GROUP_PAD},bottom=${GROUP_PAD},right=${GROUP_PAD}]` },
    });
  }
  for (const g of d.groups) {
    const parent = g.parentId && groupIds.has(g.parentId) ? elkNodes.get(g.parentId)! : root;
    parent.children!.push(elkNodes.get(g.id)!);
  }
  for (const n of d.nodes) {
    const en: ElkNode = { id: n.id, width: n.w, height: n.h };
    const parent = n.groupId && groupIds.has(n.groupId) ? elkNodes.get(n.groupId)! : root;
    parent.children!.push(en);
  }
  const nodeIds = new Set(d.nodes.map((n) => n.id));
  root.edges = d.edges
    .filter((e) => nodeIds.has(e.from) && nodeIds.has(e.to) && e.from !== e.to)
    .map<ElkExtendedEdge>((e) => ({
      id: e.id, sources: [e.from], targets: [e.to],
      // Reserve room for our label pills so nodes don't land on top of them.
      ...(e.label ? { labels: [{ text: e.label, width: e.label.length * 6.3 + 16, height: 20 }] } : {}),
    }));

  const res = await elk.layout(root);
  const abs = new Map<string, { x: number; y: number }>();
  const walk = (n: ElkNode, ox: number, oy: number) => {
    for (const c of n.children ?? []) {
      const x = ox + (c.x ?? 0), y = oy + (c.y ?? 0);
      abs.set(c.id, { x, y });
      walk(c, x, y);
    }
  };
  walk(res, 0, 0);
  return {
    ...d,
    nodes: d.nodes.map((n) => {
      const p = abs.get(n.id);
      return p ? { ...n, x: Math.round(p.x), y: Math.round(p.y) } : n;
    }),
  };
}

/**
 * Swimlane layout. Every lane is a band across the diagram (a column when direction is TB).
 * 1. Lay out all nodes without groups: that fixes each node's position along the flow.
 * 2. Inside each lane, pack its nodes into as few rows as possible without overlaps.
 * 3. Stack the lanes, touching, in the order they were written (lanes in a pool stay together).
 */
async function laneLayout(d: Diagram): Promise<Diagram> {
  // Lanes are written lane by lane, not in process order. Flowchart layouts follow the written
  // order, so hand the flat pass the nodes in the order the flows visit them.
  const rank = new Map<string, number>();
  for (const f of d.flows) for (const s of f.steps) for (const id of [s.from, s.to]) if (!rank.has(id)) rank.set(id, rank.size);
  const first = (id: string) => rank.get(id) ?? rank.size + d.nodes.findIndex((n) => n.id === id);
  // Topological order (a step comes after everything that leads to it); ties and loops are
  // settled by the order the flows visit the nodes.
  const indeg = new Map(d.nodes.map((n) => [n.id, 0]));
  for (const e of d.edges) if (e.from !== e.to) indeg.set(e.to, (indeg.get(e.to) ?? 0) + 1);
  const order = new Map<string, number>();
  const left = new Set(d.nodes.map((n) => n.id));
  while (left.size) {
    const ready = [...left].filter((id) => indeg.get(id) === 0);
    const next = (ready.length ? ready : [...left]).sort((a, b) => first(a) - first(b))[0];
    left.delete(next);
    order.set(next, order.size);
    for (const e of d.edges) if (e.from === next && left.has(e.to)) indeg.set(e.to, indeg.get(e.to)! - 1);
  }
  const at = (id: string) => order.get(id) ?? first(id);
  const flat = await autoLayout({
    ...d,
    groups: [],
    nodes: [...d.nodes].sort((a, b) => at(a.id) - at(b.id)).map((n) => ({ ...n, groupId: undefined })),
    edges: [...d.edges].sort((a, b) => at(a.from) - at(b.from)),
  });
  const pos = new Map(flat.nodes.map((n) => [n.id, n]));
  const tb = d.direction === 'TB';
  // along = position in the flow direction, across = position across the lanes.
  const along = (n: DNode) => (tb ? pos.get(n.id)!.y : pos.get(n.id)!.x);
  const size = (n: DNode) => (tb ? n.h : n.w);
  const thick = (n: DNode) => (tb ? n.w : n.h);
  const GAP = 36;
  // A pool without lanes (a single participant) is one band itself.
  const isBand = (g: DGroup) => g.kind === 'lane' || (g.kind === 'pool' && !d.groups.some((c) => c.parentId === g.id && c.kind === 'lane'));
  const laneOf = (n: DNode) => {
    let g = d.groups.find((x) => x.id === n.groupId);
    const seen = new Set<string>();
    while (g && !isBand(g) && !seen.has(g.id)) { seen.add(g.id); g = d.groups.find((x) => x.id === g!.parentId); }
    return g && isBand(g) ? g.id : undefined;
  };
  const lanes = d.groups.filter(isBand);
  // Lanes of the same pool next to each other, pools in the order written.
  const parentOrder = [...new Set(lanes.map((l) => l.parentId ?? ''))];
  lanes.sort((a, b) => parentOrder.indexOf(a.parentId ?? '') - parentOrder.indexOf(b.parentId ?? ''));

  const placed = new Map<string, { x: number; y: number }>();
  const groups = d.groups.map((g) => ({ ...g }));
  let cursor = 0;
  let prevParent: string | undefined;
  for (const lane of lanes) {
    if (prevParent !== undefined && prevParent !== (lane.parentId ?? '')) cursor += GROUP_PAD * 2 + GROUP_HEADER; // gap between pools
    prevParent = lane.parentId ?? '';
    const members = d.nodes.filter((n) => laneOf(n) === lane.id).sort((a, b) => pos.get(a.id)![tb ? 'x' : 'y'] - pos.get(b.id)![tb ? 'x' : 'y']);
    const rows: { start: number; end: number }[][] = [];
    const rowOf = new Map<string, number>();
    for (const n of members) {
      const s = along(n), e = s + size(n);
      let r = rows.findIndex((row) => row.every((o) => e + 24 <= o.start || s >= o.end + 24));
      if (r < 0) { rows.push([]); r = rows.length - 1; }
      rows[r].push({ start: s, end: e });
      rowOf.set(n.id, r);
    }
    const rowThick = Math.max(...members.map(thick), tb ? 176 : 64);
    const inner = tb ? GROUP_PAD : GROUP_PAD + GROUP_HEADER;
    for (const n of members) {
      const across = cursor + inner + rowOf.get(n.id)! * (rowThick + GAP);
      placed.set(n.id, tb ? { x: across, y: along(n) } : { x: along(n), y: across });
    }
    const content = members.length ? rows.length * rowThick + (rows.length - 1) * GAP : 60;
    const span = inner + content + GROUP_PAD;
    const g = groups.find((x) => x.id === lane.id)!;
    if (!members.length) Object.assign(g, tb ? { x: cursor, y: 0, w: span, h: 200 } : { x: 0, y: cursor, w: 240, h: span });
    cursor += span;
  }
  // Nodes outside every lane go before the first lane.
  for (const n of d.nodes) {
    if (placed.has(n.id)) continue;
    placed.set(n.id, tb ? { x: -(n.w + 80), y: along(n) } : { x: along(n), y: -(n.h + 80) });
  }
  return { ...d, groups, nodes: d.nodes.map((n) => ({ ...n, x: Math.round(placed.get(n.id)!.x), y: Math.round(placed.get(n.id)!.y) })) };
}

/**
 * Carry positions from the previous model into a freshly parsed one (matched by id).
 * Returns ids of nodes that had no previous position.
 */
export function mergeLayout(prev: Diagram | null, next: Diagram): { diagram: Diagram; unplaced: string[] } {
  const old = new Map((prev?.nodes ?? []).map((n) => [n.id, n]));
  const oldGroups = new Map((prev?.groups ?? []).map((g) => [g.id, g]));
  const unplaced: string[] = [];
  const nodes = next.nodes.map((n) => {
    const o = old.get(n.id);
    if (o) return n.fields?.length || o.fields?.length ? { ...n, x: o.x, y: o.y } : { ...n, x: o.x, y: o.y, w: o.w, h: o.h };
    unplaced.push(n.id);
    return n;
  });
  const groups = next.groups.map((g) => {
    const o = oldGroups.get(g.id);
    return o ? { ...g, x: o.x, y: o.y, w: o.w, h: o.h, ...(o.sized ? { sized: true } : {}) } : g;
  });
  return { diagram: { ...next, id: prev?.id ?? next.id, nodes, groups }, unplaced };
}

/**
 * Cheap incremental placement: put each new node next to a connected, already placed neighbour
 * (or inside its group), avoiding overlaps. Used while typing so the canvas doesn't jump.
 */
export function placeNew(d: Diagram, ids: string[]): Diagram {
  if (ids.length === 0) return d;
  const pending = new Set(ids);
  const nodes = d.nodes.map((n) => ({ ...n }));
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const placed = () => nodes.filter((n) => !pending.has(n.id));
  const overlaps = (n: DNode) =>
    placed().some((o) => o.id !== n.id && n.x < o.x + o.w + 24 && n.x + n.w + 24 > o.x && n.y < o.y + o.h + 24 && n.y + n.h + 24 > o.y);
  const stepX = d.direction === 'LR' ? 260 : 0;
  const stepY = d.direction === 'LR' ? 0 : 140;

  for (const id of ids) {
    const n = byId.get(id)!;
    const neighbour = d.edges
      .map((e) => (e.to === id ? e.from : e.from === id ? e.to : undefined))
      .map((x) => (x ? byId.get(x) : undefined))
      .find((x): x is DNode => !!x && !pending.has(x.id));
    const sibling = placed().find((o) => n.groupId && o.groupId === n.groupId);
    const anchor = neighbour ?? sibling;
    if (anchor) {
      const incoming = d.edges.some((e) => e.from === anchor.id && e.to === id);
      const sign = neighbour && !incoming ? -1 : 1;
      n.x = anchor.x + (stepX ? stepX * sign : 0);
      n.y = anchor.y + (stepY ? stepY * sign : 0);
      if (!neighbour) { n.x = anchor.x + (d.direction === 'LR' ? 0 : 220); n.y = anchor.y + (d.direction === 'LR' ? 100 : 0); }
    } else {
      const all = placed();
      const maxY = all.length ? Math.max(...all.map((o) => o.y + o.h)) : -120;
      n.x = all.length ? Math.min(...all.map((o) => o.x)) : 0;
      n.y = maxY + 120;
    }
    let guard = 0;
    while (overlaps(n) && guard++ < 50) {
      if (d.direction === 'LR') n.y += 96; else n.x += 210;
    }
    pending.delete(id);
  }
  return { ...d, nodes };
}

/** Which group (deepest) contains a point — used when dropping a node onto the canvas. */
export function groupAt(d: Diagram, p: { x: number; y: number }, exclude?: Set<string>): string | undefined {
  const rects = computeGroupRects(d);
  let best: { id: string; area: number } | undefined;
  for (const [id, r] of rects) {
    if (exclude?.has(id)) continue;
    if (contains(r, p)) {
      const area = r.w * r.h;
      if (!best || area < best.area) best = { id, area };
    }
  }
  return best?.id;
}
