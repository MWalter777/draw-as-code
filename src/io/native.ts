import type { Diagram } from '../model/types';
import { NODE_H, NODE_W, uid } from '../model/types';

export const FORMAT = 'draw-as-code';
export const FORMAT_VERSION = 1;

export function exportNative(d: Diagram): string {
  return JSON.stringify({ format: FORMAT, version: FORMAT_VERSION, diagram: d }, null, 2);
}

export function isNative(text: string): boolean {
  return /"format"\s*:\s*"draw-as-code"/.test(text.slice(0, 200));
}

/** Parse and validate a .dac.json file, filling in defaults for anything missing. */
export function importNative(text: string): Diagram {
  const raw = JSON.parse(text);
  if (raw?.format !== FORMAT) throw new Error('Not a draw-as-code file');
  if (typeof raw.version !== 'number' || raw.version > FORMAT_VERSION) throw new Error(`Unsupported file version ${raw.version}`);
  const d = raw.diagram ?? {};
  const arr = (v: unknown) => (Array.isArray(v) ? v : []);
  return {
    version: 1,
    id: typeof d.id === 'string' ? d.id : uid(),
    name: typeof d.name === 'string' ? d.name : 'Imported diagram',
    direction: d.direction === 'TB' ? 'TB' : 'LR',
    nodes: arr(d.nodes).filter((n: any) => typeof n?.id === 'string').map((n: any) => ({
      id: n.id, kind: n.kind ?? 'box', label: String(n.label ?? n.id),
      x: Number(n.x) || 0, y: Number(n.y) || 0, w: Number(n.w) || NODE_W, h: Number(n.h) || NODE_H,
      ...(n.groupId ? { groupId: String(n.groupId) } : {}), ...(n.color ? { color: String(n.color) } : {}), ...(n.comment ? { comment: String(n.comment) } : {}),
    })),
    groups: arr(d.groups).filter((g: any) => typeof g?.id === 'string').map((g: any) => ({
      id: g.id, kind: g.kind ?? 'group', label: String(g.label ?? g.id),
      x: Number(g.x) || 0, y: Number(g.y) || 0, w: Number(g.w) || 240, h: Number(g.h) || 140,
      ...(g.parentId ? { parentId: String(g.parentId) } : {}), ...(g.sized ? { sized: true } : {}),
    })),
    edges: arr(d.edges).filter((e: any) => e?.from && e?.to).map((e: any) => ({
      id: String(e.id ?? `${e.from}->${e.to}`), from: String(e.from), to: String(e.to),
      style: e.style === 'async' || e.style === 'emphasis' ? e.style : 'sync', ...(e.label ? { label: String(e.label) } : {}),
    })),
    flows: arr(d.flows).map((f: any) => ({
      id: String(f.id ?? uid()), name: String(f.name ?? 'Flow'), color: String(f.color ?? '#22c55e'),
      steps: arr(f.steps).filter((s: any) => s?.from && s?.to).map((s: any) => ({
        from: String(s.from), to: String(s.to),
        ...(s.label ? { label: String(s.label) } : {}), ...(s.duration ? { duration: Number(s.duration) } : {}), ...(s.parallel ? { parallel: true } : {}), ...(Number(s.delay) > 0 ? { delay: Number(s.delay) } : {}), ...(s.note ? { note: String(s.note) } : {}),
      })),
    })),
  };
}
