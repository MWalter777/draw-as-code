/**
 * Rebuilds a diagram from known fields only, with the right types. Cloud diagrams can be
 * public and are rendered to SVG for other people, so nothing from a client is stored or
 * rendered as-is: numbers are numbers, colours are colours, ids and kinds are plain tokens.
 * Used by the API before storing, by the public page before rendering, and by migration
 * (so the read-back comparison checks what was really sent).
 */
import type { DEdge, DGroup, DNode, Diagram, Flow, FlowStep } from '../model/types';

type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Raw) : {});
const arr = (v: unknown, max: number): unknown[] => (Array.isArray(v) ? v.slice(0, max) : []);
const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(-1e7, Math.min(1e7, v)) : d);
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : v === undefined || v === null ? '' : String(v).slice(0, max));
/** Ids end up in SVG attributes: keep them to safe characters (the same mapping everywhere keeps references intact). */
export const cleanId = (v: unknown) => str(v, 120).replace(/[^\w.:\-]/g, '_') || '_';
const token = (v: unknown, fallback: string) => (typeof v === 'string' && /^[a-z][a-z0-9]{0,23}$/.test(v) ? v : fallback);
/** #rgb, #rrggbb(aa), or a CSS colour name. Anything else is dropped. */
export function cleanColor(v: unknown): string | undefined {
  if (typeof v !== 'string') return undefined;
  const s = v.trim();
  return /^#[0-9a-fA-F]{3,8}$/.test(s) || /^[a-zA-Z]{3,20}$/.test(s) ? s : undefined;
}

function node(v: unknown): DNode | null {
  const n = obj(v);
  if (n.id === undefined || n.id === null || n.id === '') return null;
  const out: DNode = {
    id: cleanId(n.id), kind: token(n.kind, 'box') as DNode['kind'], label: str(n.label ?? n.id, 500),
    x: num(n.x), y: num(n.y), w: num(n.w, 176), h: num(n.h, 64),
  };
  if (n.groupId) out.groupId = cleanId(n.groupId);
  const color = cleanColor(n.color);
  if (color) out.color = color;
  if (typeof n.comment === 'string' && n.comment) out.comment = str(n.comment, 4000);
  if (Array.isArray(n.fields)) out.fields = arr(n.fields, 200).map((f) => str(f, 300));
  return out;
}

function group(v: unknown): DGroup | null {
  const g = obj(v);
  if (g.id === undefined || g.id === null || g.id === '') return null;
  const out: DGroup = {
    id: cleanId(g.id), kind: token(g.kind, 'group') as DGroup['kind'], label: str(g.label ?? g.id, 300),
    x: num(g.x), y: num(g.y), w: num(g.w, 240), h: num(g.h, 140),
  };
  if (g.parentId) out.parentId = cleanId(g.parentId);
  if (g.sized === true) out.sized = true;
  return out;
}

function edge(v: unknown): DEdge | null {
  const e = obj(v);
  if (!e.from || !e.to) return null;
  const out: DEdge = {
    id: cleanId(e.id ?? `${str(e.from, 60)}->${str(e.to, 60)}`), from: cleanId(e.from), to: cleanId(e.to),
    style: e.style === 'async' || e.style === 'emphasis' ? e.style : 'sync',
  };
  if (typeof e.label === 'string' && e.label) out.label = str(e.label, 300);
  return out;
}

function step(v: unknown): FlowStep | null {
  const s = obj(v);
  if (!s.from || !s.to) return null;
  const out: FlowStep = { from: cleanId(s.from), to: cleanId(s.to) };
  if (typeof s.label === 'string' && s.label) out.label = str(s.label, 300);
  if (typeof s.duration === 'number' && s.duration > 0) out.duration = num(s.duration);
  if (s.parallel === true) out.parallel = true;
  if (typeof s.delay === 'number' && s.delay > 0) out.delay = num(s.delay);
  if (typeof s.note === 'string' && s.note) out.note = str(s.note, 2000);
  return out;
}

function flow(v: unknown): Flow {
  const f = obj(v);
  return {
    id: cleanId(f.id ?? 'flow'), name: str(f.name ?? 'Flow', 200), color: cleanColor(f.color) ?? '#22c55e',
    steps: arr(f.steps, 2000).map(step).filter((s): s is FlowStep => !!s),
  };
}

export function sanitizeDiagram(v: unknown, id?: string): Diagram {
  const d = obj(v);
  return {
    version: 1,
    id: id ?? cleanId(d.id ?? 'diagram'),
    name: str(d.name, 200).trim() || 'Untitled diagram',
    direction: d.direction === 'TB' ? 'TB' : 'LR',
    nodes: arr(d.nodes, 5000).map(node).filter((n): n is DNode => !!n),
    groups: arr(d.groups, 1000).map(group).filter((g): g is DGroup => !!g),
    edges: arr(d.edges, 10000).map(edge).filter((e): e is DEdge => !!e),
    flows: arr(d.flows, 200).map(flow),
  };
}

/** JSON with sorted keys, so two equal diagrams compare equal whatever the key order. */
export function stableJson(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stableJson).join(',')}]`;
  if (v && typeof v === 'object') {
    const o = v as Raw;
    return `{${Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${stableJson(o[k])}`).join(',')}}`;
  }
  return JSON.stringify(v) ?? 'null';
}
