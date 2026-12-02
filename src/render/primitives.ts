// SVG string builders shared by the live canvas and every exporter, so they look identical.
import type { DEdge, DGroup, DNode, Point, Rect } from '../model/types';
import { GROUP_BY_KIND, nodeColor, shapeOf } from '../library/shapes';
import { arrowHead, labelSize, type EdgeGeom } from './edgePath';
import { FONT, type Palette } from './theme';
import { GROUP_ICONS, iconSvg } from './icons';
import { groupTitle, shapeTitle } from '../i18n';

export const escXml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function truncate(s: string, maxChars: number) {
  return s.length > maxChars ? s.slice(0, Math.max(1, maxChars - 1)) + '…' : s;
}

const safeId = (s: string) => s.replace(/[^A-Za-z0-9_-]/g, '_');

/** A node card drawn at local origin (0,0). */
export function nodeMarkup(n: DNode, p: Palette, opts: { idPrefix?: string; selected?: boolean; shadow?: boolean } = {}): string {
  const { c1, c2 } = nodeColor(n.kind, n.color);
  const shape = shapeOf(n.kind);
  const gid = `${opts.idPrefix ?? 'n'}-g-${safeId(n.id)}`;
  const w = n.w, h = n.h;
  const tile = Math.min(40, h - 20);
  const ty = (h - tile) / 2;
  const tx = 12;
  const textX = tx + tile + 12;
  const maxChars = Math.floor((w - textX - 10) / 7.2);
  // Slightly long labels (code such as "swap a[j], a[j+1]") shrink a little before being cut.
  const fs = n.label.length > maxChars ? Math.max(10.5, (13.5 * maxChars) / n.label.length) : 13.5;
  const labelChars = Math.floor((maxChars * 13.5) / fs);
  const stroke = opts.selected ? p.accent : p.nodeStroke;
  if (n.kind === 'usecase') return useCaseMarkup(n, p, c1, opts);
  if (n.kind === 'actor') return actorMarkup(n, p, c1, opts);
  // Flowchart cues: start/end are rounded "terminals", a decision gets a diamond badge.
  const rx = n.kind === 'start' || n.kind === 'end' ? Math.min(h / 2, 32) : 14;
  const c = tx + tile / 2, m = ty + tile / 2, r = tile / 2 + 3;
  const badge = n.kind === 'decision'
    ? `<path d="M${c} ${m - r}L${c + r} ${m}L${c} ${m + r}L${c - r} ${m}Z" fill="url(#${gid})" stroke-linejoin="round"/>`
    : `<rect x="${tx}" y="${ty}" width="${tile}" height="${tile}" rx="${n.kind === 'start' || n.kind === 'end' || n.kind === 'vertex' || n.kind === 'treenode' ? tile / 2 : 10}" fill="url(#${gid})"/>`;
  return [
    `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c2}"/><stop offset="1" stop-color="${c1}"/></linearGradient></defs>`,
    opts.shadow ? `<rect x="0" y="3" width="${w}" height="${h}" rx="${rx}" fill="${p.shadow}" filter="url(#${opts.idPrefix ?? 'n'}-blur)"/>` : '',
    `<rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="${rx}" fill="${p.nodeFill}" stroke="${stroke}" stroke-width="${opts.selected ? 2 : 1}"/>`,
    badge,
    n.kind === 'decision'
      ? iconSvg(shape.icon, c - 9, m - 9, 18, '#ffffff', 2.2)
      : iconSvg(shape.icon, tx + (tile - 22) / 2, ty + (tile - 22) / 2, 22, '#ffffff', 2),
    `<text x="${textX}" y="${h / 2 - 3}" font-family="${FONT}" font-size="${+fs.toFixed(2)}" font-weight="600" fill="${p.text}">${escXml(truncate(n.label, labelChars))}</text>`,
    `<text x="${textX}" y="${h / 2 + 14}" font-family="${FONT}" font-size="11" fill="${p.subtext}">${escXml(truncate(shapeTitle(n.kind), maxChars + 2))}</text>`,
  ].join('');
}

/** Splits a label into at most two lines of about `max` characters (the second is cut with "…"). */
function twoLines(s: string, max: number): string[] {
  if (s.length <= max) return [s];
  const cut = s.lastIndexOf(' ', max);
  const at = cut > max * 0.4 ? cut : max;
  return [s.slice(0, at).trim(), truncate(s.slice(at).trim(), max)];
}

type MarkupOpts = { idPrefix?: string; selected?: boolean; shadow?: boolean };

/** UML use case: an ellipse with its name centred inside. */
function useCaseMarkup(n: DNode, p: Palette, color: string, opts: MarkupOpts): string {
  const w = n.w, h = n.h, cx = w / 2, cy = h / 2;
  const lines = twoLines(n.label, Math.floor((w - 40) / 7));
  const fs = lines.length > 1 ? 12.5 : 13.5;
  const y0 = cy - ((lines.length - 1) * (fs + 3)) / 2 + fs * 0.36;
  return [
    opts.shadow ? `<ellipse cx="${cx}" cy="${cy + 3}" rx="${w / 2}" ry="${h / 2}" fill="${p.shadow}" filter="url(#${opts.idPrefix ?? 'n'}-blur)"/>` : '',
    `<ellipse cx="${cx}" cy="${cy}" rx="${w / 2 - 1}" ry="${h / 2 - 1}" fill="${p.nodeFill}" stroke="${opts.selected ? p.accent : color}" stroke-width="${opts.selected ? 2.2 : 1.6}"/>`,
    ...lines.map((l, i) => `<text x="${cx}" y="${+(y0 + i * (fs + 3)).toFixed(2)}" text-anchor="middle" font-family="${FONT}" font-size="${fs}" font-weight="600" fill="${p.text}">${escXml(l)}</text>`),
  ].join('');
}

/** UML actor: a stick figure with the name beside it, and no card (actors live outside the system). */
function actorMarkup(n: DNode, p: Palette, color: string, opts: MarkupOpts): string {
  const w = n.w, h = n.h, x = 28, top = h / 2 - 24;
  const textX = 56;
  const maxChars = Math.floor((w - textX - 6) / 7.2);
  // Long names wrap onto a second line (and then the "Actor" subtitle is left out).
  const lines = twoLines(n.label, maxChars);
  const text = lines.length > 1
    ? lines.map((l, i) => `<text x="${textX}" y="${h / 2 - 4 + i * 16}" font-family="${FONT}" font-size="13" font-weight="600" fill="${p.text}">${escXml(l)}</text>`).join('')
    : `<text x="${textX}" y="${h / 2 - 3}" font-family="${FONT}" font-size="13.5" font-weight="600" fill="${p.text}">${escXml(n.label)}</text>` +
      `<text x="${textX}" y="${h / 2 + 14}" font-family="${FONT}" font-size="11" fill="${p.subtext}">${escXml(truncate(shapeTitle(n.kind), maxChars + 2))}</text>`;
  return [
    // Invisible hit area, outlined only when selected.
    `<rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="14" fill="${p.nodeFill}" fill-opacity="0.001" stroke="${opts.selected ? p.accent : 'none'}" stroke-width="2" stroke-dasharray="6 4"/>`,
    `<g fill="none" stroke="${color}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">`,
    `<circle cx="${x}" cy="${top + 8}" r="7.5" fill="${p.nodeFill}"/>`,
    `<path d="M${x} ${top + 15.5}V${top + 33}M${x - 13} ${top + 22}H${x + 13}M${x} ${top + 33}L${x - 10} ${top + 47}M${x} ${top + 33}L${x + 10} ${top + 47}"/>`,
    '</g>',
    text,
  ].join('');
}

/** A group container drawn at local origin. */
export function groupMarkup(g: DGroup, r: Rect, p: Palette, opts: { selected?: boolean } = {}): string {
  const def = GROUP_BY_KIND.get(g.kind) ?? GROUP_BY_KIND.get('group')!;
  const c = def.color;
  const labelW = Math.round(g.label.length * 7.2 + 44);
  return [
    `<rect x="0.75" y="0.75" width="${r.w - 1.5}" height="${r.h - 1.5}" rx="18" fill="${c}" fill-opacity="${p.groupFillOpacity}" stroke="${opts.selected ? p.accent : c}" stroke-opacity="${opts.selected ? 1 : 0.55}" stroke-width="${opts.selected ? 2 : 1.5}" stroke-dasharray="${opts.selected ? '' : '7 5'}"/>`,
    `<rect x="12" y="9" width="${labelW}" height="22" rx="11" fill="${c}" fill-opacity="0.14"/>`,
    iconSvg(GROUP_ICONS[g.kind] ?? 'Square', 19, 13, 14, c, 2.2),
    `<text x="39" y="24.5" font-family="${FONT}" font-size="12" font-weight="650" fill="${c}">${escXml(g.label)}</text>`,
    `<text x="${12 + labelW + 8}" y="24.5" font-family="${FONT}" font-size="10" font-weight="600" letter-spacing="0.08em" fill="${c}" fill-opacity="0.7">${escXml(groupTitle(def.kind).toUpperCase())}</text>`,
  ].join('');
}

/** An edge in absolute coordinates. */
export function edgeMarkup(
  e: DEdge, g: EdgeGeom, p: Palette,
  opts: { selected?: boolean; ambient?: boolean; active?: string; hover?: boolean } = {},
): string {
  const color = opts.selected ? p.accent : opts.active ?? (e.style === 'emphasis' ? p.edgeEmphasis : p.edge);
  const width = e.style === 'emphasis' ? 2.6 : opts.active ? 2.2 : 1.7;
  const dash = e.style === 'async' ? ' stroke-dasharray="7 6"' : '';
  let out = '<g>';
  if (opts.active) out += `<path d="${g.d}" fill="none" stroke="${opts.active}" stroke-opacity="0.22" stroke-width="10" stroke-linecap="round"/>`;
  else if (e.style === 'emphasis' || opts.hover || opts.selected) out += `<path d="${g.d}" fill="none" stroke="${color}" stroke-opacity="0.16" stroke-width="8" stroke-linecap="round"/>`;
  out += `<path d="${g.d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round"${dash}${opts.ambient && e.style === 'async' ? ' class="dac-march"' : ''}/>`;
  if (opts.ambient && e.style !== 'async') {
    out += `<path d="${g.d}" fill="none" stroke="${color}" stroke-width="${width + 1.4}" stroke-linecap="round" stroke-dasharray="0.1 18" class="dac-dots" opacity="0.9"/>`;
  }
  out += `<path d="${arrowHead(g)}" fill="${color}"/>`;
  if (e.label) out += labelPill(e.label, g.mid, p);
  return out + '</g>';
}

export function labelPill(text: string, at: Point, p: Palette): string {
  const { w, h } = labelSize(text);
  return `<rect x="${at.x - w / 2}" y="${at.y - h / 2}" width="${w}" height="${h}" rx="10" fill="${p.labelBg}" stroke="${p.labelStroke}"/>` +
    `<text x="${at.x}" y="${at.y + 4}" text-anchor="middle" font-family="${FONT}" font-size="11" font-weight="500" fill="${p.labelText}">${escXml(text)}</text>`;
}

export interface PacketDraw { x: number; y: number; color: string; label?: string; trail: { x: number; y: number; o: number }[] }
export interface PulseDraw { rect: Rect; color: string; intensity: number }

export function packetMarkup(pk: PacketDraw): string {
  let out = '';
  for (const t of pk.trail) out += `<circle cx="${t.x}" cy="${t.y}" r="${3.5}" fill="${pk.color}" opacity="${t.o.toFixed(2)}"/>`;
  out += `<circle cx="${pk.x}" cy="${pk.y}" r="13" fill="${pk.color}" opacity="0.18"/>`;
  out += `<circle cx="${pk.x}" cy="${pk.y}" r="7" fill="${pk.color}" stroke="#ffffff" stroke-width="2"/>`;
  if (pk.label) {
    const { w } = labelSize(pk.label);
    const lx = pk.x - w / 2, ly = pk.y - 34;
    out += `<rect x="${lx}" y="${ly}" width="${w}" height="20" rx="10" fill="${pk.color}"/>`;
    out += `<text x="${pk.x}" y="${ly + 14}" text-anchor="middle" font-family="${FONT}" font-size="11" font-weight="600" fill="#ffffff">${escXml(pk.label)}</text>`;
  }
  return out;
}

export function pulseMarkup(pl: PulseDraw): string {
  const grow = 3 + (1 - pl.intensity) * 9;
  const r = pl.rect;
  return `<rect x="${r.x - grow}" y="${r.y - grow}" width="${r.w + grow * 2}" height="${r.h + grow * 2}" rx="${14 + grow}" fill="none" stroke="${pl.color}" stroke-width="2.5" opacity="${(pl.intensity * 0.9).toFixed(2)}"/>`;
}
