import { describe, expect, it } from 'vitest';
import { parse } from '../src/dsl/parser';
import { serialize } from '../src/dsl/serializer';
import { SHAPES, GROUPS, resolveGroupKind, resolveNodeKind } from '../src/library/shapes';
import { TEMPLATES } from '../src/library/templates';
import { nodeMarkup } from '../src/render/primitives';
import { PALETTES } from '../src/render/theme';
import { templateSeoTitle } from '../src/seo/templates';
import { TEMPLATES_ES } from '../src/i18n/content-es';
import { exportMermaid } from '../src/io/mermaid';
import { NODE_H, NODE_W, type DNode } from '../src/model/types';

const node = (kind: DNode['kind'], label: string): DNode => ({ id: 'n', kind, label, x: 0, y: 0, w: NODE_W, h: NODE_H });

describe('use case diagrams', () => {
  it('has actor and use case shapes, and a system boundary', () => {
    const uc = SHAPES.filter((s) => s.category === 'usecase').map((s) => s.kind);
    expect(uc).toEqual(['actor', 'usecase']);
    expect(GROUPS.some((g) => g.kind === 'system')).toBe(true);
    // DSL keywords read naturally.
    expect(resolveNodeKind('actor')).toBe('actor');
    expect(resolveNodeKind('usecase')).toBe('usecase');
    expect(resolveGroupKind('system')).toBe('system');
    expect(resolveGroupKind('boundary')).toBe('system');
    expect(resolveNodeKind('person')).toBe('user'); // "person" still means a plain user
  });

  it('draws a use case as an ellipse and an actor as a stick figure', () => {
    const uc = nodeMarkup(node('usecase', 'Place order'), PALETTES.light);
    expect(uc).toContain('<ellipse');
    expect(uc).toContain('Place order');
    const actor = nodeMarkup(node('actor', 'Customer'), PALETTES.light);
    expect(actor).toContain('<circle');
    expect(actor).toContain('Customer');
    // Long names wrap instead of being cut.
    const long = nodeMarkup(node('actor', 'Payment provider'), PALETTES.light);
    expect(long).toContain('>Payment<');
    expect(long).toContain('>provider<');
  });

  it('round-trips through the DSL with «include» and «extend» labels', () => {
    const src = `system shop "Shop" {
  usecase checkout "Check out"
  usecase pay "Pay"
}
actor c "Customer"
c -> checkout
checkout ~> pay : «include»`;
    const r = parse(src);
    expect(r.diagnostics).toEqual([]);
    const again = parse(serialize(r.diagram));
    expect(again.diagram.nodes.map((n) => n.kind).sort()).toEqual(['actor', 'usecase', 'usecase']);
    expect(again.diagram.groups[0].kind).toBe('system');
    expect(again.diagram.edges.find((e) => e.label === '«include»')?.style).toBe('async');
    expect(exportMermaid(r.diagram).text).toContain('checkout([');
  });

  it('ships three use case templates with SEO titles and Spanish names', () => {
    const ids = TEMPLATES.filter((t) => t.category === 'UML' && t.id.startsWith('usecase-')).map((t) => t.id);
    expect(ids).toEqual(['usecase-shop', 'usecase-atm', 'usecase-booking']);
    for (const id of ids) {
      const t = TEMPLATES.find((x) => x.id === id)!;
      const r = parse(t.dsl);
      expect(r.hasErrors, id).toBe(false);
      expect(r.diagram.groups.some((g) => g.kind === 'system'), id).toBe(true);
      expect(r.diagram.nodes.some((n) => n.kind === 'actor'), id).toBe(true);
      expect(templateSeoTitle(t)).toMatch(/use case diagram/);
      expect(TEMPLATES_ES[id]?.name).toBeTruthy();
    }
  });
});
