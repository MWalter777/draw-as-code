import { describe, expect, it } from 'vitest';
import { parse } from '../src/dsl/parser';
import { serialize } from '../src/dsl/serializer';
import { mergeLayout, placeNew } from '../src/model/layout';
import { TEMPLATES } from '../src/library/templates';

describe('DSL parser', () => {
  it('parses nodes, groups, edges and flows', () => {
    const r = parse(`title "Demo"
direction TB
browser app "Web App"
vpc prod "Prod" {
  lb edge "ALB"
  svc orders "Orders API" color=#ff0000
}
app -> edge : HTTPS
edge -> orders, users
orders ~> events : publish
flow "Order" color=#123456 {
  app -> edge "POST" 800ms
  & edge -> orders
  app <- edge "201"
}
`);
    expect(r.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
    const d = r.diagram;
    expect(d.name).toBe('Demo');
    expect(d.direction).toBe('TB');
    expect(d.nodes.map((n) => n.id)).toEqual(['app', 'edge', 'orders', 'users', 'events']);
    expect(d.nodes.find((n) => n.id === 'edge')).toMatchObject({ kind: 'loadbalancer', groupId: 'prod', label: 'ALB' });
    expect(d.nodes.find((n) => n.id === 'orders')?.color).toBe('#ff0000');
    expect(d.nodes.find((n) => n.id === 'users')?.kind).toBe('user');
    expect(d.edges).toHaveLength(4);
    expect(d.edges.find((e) => e.id === 'orders->events')).toMatchObject({ style: 'async', label: 'publish' });
    expect(d.edges.find((e) => e.id === 'app->edge')?.label).toBe('HTTPS');
    const f = d.flows[0];
    expect(f).toMatchObject({ name: 'Order', color: '#123456' });
    expect(f.steps).toEqual([
      { from: 'app', to: 'edge', label: 'POST', duration: 800 },
      { from: 'edge', to: 'orders', parallel: true },
      { from: 'edge', to: 'app', label: '201' },
    ]);
  });

  it('handles arrows without spaces and quoted colon labels', () => {
    const r = parse('a->b : "x # not a comment"\nb~>c # real comment');
    expect(r.hasErrors).toBe(false);
    expect(r.diagram.edges.map((e) => [e.id, e.label])).toEqual([['a->b', 'x # not a comment'], ['b->c', undefined]]);
  });

  it('reports diagnostics with ranges', () => {
    const text = 'svc a "A"\nsvc a "dup"\nwidget w\nvpc v {\n';
    const r = parse(text);
    expect(r.hasErrors).toBe(true);
    const msgs = r.diagnostics.map((d) => d.message);
    expect(msgs.some((m) => m.includes("Duplicate id 'a'"))).toBe(true);
    expect(msgs.some((m) => m.includes("Unknown shape 'widget'"))).toBe(true);
    expect(msgs.some((m) => m.includes("Missing '}'"))).toBe(true);
    const dup = r.diagnostics.find((d) => d.message.includes('Duplicate'))!;
    expect(text.slice(dup.from, dup.to)).toBe('a');
  });

  it('warns when a flow step has no edge', () => {
    const r = parse('svc a\nsvc b\nflow "f" {\n a -> b\n}');
    expect(r.hasErrors).toBe(false);
    expect(r.diagnostics[0].severity).toBe('warning');
  });

  it.each(TEMPLATES.map((t) => [t.id, t] as const))('template %s parses cleanly and round-trips', (_id, t) => {
    const r = parse(t.dsl);
    expect(r.diagnostics).toEqual([]);
    const once = serialize(r.diagram);
    const reparsed = parse(once);
    expect(reparsed.diagnostics).toEqual([]);
    expect(serialize(reparsed.diagram)).toBe(once);
    expect(reparsed.diagram.flows.map((f) => f.steps)).toEqual(r.diagram.flows.map((f) => f.steps));
    expect(reparsed.diagram.edges).toEqual(r.diagram.edges);
  });
});

describe('template library', () => {
  it('ships at least 15 templates with unique ids, each with a flow', () => {
    expect(TEMPLATES.length).toBeGreaterThanOrEqual(15);
    expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(TEMPLATES.length);
    for (const t of TEMPLATES) expect(parse(t.dsl).diagram.flows.length, t.id).toBeGreaterThan(0);
  });
});

describe('layout merge', () => {
  it('keeps positions by id and places new nodes without overlap', () => {
    const prev = parse('svc a\nsvc b\na -> b').diagram;
    prev.nodes[0].x = 100; prev.nodes[0].y = 50;
    prev.nodes[1].x = 400; prev.nodes[1].y = 50;
    const next = parse('svc a\nsvc b\nsvc c\na -> b\na -> c').diagram;
    const { diagram, unplaced } = mergeLayout(prev, next);
    expect(unplaced).toEqual(['c']);
    expect(diagram.nodes[0]).toMatchObject({ x: 100, y: 50 });
    const placed = placeNew(diagram, unplaced);
    const c = placed.nodes.find((n) => n.id === 'c')!;
    const b = placed.nodes.find((n) => n.id === 'b')!;
    const overlap = c.x < b.x + b.w && c.x + c.w > b.x && c.y < b.y + b.h && c.y + c.h > b.y;
    expect(overlap).toBe(false);
  });
});
