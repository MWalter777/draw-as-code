import type { DEdge, DGroup, Diagram, Point, Rect } from './types';

export const GROUP_PAD = 28;
export const GROUP_HEADER = 30;

/** Bounds of every group, computed bottom-up from its members (nodes and nested groups). */
export function computeGroupRects(d: Diagram): Map<string, Rect> {
  const out = new Map<string, Rect>();
  const byId = new Map(d.groups.map((g) => [g.id, g]));
  const visiting = new Set<string>();

  const calc = (g: DGroup): Rect => {
    const cached = out.get(g.id);
    if (cached) return cached;
    if (visiting.has(g.id)) return { x: g.x, y: g.y, w: g.w, h: g.h }; // cycle guard
    visiting.add(g.id);
    const rects: Rect[] = [];
    for (const n of d.nodes) if (n.groupId === g.id) rects.push(n);
    for (const c of d.groups) if (c.parentId === g.id && byId.has(c.id)) rects.push(calc(c));
    let r: Rect;
    if (rects.length === 0) {
      r = { x: g.x, y: g.y, w: Math.max(g.w, 160), h: Math.max(g.h, 100) };
    } else {
      const u = union(rects);
      r = { x: u.x - GROUP_PAD, y: u.y - GROUP_PAD - GROUP_HEADER, w: u.w + GROUP_PAD * 2, h: u.h + GROUP_PAD * 2 + GROUP_HEADER };
      if (g.sized) r = union([r, { x: g.x, y: g.y, w: g.w, h: g.h }]);
    }
    visiting.delete(g.id);
    out.set(g.id, r);
    return r;
  };
  for (const g of d.groups) calc(g);
  // Sibling lanes line up: same left edge and width (LR), or same top and height (TB).
  const lanesByParent = new Map<string, DGroup[]>();
  for (const g of d.groups) if (g.kind === 'lane') {
    const k = g.parentId ?? '';
    lanesByParent.set(k, [...(lanesByParent.get(k) ?? []), g]);
  }
  for (const lanes of lanesByParent.values()) {
    const rs = lanes.map((g) => out.get(g.id)!);
    if (d.direction === 'TB') {
      const top = Math.min(...rs.map((r) => r.y)), bottom = Math.max(...rs.map((r) => r.y + r.h));
      for (const r of rs) { r.y = top; r.h = bottom - top; }
    } else {
      const left = Math.min(...rs.map((r) => r.x)), right = Math.max(...rs.map((r) => r.x + r.w));
      for (const r of rs) { r.x = left; r.w = right - left; }
    }
  }
  // A pool wraps its (now aligned) lanes.
  for (const g of d.groups) if (g.kind === 'pool') {
    const kids = d.groups.filter((c) => c.parentId === g.id && c.kind === 'lane').map((c) => out.get(c.id)!);
    if (kids.length) {
      const u = union([...kids, ...d.nodes.filter((n) => n.groupId === g.id)]);
      out.set(g.id, { x: u.x - GROUP_PAD / 2, y: u.y - GROUP_PAD / 2 - GROUP_HEADER, w: u.w + GROUP_PAD, h: u.h + GROUP_PAD + GROUP_HEADER });
    }
  }
  // Stacked pools (BPMN participants) share one width too.
  const pools = d.groups.filter((g) => g.kind === 'pool' && !g.parentId).map((g) => out.get(g.id)!);
  if (pools.length > 1) {
    if (d.direction === 'TB') {
      const top = Math.min(...pools.map((r) => r.y)), bottom = Math.max(...pools.map((r) => r.y + r.h));
      for (const r of pools) { r.y = top; r.h = bottom - top; }
    } else {
      const l = Math.min(...pools.map((r) => r.x)), r2 = Math.max(...pools.map((r) => r.x + r.w));
      for (const r of pools) { r.x = l; r.w = r2 - l; }
    }
  }
  // Lanes fill their pool.
  for (const g of d.groups) if (g.kind === 'lane' && g.parentId) {
    const pr = out.get(g.parentId), r = out.get(g.id)!;
    if (!pr || d.groups.find((x) => x.id === g.parentId)?.kind !== 'pool') continue;
    if (d.direction === 'TB') { r.y = pr.y + GROUP_PAD / 2 + GROUP_HEADER; r.h = pr.h - GROUP_PAD - GROUP_HEADER; }
    else { r.x = pr.x + GROUP_PAD / 2; r.w = pr.w - GROUP_PAD; }
  }
  return out;
}

export function union(rects: Rect[]): Rect {
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  for (const r of rects) {
    x1 = Math.min(x1, r.x); y1 = Math.min(y1, r.y);
    x2 = Math.max(x2, r.x + r.w); y2 = Math.max(y2, r.y + r.h);
  }
  if (!isFinite(x1)) return { x: 0, y: 0, w: 0, h: 0 };
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}

export function diagramBounds(d: Diagram, groupRects = computeGroupRects(d)): Rect {
  return union([...d.nodes, ...groupRects.values()]);
}

/** Depth of a group in the nesting tree (0 = top level). */
export function groupDepth(d: Diagram, id: string): number {
  let depth = 0;
  let cur = d.groups.find((g) => g.id === id);
  const seen = new Set<string>();
  while (cur?.parentId && !seen.has(cur.id)) {
    seen.add(cur.id);
    depth++;
    cur = d.groups.find((g) => g.id === cur!.parentId);
  }
  return depth;
}

/** All node ids inside a group, including nested groups. */
export function descendantNodeIds(d: Diagram, groupId: string): string[] {
  const groups = new Set([groupId]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const g of d.groups) if (g.parentId && groups.has(g.parentId) && !groups.has(g.id)) { groups.add(g.id); grew = true; }
  }
  return d.nodes.filter((n) => n.groupId && groups.has(n.groupId)).map((n) => n.id);
}

export function descendantGroupIds(d: Diagram, groupId: string): string[] {
  const out = new Set<string>();
  let grew = true;
  while (grew) {
    grew = false;
    for (const g of d.groups) if (g.parentId && (g.parentId === groupId || out.has(g.parentId)) && !out.has(g.id)) { out.add(g.id); grew = true; }
  }
  return [...out];
}

export function rectCenter(r: Rect): Point {
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
}

export function contains(r: Rect, p: Point): boolean {
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}

/** Find the edge a flow step travels on. `reverse` means the packet goes against the edge direction. */
export function findEdge(d: Diagram, from: string, to: string): { edge: DEdge; reverse: boolean } | undefined {
  const fwd = d.edges.find((e) => e.from === from && e.to === to);
  if (fwd) return { edge: fwd, reverse: false };
  const back = d.edges.find((e) => e.from === to && e.to === from);
  if (back) return { edge: back, reverse: true };
  return undefined;
}

export function uniqueId(base: string, taken: Set<string>): string {
  const clean = base.toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '') || 'node';
  const start = /^[a-z_]/.test(clean) ? clean : `n_${clean}`;
  if (!taken.has(start)) return start;
  let i = 2;
  while (taken.has(`${start}${i}`)) i++;
  return `${start}${i}`;
}

export function allIds(d: Diagram): Set<string> {
  return new Set([...d.nodes.map((n) => n.id), ...d.groups.map((g) => g.id)]);
}
