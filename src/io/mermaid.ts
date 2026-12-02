import type { DEdge, DGroup, DNode, Diagram, EdgeStyle, NodeKind } from '../model/types';
import { NODE_H, NODE_W, uid } from '../model/types';
import { inferKind } from '../library/shapes';
import { uniqueId } from '../model/geometry';

// Mermaid flowchart import/export (the common subset: nodes, shapes, edges, labels, subgraphs).

interface ShapeSpec { open: string; close: string; kind?: NodeKind }
// Order matters: longer openers first.
const SHAPES: ShapeSpec[] = [
  { open: '([', close: '])', kind: 'start' },
  { open: '[(', close: ')]', kind: 'database' },
  { open: '[[', close: ']]' },
  { open: '((', close: '))', kind: 'user' },
  { open: '{{', close: '}}', kind: 'gateway' },
  { open: '[/', close: '/]' },
  { open: '[\\', close: '\\]' },
  { open: '>', close: ']', kind: 'queue' },
  { open: '[', close: ']' },
  { open: '(', close: ')' },
  { open: '{', close: '}', kind: 'decision' },
];

const EDGE_RE = /^(<?)(-->|---|-\.->|-\.-|==>|===|--[ox]|~~~)(\|([^|]*)\|)?/;
const EDGE_TEXT_RE = /^(--|-\.|==)\s+(.+?)\s+(-->|---|\.->|\.-|==>|===)/;
// Ids may contain '-', but never swallow the start of an arrow ("A-->B").
const ID_RE = /^[A-Za-z0-9_](?:\w|-(?=\w))*/;

export interface MermaidResult { diagram: Diagram; warnings: string[] }

export function isMermaid(text: string): boolean {
  return /^\s*(%%.*\n\s*)*(flowchart|graph)\s+(TB|TD|BT|LR|RL)?/i.test(text);
}

export function importMermaid(text: string): MermaidResult {
  const warnings: string[] = [];
  const d: Diagram = { version: 1, id: uid(), name: 'Mermaid import', direction: 'LR', nodes: [], groups: [], edges: [], flows: [] };
  const nodes = new Map<string, DNode>();
  const groupStack: DGroup[] = [];
  const explicitKind = new Set<string>();
  const ensure = (id: string, label?: string, kind?: NodeKind) => {
    let n = nodes.get(id);
    if (!n) {
      n = { id, kind: 'service', label: id, x: 0, y: 0, w: NODE_W, h: NODE_H };
      const g = groupStack[groupStack.length - 1];
      if (g) n.groupId = g.id;
      nodes.set(id, n);
      d.nodes.push(n);
    }
    if (label !== undefined) n.label = label;
    if (kind) { n.kind = kind; explicitKind.add(id); }
    return n;
  };

  const statements = text
    .replace(/%%.*$/gm, '')
    .split(/\n|;/)
    .map((s) => s.trim())
    .filter(Boolean);

  for (const st of statements) {
    let m: RegExpExecArray | null;
    if ((m = /^(flowchart|graph)\s*(TB|TD|BT|LR|RL)?/i.exec(st))) {
      const dir = (m[2] ?? 'TB').toUpperCase();
      d.direction = dir === 'LR' || dir === 'RL' ? 'LR' : 'TB';
      continue;
    }
    if ((m = /^subgraph\s+(.+)$/.exec(st))) {
      const rest = m[1].trim();
      let id: string, label: string;
      const br = /^([\w\-]+)\s*\[\s*"?(.*?)"?\s*\]$/.exec(rest);
      if (br) { id = br[1]; label = br[2]; }
      else if (/^".*"$/.test(rest)) { label = rest.slice(1, -1); id = uniqueId(label, new Set(d.groups.map((g) => g.id))); }
      else { id = rest.replace(/\s+/g, '_'); label = rest; }
      const g: DGroup = { id: uniqueId(id, new Set([...d.groups.map((x) => x.id), ...nodes.keys()])), kind: 'group', label, x: 0, y: 0, w: 240, h: 140 };
      const parent = groupStack[groupStack.length - 1];
      if (parent) g.parentId = parent.id;
      d.groups.push(g);
      groupStack.push(g);
      continue;
    }
    if (st === 'end') { groupStack.pop(); continue; }
    if (/^(classDef|class|style|linkStyle|click|direction)\b/.test(st)) continue;
    parseChain(st);
  }

  // Resolve node/group id clashes: a subgraph named like a node keeps its node.
  // A recognisable label ("Postgres", "Load Balancer") beats the shape hint; the shape is the fallback.
  for (const n of d.nodes) {
    const fromLabel = inferKind(`${n.label} ${n.id}`, 'box');
    if (fromLabel !== 'box') n.kind = fromLabel;
    else if (!explicitKind.has(n.id)) n.kind = 'service';
  }
  return { diagram: d, warnings };

  function readNode(s: string): { ids: { id: string; label?: string; kind?: NodeKind }[]; rest: string } | undefined {
    const ids: { id: string; label?: string; kind?: NodeKind }[] = [];
    let rest = s;
    for (;;) {
      rest = rest.trimStart();
      const idm = ID_RE.exec(rest);
      if (!idm) return ids.length ? { ids, rest } : undefined;
      const id = idm[0];
      rest = rest.slice(id.length);
      let label: string | undefined;
      let kind: NodeKind | undefined;
      for (const sh of SHAPES) {
        if (rest.startsWith(sh.open)) {
          const end = rest.indexOf(sh.close, sh.open.length);
          if (end < 0) break;
          label = rest.slice(sh.open.length, end).trim();
          if (/^".*"$/.test(label)) label = label.slice(1, -1);
          label = label.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '').trim();
          kind = sh.kind;
          rest = rest.slice(end + sh.close.length);
          break;
        }
      }
      rest = rest.replace(/^:::[\w-]+/, '');
      ids.push({ id, label, kind });
      const amp = /^\s*&\s*/.exec(rest);
      if (amp) { rest = rest.slice(amp[0].length); continue; }
      return { ids, rest };
    }
  }

  function parseChain(st: string) {
    const first = readNode(st);
    if (!first) { warnings.push(`Skipped: ${st}`); return; }
    for (const n of first.ids) ensure(n.id, n.label, n.kind);
    let left = first.ids.map((x) => x.id);
    let rest = first.rest.trim();
    while (rest) {
      let style: EdgeStyle = 'sync';
      let label: string | undefined;
      let m = EDGE_TEXT_RE.exec(rest);
      let op: string;
      if (m) { op = m[1] + m[3]; label = m[2].replace(/^"|"$/g, ''); rest = rest.slice(m[0].length); }
      else if ((m = EDGE_RE.exec(rest))) { op = m[2]; label = m[4]?.trim().replace(/^"|"$/g, '') || undefined; rest = rest.slice(m[0].length); }
      else { warnings.push(`Could not parse: ${rest}`); return; }
      if (op.includes('.')) style = 'async';
      else if (op.includes('=')) style = 'emphasis';
      if (op === '~~~') { const nx = readNode(rest); rest = nx?.rest.trim() ?? ''; if (nx) for (const n of nx.ids) ensure(n.id, n.label, n.kind); continue; }
      const next = readNode(rest);
      if (!next) { warnings.push(`Edge without target: ${st}`); return; }
      for (const n of next.ids) ensure(n.id, n.label, n.kind);
      for (const a of left) for (const b of next.ids) addEdge(a, b.id, style, label);
      left = next.ids.map((x) => x.id);
      rest = next.rest.trim();
    }
  }

  function addEdge(from: string, to: string, style: EdgeStyle, label?: string) {
    const id = `${from}->${to}`;
    if (d.edges.some((e) => e.id === id)) return;
    const e: DEdge = { id, from, to, style };
    if (label) e.label = label;
    d.edges.push(e);
  }
}

const MERMAID_SHAPE: Partial<Record<NodeKind, [string, string]>> = {
  database: ['[(', ')]'], nosql: ['[(', ')]'], user: ['((', '))'], gateway: ['{{', '}}'], loadbalancer: ['{{', '}}'],
  queue: ['>', ']'], topic: ['>', ']'], browser: ['([', '])'], mobile: ['([', '])'], external: ['[/', '/]'],
  actor: ['((', '))'], usecase: ['([', '])'],
  start: ['([', '])'], end: ['([', '])'], decision: ['{', '}'], io: ['[/', '/]'], call: ['[[', ']]'], vertex: ['((', '))'], treenode: ['((', '))'],
};

export function exportMermaid(d: Diagram): { text: string; warnings: string[] } {
  const warnings: string[] = [];
  if (d.flows.length) warnings.push('Mermaid has no equivalent of animated flows; they were not exported.');
  const ids = new Map<string, string>();
  const taken = new Set<string>();
  const mid = (id: string) => {
    let v = ids.get(id);
    if (!v) { v = uniqueId(id.replace(/[.\-]/g, '_'), taken); taken.add(v); ids.set(id, v); }
    return v;
  };
  const q = (s: string) => `"${s.replace(/"/g, '#quot;')}"`;
  const lines = [`flowchart ${d.direction}`];
  const nodeLine = (n: DNode, ind: string) => {
    const [o, c] = MERMAID_SHAPE[n.kind] ?? ['[', ']'];
    return `${ind}${mid(n.id)}${o}${q(n.label)}${c}`;
  };
  const groupIds = new Set(d.groups.map((g) => g.id));
  const emit = (g: DGroup, depth: number) => {
    const ind = '    '.repeat(depth);
    lines.push(`${ind}subgraph ${mid(g.id)}[${q(g.label)}]`);
    for (const n of d.nodes) if (n.groupId === g.id) lines.push(nodeLine(n, ind + '    '));
    for (const c of d.groups) if (c.parentId === g.id) emit(c, depth + 1);
    lines.push(`${ind}end`);
  };
  for (const n of d.nodes) if (!n.groupId || !groupIds.has(n.groupId)) lines.push(nodeLine(n, '    '));
  for (const g of d.groups) if (!g.parentId || !groupIds.has(g.parentId)) emit(g, 1);
  for (const e of d.edges) {
    const op = e.style === 'async' ? '-.->' : e.style === 'emphasis' ? '==>' : '-->';
    const label = e.label ? `|${q(e.label)}|` : '';
    lines.push(`    ${mid(e.from)} ${op}${label} ${mid(e.to)}`);
  }
  return { text: lines.join('\n') + '\n', warnings };
}
