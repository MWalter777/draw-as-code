import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from '../src/dsl/parser';
import { serialize } from '../src/dsl/serializer';
import { buildTimeline, commentsAt, reachedNodesAt } from '../src/animation/timeline';
import { renderToSvg } from '../src/render/svg';
import { GROUPS, SHAPES } from '../src/library/shapes';
import { GROUP_DOCS, SHAPE_DOCS } from '../src/library/shape-docs';
import { TEMPLATES } from '../src/library/templates';
import { loadTemplate } from '../src/library/load';

describe('element documentation', () => {
  it('every shape explains what it is, what it is for, how to use it, with examples', () => {
    for (const s of SHAPES) {
      const doc = SHAPE_DOCS[s.kind];
      expect(doc, s.kind).toBeDefined();
      for (const field of [doc.what, doc.use, doc.how]) expect(field.length, s.kind).toBeGreaterThan(20);
      expect(doc.examples.length, s.kind).toBeGreaterThan(0);
    }
    for (const g of GROUPS) expect(GROUP_DOCS[g.kind].what.length, g.kind).toBeGreaterThan(10);
  });

  it('has code-level elements', () => {
    const kinds = SHAPES.map((s) => s.kind);
    for (const k of ['class', 'object', 'interface', 'enum', 'method', 'record', 'module', 'package', 'event', 'state', 'endpoint', 'table', 'file']) {
      expect(kinds).toContain(k);
    }
    expect(TEMPLATES.filter((t) => t.category === 'Code & classes').length).toBeGreaterThanOrEqual(3);
  });
});

describe('node comments', () => {
  const DSL = `class a "A" comment="Keeps the \\"cart\\" # not a DSL comment"
object b "b: A"
a -> b
flow "f" {
  a -> b "new"
}`;

  it('parse, round-trip and flatten line breaks', () => {
    const d = parse(DSL).diagram;
    expect(d.nodes[0].comment).toBe('Keeps the "cart" # not a DSL comment');
    expect(d.nodes[1].comment).toBeUndefined();
    expect(parse(serialize(d)).diagram.nodes.map((n) => n.comment)).toEqual(d.nodes.map((n) => n.comment));
    d.nodes[1].comment = 'two\nlines';
    expect(parse(serialize(d)).diagram.nodes[1].comment).toBe('two lines');
  });

  it('appear while the flow is at the node', () => {
    const d = parse(DSL).diagram;
    const tl = buildTimeline(d, d.flows[0]);
    expect(reachedNodesAt(tl, 0)).toEqual([]);
    expect(reachedNodesAt(tl, 10)).toEqual(['a']);
    expect(reachedNodesAt(tl, tl.phases[0].end - 1)).toEqual(['a', 'b']);
    expect(commentsAt(d, tl, 10).map((c) => c.id)).toEqual(['a']);
  });

  it('are drawn as bubbles in animated exports', async () => {
    const d = await loadTemplate('serverless');
    const f = d.flows[0];
    const t = buildTimeline(d, f).phases[2].end - 1; // browser -> cdn, packet arriving at the CDN
    const out = renderToSvg(d, { flowId: f.id, time: t, captions: true });
    expect(out.svg).toContain('class="dac-bubble"');
    expect(out.svg).toContain('Keeps copies of the site');
    expect(renderToSvg(d, { flowId: f.id, time: t }).svg).not.toContain('dac-bubble');
  });
});

describe('shared core stays platform-neutral (for a React Native app)', () => {
  const CORE = ['model', 'dsl', 'animation', 'library', 'render', 'i18n'];
  const CORE_FILES = ['io/native.ts', 'io/mermaid.ts', 'io/share.ts', 'ai/prompt.ts', 'feedback/validate.ts', 'brand/logo.ts', 'support/config.ts'];
  const files = [
    ...CORE.flatMap((dir) => readdirSync(join('src', dir)).filter((f) => f.endsWith('.ts')).map((f) => join('src', dir, f))),
    ...CORE_FILES.map((f) => join('src', f)),
  ];
  it.each(files)('%s has no React, DOM or browser-only imports', (file) => {
    const src = readFileSync(file, 'utf8');
    expect(src).not.toMatch(/from ['"](react|react-dom|@xyflow\/react|lucide-react)['"]/);
    expect(src).not.toMatch(/\b(document|window|localStorage|DOMParser)\./);
    expect(src).not.toMatch(/\.tsx['"]/);
  });
});

describe('templates', () => {
  it.each(TEMPLATES.map((t) => [t.id, t] as const))('%s: every node has a comment', (_id, t) => {
    const d = parse(t.dsl).diagram;
    expect(d.nodes.filter((n) => !n.comment).map((n) => n.id)).toEqual([]);
  });
});
