import type { Diagram, Rect } from '../model/types';
import { computeGroupRects, groupDepth, union } from '../model/geometry';
import { edgeGeomFor, labelSize } from './edgePath';
import { edgeMarkup, escXml, groupMarkup, nodeMarkup, packetMarkup, pulseMarkup } from './primitives';
import { FONT, PALETTES, type Palette, type ThemeName } from './theme';
import { buildTimeline, captionAt, commentsAt, sampleTimeline, type Caption, type CommentBubble, type Timeline } from '../animation/timeline';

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
  /** Reserve a bar under the diagram and draw the step narration in it (flows with notes only). */
  captions?: boolean;
}

/** Height of the narration bar added under animated exports. */
export const CAPTION_H = 84;
/** Headroom above the diagram for node comment bubbles in exports. */
export const BUBBLE_ROOM = 78;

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
  const flow = o.flowId !== undefined ? d.flows.find((f) => f.id === o.flowId) : undefined;
  const timeline = flow ? o.timeline ?? buildTimeline(d, flow) : undefined;
  const withCaptions = Boolean(o.captions && flow?.steps.some((s) => s.note));
  const withComments = Boolean(o.captions && flow && d.nodes.some((n) => n.comment?.trim()));
  const top = (o.flowId ? 24 : 0) + (withComments ? BUBBLE_ROOM : 0);
  // Leave headroom for packet labels / comment bubbles above the top row, and room for captions below.
  const frame = o.frame ?? {
    x: b.x - pad, y: b.y - pad - top,
    w: Math.max(b.w + pad * 2, withCaptions ? 520 : 0),
    h: b.h + pad * 2 + top + (withCaptions ? CAPTION_H : 0),
  };
  if (withCaptions && frame.w > b.w + pad * 2) frame.x = b.x + b.w / 2 - frame.w / 2;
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
  if (timeline && o.time !== undefined) frameData = sampleTimeline(timeline, o.time);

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
  if (withComments && timeline && flow && o.time !== undefined) {
    for (const c of commentsAt(d, timeline, o.time)) parts.push(commentBubbleMarkup(c, flow.color, p));
  }
  if (withCaptions && timeline && flow) {
    const c = captionAt(timeline, o.time ?? 0);
    if (c) parts.push(captionMarkup(c, flow.color, frame, p));
  }
  parts.push('</svg>');
  return { svg: parts.join(''), width: W, height: H, frame };
}

/** Wrap text into at most `maxLines` lines of about `width` characters. */
export function wrap(text: string, width: number, maxLines: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    if ((line + ' ' + word).trim().length > width && line) { lines.push(line); line = word; } else line = (line + ' ' + word).trim();
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    lines[maxLines - 1] = lines[maxLines - 1].replace(/.{0,2}$/, '') + '…';
  }
  return lines;
}

function captionMarkup(c: Caption, color: string, frame: Rect, p: Palette): string {
  const m = 16;
  const x = frame.x + m, w = frame.w - m * 2, h = CAPTION_H - m;
  const y = frame.y + frame.h - CAPTION_H;
  const lines = wrap(c.text, Math.max(20, Math.floor((w - 40) / 7.6)), 2);
  const top = y + (lines.length > 1 ? 30 : 39);
  return [
    `<g>`,
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="${p.nodeFill}" stroke="${p.nodeStroke}"/>`,
    `<rect x="${x}" y="${y}" width="5" height="${h}" rx="2.5" fill="${color}"/>`,
    `<text x="${x + 20}" y="${y + 18}" font-family="${FONT}" font-size="10.5" font-weight="700" letter-spacing="0.06em" fill="${color}">STEP ${c.step}/${c.total}</text>`,
    ...lines.map((l, i) => `<text x="${x + 20}" y="${top + i * 19}" font-family="${FONT}" font-size="14" fill="${p.text}">${escXml(l)}</text>`),
    `</g>`,
  ].join('');
}

/** Speech bubble above a node with the user's comment (flow coordinates). */
export function commentBubbleMarkup(c: CommentBubble, color: string, p: Palette): string {
  const lines = wrap(c.text, 34, 3);
  const longest = Math.max(...lines.map((l) => l.length));
  const w = Math.round(Math.min(250, Math.max(110, longest * 6.3 + 26)));
  const h = lines.length * 15 + 14;
  const cx = c.rect.x + c.rect.w / 2;
  const x = cx - w / 2, y = c.rect.y - h - 12;
  return [
    `<g class="dac-bubble" data-node="${escXml(c.id)}">`,
    `<path d="M${cx - 7},${y + h - 1} L${cx},${y + h + 8} L${cx + 7},${y + h - 1} Z" fill="${p.nodeFill}" stroke="${color}" stroke-width="1.5"/>`,
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9" fill="${p.nodeFill}" stroke="${color}" stroke-width="1.5"/>`,
    `<rect x="${cx - 6}" y="${y + h - 2}" width="12" height="3" fill="${p.nodeFill}"/>`,
    ...lines.map((l, i) => `<text x="${x + 12}" y="${y + 19 + i * 15}" font-family="${FONT}" font-size="11.5" fill="${p.text}">${escXml(l)}</text>`),
    `</g>`,
  ].join('');
}
