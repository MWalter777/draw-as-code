import type { Diagram, Rect } from '../model/types';
import { computeGroupRects, groupDepth, union } from '../model/geometry';
import { edgeGeomFor, labelSize } from './edgePath';
import { edgeMarkup, groupMarkup, nodeMarkup, packetMarkup, pulseMarkup } from './primitives';
import { PALETTES, type ThemeName } from './theme';
import { buildTimeline, sampleTimeline, type Timeline } from '../animation/timeline';

export interface RenderOptions {
  theme?: ThemeName;
  padding?: number;
  background?: boolean;
  /** Draw the flow's packets at this time (ms). */
  flowId?: string;
  time?: number;
  /** Pre-built timeline (avoids rebuilding per frame). */
  timeline?: Timeline;
  /** Force a fixed frame (useful so every animation frame has the same size). */
  frame?: Rect;
  idPrefix?: string;
  dots?: boolean;
}

export interface RenderResult { svg: string; width: number; height: number; frame: Rect }

/** Bounds including edge curves and labels. */
export function contentBounds(d: Diagram): Rect {
  const groupRects = computeGroupRects(d);
  const nodeRects = new Map<string, Rect>(d.nodes.map((n) => [n.id, n]));
  const rects: Rect[] = [...d.nodes, ...groupRects.values()];
  for (const e of d.edges) {
    const g = edgeGeomFor(d, e, nodeRects);
    if (!g) continue;
    for (const p of [g.p0, g.p1, g.p2, g.p3]) rects.push({ x: p.x, y: p.y, w: 0, h: 0 });
    if (e.label) { const s = labelSize(e.label); rects.push({ x: g.mid.x - s.w / 2, y: g.mid.y - s.h / 2, w: s.w, h: s.h }); }
  }
  return union(rects);
}

/** Pure renderer: diagram (+ optional animation time) → standalone SVG string. */
export function renderToSvg(d: Diagram, o: RenderOptions = {}): RenderResult {
  const p = PALETTES[o.theme ?? 'light'];
  const pad = o.padding ?? 48;
  const prefix = o.idPrefix ?? 'x';
  const groupRects = computeGroupRects(d);
  const nodeRects = new Map<string, Rect>(d.nodes.map((n) => [n.id, n]));
  const b = contentBounds(d);
  // Leave headroom for packet labels above the top row.
  const frame = o.frame ?? { x: b.x - pad, y: b.y - pad - (o.flowId ? 24 : 0), w: b.w + pad * 2, h: b.h + pad * 2 + (o.flowId ? 24 : 0) };
  const W = Math.max(1, Math.round(frame.w)), H = Math.max(1, Math.round(frame.h));

  const parts: string[] = [];
  parts.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="${frame.x} ${frame.y} ${frame.w} ${frame.h}">`);
  parts.push(`<defs><filter id="${prefix}-blur" x="-20%" y="-20%" width="140%" height="160%"><feGaussianBlur stdDeviation="5"/></filter>`);
  if (o.dots) parts.push(`<pattern id="${prefix}-dots" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="1.2" cy="1.2" r="1.2" fill="${p.dot}"/></pattern>`);
  parts.push('</defs>');
  if (o.background !== false) {
    parts.push(`<rect x="${frame.x}" y="${frame.y}" width="${frame.w}" height="${frame.h}" fill="${p.bg}"/>`);
    if (o.dots) parts.push(`<rect x="${frame.x}" y="${frame.y}" width="${frame.w}" height="${frame.h}" fill="url(#${prefix}-dots)"/>`);
  }

  const groups = [...d.groups].sort((a, c) => groupDepth(d, a.id) - groupDepth(d, c.id));
  for (const g of groups) {
    const r = groupRects.get(g.id)!;
    parts.push(`<g transform="translate(${r.x},${r.y})">${groupMarkup(g, r, p)}</g>`);
  }

  let frameData: ReturnType<typeof sampleTimeline> | undefined;
  if (o.flowId !== undefined && o.time !== undefined) {
    const flow = d.flows.find((f) => f.id === o.flowId);
    if (flow) frameData = sampleTimeline(o.timeline ?? buildTimeline(d, flow), o.time);
  }

  for (const e of d.edges) {
    const g = edgeGeomFor(d, e, nodeRects);
    if (g) parts.push(edgeMarkup(e, g, p));
  }
  for (const n of d.nodes) {
    parts.push(`<g transform="translate(${n.x},${n.y})">${nodeMarkup(n, p, { idPrefix: prefix, shadow: true })}</g>`);
  }
  if (frameData) {
    for (const pl of frameData.pulses) parts.push(pulseMarkup(pl));
    for (const pk of frameData.packets) parts.push(packetMarkup(pk));
  }
  parts.push('</svg>');
  return { svg: parts.join(''), width: W, height: H, frame };
}
