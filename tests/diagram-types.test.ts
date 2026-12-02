import { describe, expect, it } from 'vitest';
import { parse } from '../src/dsl/parser';
import { serialize } from '../src/dsl/serializer';
import { autoLayout, mergeLayout } from '../src/model/layout';
import { computeGroupRects } from '../src/model/geometry';
import { TEMPLATES, TEMPLATE_CATEGORIES } from '../src/library/templates';
import { nodeMarkup, groupMarkup } from '../src/render/primitives';
import { PALETTES } from '../src/render/theme';
import { FIELDS_W, fieldsHeight } from '../src/model/types';

const P = Object.values(PALETTES)[0];

describe('entity fields', () => {
  const src = `entity users "Users" {
  id uuid PK
  price decimal(10,2) NN   # money
  team_id uuid FK
}
entity teams "Teams"
teams -> users : 1:N`;

  it('parses free-text field rows, even with parentheses, and grows the node', () => {
    const r = parse(src);
    expect(r.diagnostics).toEqual([]);
    const u = r.diagram.nodes.find((n) => n.id === 'users')!;
    expect(u.fields).toEqual(['id uuid PK', 'price decimal(10,2) NN', 'team_id uuid FK']);
    expect(u.w).toBe(FIELDS_W);
    expect(u.h).toBe(fieldsHeight(3));
    expect(r.diagram.nodes.find((n) => n.id === 'teams')!.fields).toBeUndefined();
  });

  it('round-trips through the serializer', () => {
    const d = parse(src).diagram;
    const again = parse(serialize(d));
    expect(again.diagnostics).toEqual([]);
    expect(again.diagram.nodes.find((n) => n.id === 'users')!.fields).toEqual(d.nodes.find((n) => n.id === 'users')!.fields);
  });

  it('reports an unclosed field block', () => {
    expect(parse('entity users "Users" {\n  id uuid PK').hasErrors).toBe(true);
  });

  it('takes the new size when fields change while typing', () => {
    const prev = parse(src).diagram;
    const next = parse(src.replace('  team_id uuid FK\n', '  team_id uuid FK\n  name text\n')).diagram;
    const merged = mergeLayout(prev, next).diagram;
    expect(merged.nodes.find((n) => n.id === 'users')!.h).toBe(fieldsHeight(4));
  });

  it('draws a row per field with key badges', () => {
    const n = parse(src).diagram.nodes.find((x) => x.id === 'users')!;
    const svg = nodeMarkup(n, P);
    expect(svg).toContain('>PK<');
    expect(svg).toContain('>FK<');
    expect(svg).toContain('decimal(10,2)');
  });
});

describe('swimlanes', () => {
  const src = `direction LR
pool p "Company" {
  lane a "Sales" {
    task one "One"
    task three "Three"
  }
  lane b "Warehouse" {
    task two "Two"
  }
  lane c "Empty" {
  }
}
one -> two
two -> three`;

  it('stacks lanes as bands that keep the flow order and share one width', async () => {
    const d = await autoLayout(parse(src).diagram);
    const pos = Object.fromEntries(d.nodes.map((n) => [n.id, n]));
    expect(pos.one.x).toBeLessThan(pos.two.x);
    expect(pos.two.x).toBeLessThan(pos.three.x);
    const rects = computeGroupRects(d);
    const a = rects.get('a')!, b = rects.get('b')!, c = rects.get('c')!, pool = rects.get('p')!;
    // bands: same left edge and width, stacked top to bottom without overlapping
    expect(a.x).toBe(b.x);
    expect(a.w).toBe(b.w);
    expect(c.w).toBe(a.w);
    expect(a.y + a.h).toBeLessThanOrEqual(b.y + 1);
    expect(b.y + b.h).toBeLessThanOrEqual(c.y + 1);
    // each node sits inside its own lane; the pool wraps every lane
    for (const [id, lane] of [['one', a], ['three', a], ['two', b]] as const) {
      expect(pos[id].y).toBeGreaterThanOrEqual(lane.y);
      expect(pos[id].y + pos[id].h).toBeLessThanOrEqual(lane.y + lane.h);
    }
    expect(pool.y).toBeLessThan(a.y);
    expect(pool.y + pool.h).toBeGreaterThan(c.y + c.h);
  });

  it('draws lanes and pools with solid borders', () => {
    const d = parse(src).diagram;
    const lane = d.groups.find((g) => g.kind === 'lane')!;
    expect(groupMarkup(lane, { x: 0, y: 0, w: 400, h: 120 }, P)).not.toContain('stroke-dasharray="7 5"');
  });
});

describe('BPMN and new shapes', () => {
  it('parses every new kind and alias', () => {
    const r = parse(`startevent s "Start"
timer t "Wait"
msgevent m "Mail"
xor x "OK?"
parallel f "Fork"
task k "Do it"
subprocess sp "Sub"
dataobject o "Doc"
endevent e "End"
datastore ds "D1"
extentity ee "Bank"
image i "api:1"
registry r "Hub"
volume v "data"
router rt "R"
switch sw "S"
workstation pc "PC"
internet net "Net"
wifi ap "AP"
vpn vpn "VPN"
swimlane l "Lane" {
  task k2 "Two"
}
dockerhost h "Host" {
  container c "C"
}`);
    expect(r.diagnostics).toEqual([]);
    expect(r.diagram.groups.map((g) => g.kind)).toEqual(['lane', 'host']);
  });

  it('draws events and gateways as symbols, not cards', () => {
    const d = parse('xor x "Approved?"\nstartevent s "Order received"').diagram;
    const xor = nodeMarkup(d.nodes[0], P);
    expect(xor).toContain('Approved?');
    expect(xor).toMatch(/<path d="M30 /);
    expect(nodeMarkup(d.nodes[1], P)).toContain('<circle cx="30"');
  });
});

describe('diagram type coverage', () => {
  const byCat = (c: string) => TEMPLATES.filter((t) => t.category === c);
  it('has the new categories in order', () => {
    expect(TEMPLATE_CATEGORIES).toEqual(['Architecture', 'Scaling & HA', 'Networks & cloud', 'Data', 'Databases & ERD', 'Messaging', 'Security', 'Cryptography', 'Design patterns', 'Code & classes', 'UML', 'Flowcharts', 'Algorithms', 'Business', 'DevOps']);
  });

  it.each([
    ['BPMN', /^bpmn-/, 2], ['swimlane', /^swimlane-/, 2], ['process map', /^process-/, 2], ['workflow', /^workflow-/, 2],
    ['ERD', /^erd-/, 2], ['database schema', /^schema-/, 2], ['relational model', /^relational-/, 2], ['data model', /^datamodel-/, 2],
    ['data flow diagram', /^dfd-/, 2], ['network', /^network-/, 2], ['cloud', /^cloud-/, 2], ['docker', /^docker-/, 2],
  ] as const)('ships at least two %s templates', (_name, re, n) => {
    expect(TEMPLATES.filter((t) => re.test(t.id)).length).toBeGreaterThanOrEqual(n);
  });

  it('fills the Business, Flowcharts, Databases and Networks categories', () => {
    expect(byCat('Business').length).toBe(8);
    expect(byCat('Flowcharts').length).toBe(2);
    expect(byCat('Databases & ERD').length).toBe(8);
    expect(byCat('Networks & cloud').length).toBe(4);
    expect(byCat('UML').length).toBe(5);
  });

  it('lays out every swimlane and entity template without errors or overlaps', async () => {
    for (const t of TEMPLATES.filter((x) => /^(bpmn|swimlane|workflow-expense|erd|schema|relational|datamodel)-/.test(x.id))) {
      const d = await autoLayout(parse(t.dsl).diagram);
      for (const a of d.nodes) for (const b of d.nodes) {
        if (a === b) continue;
        const overlap = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
        expect(overlap, `${t.id}: ${a.id} overlaps ${b.id}`).toBe(false);
      }
    }
  });
});
