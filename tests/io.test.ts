import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { deflateRaw } from 'pako';
import { importDrawio, isDrawio } from '../src/io/drawio';
import { exportMermaid, importMermaid, isMermaid } from '../src/io/mermaid';
import { exportNative, importNative } from '../src/io/native';
import { loadTemplate } from '../src/library/load';

const fixture = readFileSync(resolve(__dirname, 'fixtures/aws.drawio'), 'utf8');

describe('draw.io import', () => {
  it('maps shapes, groups, labels and edges from an uncompressed file', () => {
    expect(isDrawio(fixture)).toBe(true);
    const { diagram: d, warnings } = importDrawio(fixture);
    expect(d.groups).toHaveLength(1);
    expect(d.groups[0]).toMatchObject({ kind: 'vpc', label: 'Production VPC' });
    const byLabel = Object.fromEntries(d.nodes.map((n) => [n.label, n]));
    expect(Object.keys(byLabel).sort()).toEqual(['ALB', 'Customer', 'Orders DB', 'Orders Lambda']);
    expect(byLabel['ALB'].kind).toBe('loadbalancer');
    expect(byLabel['Orders Lambda'].kind).toBe('function');
    expect(byLabel['Orders DB'].kind).toBe('database');
    expect(byLabel['Customer'].kind).toBe('actor'); // draw.io's UML actor shape
    expect(byLabel['ALB'].groupId).toBe(d.groups[0].id);
    expect(byLabel['Customer'].groupId).toBeUndefined();
    // Child coordinates are made absolute (vpc.x 200 + alb.x 40 + half width).
    expect(byLabel['ALB'].x + byLabel['ALB'].w / 2).toBeCloseTo(200 + 40 + 39, 0);
    expect(d.edges).toHaveLength(3);
    const labels = d.edges.map((e) => e.label);
    expect(labels).toContain('HTTPS');
    expect(labels).toContain('invoke');
    expect(d.edges.find((e) => e.style === 'async')).toBeTruthy();
    expect(warnings.join(' ')).toMatch(/1 edge/);
    expect(warnings.join(' ')).toMatch(/text label/);
  });

  it('decodes compressed diagram payloads', () => {
    const model = /<mxGraphModel[\s\S]*<\/mxGraphModel>/.exec(fixture)![0];
    const packed = deflateRaw(encodeURIComponent(model));
    let bin = '';
    packed.forEach((b) => (bin += String.fromCharCode(b)));
    const file = `<mxfile><diagram id="x" name="Page-1">${btoa(bin)}</diagram><diagram name="Second">${btoa(bin)}</diagram></mxfile>`;
    const { diagram, pages, warnings } = importDrawio(file);
    expect(pages).toEqual(['Page-1', 'Second']);
    expect(diagram.nodes).toHaveLength(4);
    expect(diagram.edges).toHaveLength(3);
    expect(warnings[0]).toMatch(/2 pages/);
  });
});

describe('Mermaid', () => {
  it('imports shapes, chains, labels, ampersands and subgraphs', () => {
    const src = `%% comment
flowchart LR
  user((Customer)) -->|HTTPS| lb{{Load Balancer}}
  lb --> a[Orders API] & b[Users API]
  subgraph data [Data tier]
    pg[(Postgres)]
    q>Order queue]
  end
  a --> pg
  a -.->|publish| q
  b ==> pg
  a -- reads --> cache[Redis cache]
  classDef hot fill:#f00
`;
    expect(isMermaid(src)).toBe(true);
    const { diagram: d } = importMermaid(src);
    expect(d.direction).toBe('LR');
    const kinds = Object.fromEntries(d.nodes.map((n) => [n.id, n.kind]));
    expect(kinds).toMatchObject({ user: 'user', lb: 'loadbalancer', pg: 'database', q: 'queue', cache: 'cache', a: 'service' });
    expect(d.groups).toEqual([expect.objectContaining({ id: 'data', label: 'Data tier' })]);
    expect(d.nodes.find((n) => n.id === 'pg')?.groupId).toBe('data');
    const edges = Object.fromEntries(d.edges.map((e) => [e.id, e]));
    expect(edges['user->lb'].label).toBe('HTTPS');
    expect(edges['lb->a']).toBeTruthy();
    expect(edges['lb->b']).toBeTruthy();
    expect(edges['a->q']).toMatchObject({ style: 'async', label: 'publish' });
    expect(edges['b->pg'].style).toBe('emphasis');
    expect(edges['a->cache'].label).toBe('reads');
  });

  it('round-trips a template through Mermaid', async () => {
    const d = await loadTemplate('microservices');
    const { text, warnings } = exportMermaid(d);
    expect(warnings[0]).toMatch(/flows/);
    const back = importMermaid(text).diagram;
    expect(back.nodes.length).toBe(d.nodes.length);
    expect(back.edges.length).toBe(d.edges.length);
    expect(back.groups.length).toBe(d.groups.length);
    expect(back.nodes.find((n) => n.id === 'orders_db')?.kind).toBe('database');
  });
});

describe('native format', () => {
  it('round-trips exactly', async () => {
    const d = await loadTemplate('cqrs');
    expect(importNative(exportNative(d))).toEqual(d);
  });
  it('rejects foreign JSON', () => {
    expect(() => importNative('{"hello":1}')).toThrow(/Not a draw-as-code/);
  });
});

describe('native format keeps explanations', () => {
  it('keeps node comments and step notes', async () => {
    const d = await loadTemplate('serverless');
    const back = importNative(exportNative(d));
    expect(back.nodes.every((n) => n.comment)).toBe(true);
    expect(back.flows[0].steps[0].note).toBe(d.flows[0].steps[0].note);
  });
});
