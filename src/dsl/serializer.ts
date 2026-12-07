import type { DGroup, Diagram } from '../model/types';
import { DEFAULT_STEP_MS } from '../model/types';

const quote = (s: string) => `"${s.replace(/\s*\n\s*/g, ' ').replace(/\\/g,'\\\\').replace(/"/g, '\\"')}"`;
const SAFE_ID = /^[A-Za-z0-9_][A-Za-z0-9_.\-]*$/;

/** Canonical DSL text for a diagram. Positions are intentionally not written. */
export function serialize(d: Diagram): string {
  const out: string[] = [];
  out.push(`title ${quote(d.name)}`);
  out.push(`direction ${d.direction}`);
  out.push('');

  const nodeLine = (n: Diagram['nodes'][number], indent: string) => {
    let s = `${indent}${n.kind} ${n.id}`;
    if (n.label !== n.id) s += ` ${quote(n.label)}`;
    if (n.color) s += ` color=${n.color}`;
    if (n.comment) s += ` comment=${quote(n.comment)}`;
    if (n.fields?.length) s += ` {\n${n.fields.map((f) => `${indent}  ${f}`).join('\n')}\n${indent}}`;
    return s;
  };

  const groupIds = new Set(d.groups.map((g) => g.id));
  const emitGroup = (g: DGroup, depth: number) => {
    const ind = '  '.repeat(depth);
    out.push(`${ind}${g.kind} ${g.id}${g.label !== g.id ? ` ${quote(g.label)}` : ''} {`);
    for (const n of d.nodes) if (n.groupId === g.id) out.push(nodeLine(n, ind + '  '));
    for (const c of d.groups) if (c.parentId === g.id) emitGroup(c, depth + 1);
    out.push(`${ind}}`);
  };

  const topNodes = d.nodes.filter((n) => !n.groupId || !groupIds.has(n.groupId));
  for (const n of topNodes) out.push(nodeLine(n, ''));
  for (const g of d.groups) if (!g.parentId || !groupIds.has(g.parentId)) emitGroup(g, 0);

  if (d.edges.length) {
    out.push('');
    for (const e of d.edges) {
      const arrow = e.style === 'async' ? '~>' : e.style === 'emphasis' ? '=>' : '->';
      const label = e.label && /#|\/\/|"|^\s|\s$/.test(e.label) ? quote(e.label) : e.label;
      out.push(`${e.from} ${arrow} ${e.to}${label ? ` : ${label}` : ''}`);
    }
  }

  for (const f of d.flows) {
    out.push('');
    out.push(`flow ${quote(f.name)} color=${f.color} {`);
    f.steps.forEach((s, i) => {
      let line = `  ${s.parallel && i > 0 ? '& ' : ''}${s.from} -> ${s.to}`;
      if (s.label) line += ` ${quote(s.label)}`;
      if (s.duration && s.duration !== DEFAULT_STEP_MS) line += ` ${s.duration}ms`;
      if (s.delay) line += ` delay=${s.delay}ms`;
      if (s.note) line += ` note=${quote(s.note)}`;
      out.push(line);
    });
    out.push('}');
  }
  return out.join('\n') + '\n';
}

export function isSafeId(id: string) {
  return SAFE_ID.test(id);
}
