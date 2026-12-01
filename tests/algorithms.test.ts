import { describe, expect, it } from 'vitest';
import { parse } from '../src/dsl/parser';
import { serialize } from '../src/dsl/serializer';
import { SHAPES } from '../src/library/shapes';
import { TEMPLATES } from '../src/library/templates';
import { importMermaid, exportMermaid } from '../src/io/mermaid';
import { nodeMarkup } from '../src/render/primitives';
import { PALETTES } from '../src/render/theme';
import { templateSeoTitle } from '../src/seo/templates';

describe('algorithms', () => {
  it('has flowchart and data-structure elements', () => {
    const algo = SHAPES.filter((s) => s.category === 'algorithm').map((s) => s.kind);
    for (const k of ['start', 'end', 'process', 'decision', 'loop', 'io', 'call', 'variable', 'array', 'stack', 'hashmap', 'treenode', 'vertex']) {
      expect(algo).toContain(k);
    }
  });

  it('ships at least 10 algorithm templates, sorting, searching, trees and graphs among them', () => {
    const ids = TEMPLATES.filter((t) => t.category === 'Algorithms').map((t) => t.id);
    expect(ids.length).toBeGreaterThanOrEqual(10);
    for (const id of ['bubble-sort', 'quicksort', 'merge-sort', 'binary-search', 'binary-search-tree', 'bfs', 'dfs', 'dijkstra']) expect(ids).toContain(id);
    for (const id of ids) expect(templateSeoTitle(TEMPLATES.find((t) => t.id === id)!)).toBeTruthy();
  });

  it('writes algorithms with code-like keywords (if, while, for, return)', () => {
    const r = parse(`direction TB
begin s "Start"
while w "while i < n"
if c "a[i] > max?"
assign set "max = a[i]"
return e "max"
s -> w
w -> c : yes
c -> set : yes
c -> w : no
set -> w
w -> e : no
flow "run" {
  s -> w
  w -> c
  c -> set "yes"
  set -> w
  w -> e "no"
}`);
    expect(r.diagnostics).toEqual([]);
    expect(r.diagram.nodes.map((n) => n.kind)).toEqual(['start', 'loop', 'decision', 'process', 'end']);
    expect(parse(serialize(r.diagram)).diagram.nodes.map((n) => n.kind)).toEqual(['start', 'loop', 'decision', 'process', 'end']);
  });

  it('maps Mermaid flowchart shapes: {decision} and ([terminal])', () => {
    const { diagram } = importMermaid('flowchart TD\n  A([Begin]) --> B{Is x > 0?}\n  B -->|yes| C[Print x]');
    expect(diagram.nodes.find((n) => n.id === 'A')?.kind).toBe('start');
    expect(diagram.nodes.find((n) => n.id === 'B')?.kind).toBe('decision');
    expect(exportMermaid(diagram).text.toLowerCase()).toContain('b{"is x > 0?"}');
  });

  it('draws decisions with a diamond badge and terminals as pills', () => {
    const p = PALETTES.light;
    const base = { id: 'x', label: 'x', x: 0, y: 0, w: 176, h: 64 };
    expect(nodeMarkup({ ...base, kind: 'decision' }, p)).toMatch(/<path d="M[\d.]+ [\d.]+L/);
    expect(nodeMarkup({ ...base, kind: 'start' }, p)).toContain('rx="32"');
    expect(nodeMarkup({ ...base, kind: 'service' }, p)).toContain('rx="14"');
  });
});
