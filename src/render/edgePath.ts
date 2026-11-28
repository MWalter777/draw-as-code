import type { DEdge, Diagram, Point, Rect } from '../model/types';

export interface EdgeGeom {
  p0: Point; p1: Point; p2: Point; p3: Point;
  /** SVG path data (ends slightly before p3 to leave room for the arrow tip). */
  d: string;
  mid: Point;
  /** Cumulative arc-length table for uniform-speed sampling. */
  lut: { t: number; len: number }[];
  length: number;
}

const ARROW = 9;

function cubic(p0: Point, p1: Point, p2: Point, p3: Point, t: number): Point {
  const u = 1 - t;
  const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, e = t * t * t;
  return { x: a * p0.x + b * p1.x + c * p2.x + e * p3.x, y: a * p0.y + b * p1.y + c * p2.y + e * p3.y };
}

export function edgeGeometry(a: Rect, b: Rect, offset = 0): EdgeGeom {
  const ca = { x: a.x + a.w / 2, y: a.y + a.h / 2 };
  const cb = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
  const dx = cb.x - ca.x, dy = cb.y - ca.y;
  const horizontal = Math.abs(dx) / (a.w + b.w) >= Math.abs(dy) / (a.h + b.h);
  let p0: Point, p3: Point, p1: Point, p2: Point;
  if (horizontal) {
    const s = dx >= 0 ? 1 : -1;
    p0 = { x: s > 0 ? a.x + a.w : a.x, y: ca.y + offset };
    p3 = { x: s > 0 ? b.x : b.x + b.w, y: cb.y + offset };
    const k = Math.max(36, Math.abs(p3.x - p0.x) * 0.5);
    p1 = { x: p0.x + k * s, y: p0.y };
    p2 = { x: p3.x - k * s, y: p3.y };
  } else {
    const s = dy >= 0 ? 1 : -1;
    p0 = { x: ca.x + offset, y: s > 0 ? a.y + a.h : a.y };
    p3 = { x: cb.x + offset, y: s > 0 ? b.y : b.y + b.h };
    const k = Math.max(30, Math.abs(p3.y - p0.y) * 0.5);
    p1 = { x: p0.x, y: p0.y + k * s };
    p2 = { x: p3.x, y: p3.y - k * s };
  }
  // Build arc-length table.
  const N = 40;
  const lut: { t: number; len: number }[] = [{ t: 0, len: 0 }];
  let prev = p0, len = 0;
  for (let i = 1; i <= N; i++) {
    const t = i / N;
    const p = cubic(p0, p1, p2, p3, t);
    len += Math.hypot(p.x - prev.x, p.y - prev.y);
    lut.push({ t, len });
    prev = p;
  }
  // Pull the visible end back so the arrow tip lands on the node border.
  const tail = pointAtFraction({ p0, p1, p2, p3, lut, length: len } as EdgeGeom, Math.max(0, 1 - ARROW / Math.max(len, 1)));
  const d = `M${f(p0.x)},${f(p0.y)} C${f(p1.x)},${f(p1.y)} ${f(p2.x)},${f(p2.y)} ${f(tail.x)},${f(tail.y)}`;
  const g: EdgeGeom = { p0, p1, p2, p3, d, mid: { x: 0, y: 0 }, lut, length: len };
  g.mid = pointAtFraction(g, 0.5);
  return g;
}

/** Point at a fraction (0..1) of the curve's arc length. */
export function pointAtFraction(g: Pick<EdgeGeom, 'p0' | 'p1' | 'p2' | 'p3' | 'lut' | 'length'>, frac: number): Point {
  const target = Math.min(1, Math.max(0, frac)) * g.length;
  const lut = g.lut;
  let i = 1;
  while (i < lut.length - 1 && lut[i].len < target) i++;
  const a = lut[i - 1], b = lut[i];
  const span = b.len - a.len || 1;
  const t = a.t + ((target - a.len) / span) * (b.t - a.t);
  return cubic(g.p0, g.p1, g.p2, g.p3, t);
}

export function arrowHead(g: EdgeGeom): string {
  const tip = g.p3;
  const back = pointAtFraction(g, Math.max(0, 1 - ARROW / Math.max(g.length, 1)));
  let ux = tip.x - back.x, uy = tip.y - back.y;
  const l = Math.hypot(ux, uy) || 1;
  ux /= l; uy /= l;
  const bx = tip.x - ux * ARROW, by = tip.y - uy * ARROW;
  const w = 5;
  return `M${f(tip.x)},${f(tip.y)} L${f(bx - uy * w)},${f(by + ux * w)} L${f(bx + uy * w)},${f(by - ux * w)} Z`;
}

/** Geometry for an edge in the context of its diagram (handles opposite-direction pairs). */
export function edgeGeomFor(d: Diagram, e: DEdge, rects: Map<string, Rect>): EdgeGeom | undefined {
  const a = rects.get(e.from), b = rects.get(e.to);
  if (!a || !b || e.from === e.to) return undefined;
  const twin = d.edges.some((o) => o.from === e.to && o.to === e.from);
  return edgeGeometry(a, b, twin ? (e.from < e.to ? -9 : 9) : 0);
}

export function labelSize(text: string): { w: number; h: number } {
  return { w: Math.round(text.length * 6.3 + 16), h: 20 };
}

function f(n: number) {
  return Math.round(n * 10) / 10;
}
