import { describe, expect, it } from 'vitest';
import { parse } from '../src/dsl/parser';
import { serialize } from '../src/dsl/serializer';
import { buildTimeline, captionAt } from '../src/animation/timeline';
import { renderToSvg } from '../src/render/svg';
import { decodeShare, encodeShare, shareFromHash } from '../src/io/share';
import { loadTemplate } from '../src/library/load';

const DSL = `svc a "A"
db b "B"
a -> b
flow "f" {
  a -> b "q" note="Saves the \\"order\\" # not a comment"
  a <- b "ok"
}`;

describe('step notes', () => {
  it('parses, keeps quotes and # inside notes, and round-trips', () => {
    const r = parse(DSL);
    expect(r.diagnostics).toEqual([]);
    expect(r.diagram.flows[0].steps[0].note).toBe('Saves the "order" # not a comment');
    expect(r.diagram.flows[0].steps[1].note).toBeUndefined();
    const again = parse(serialize(r.diagram));
    expect(again.diagram.flows.map((f) => f.steps)).toEqual(r.diagram.flows.map((f) => f.steps));
  });

  it('narrates only once for a fan-out line', () => {
    const r = parse('svc a\nsvc b\nsvc c\na -> b, c\nflow "f" {\n  a -> b, c "x" note="both"\n}');
    expect(r.diagram.flows[0].steps.map((s) => s.note)).toEqual(['both', undefined]);
  });

  it('captions follow the step being played and are off for flows without notes', () => {
    const d = parse(DSL).diagram;
    const tl = buildTimeline(d, d.flows[0]);
    expect(captionAt(tl, 10)).toMatchObject({ step: 1, total: 2, text: 'Saves the "order" # not a comment' });
    expect(captionAt(tl, tl.phases[1].start + 5)).toMatchObject({ step: 2, text: '' });
    const plain = parse('svc a\nsvc b\na -> b\nflow "f" {\n  a -> b\n}').diagram;
    expect(captionAt(buildTimeline(plain, plain.flows[0]), 10)).toBeNull();
  });

  it('draws a caption bar in animated exports when asked', async () => {
    const d = await loadTemplate('serverless');
    const flow = d.flows[0];
    const plain = renderToSvg(d, { flowId: flow.id, time: 100 });
    const withCap = renderToSvg(d, { flowId: flow.id, time: 100, captions: true });
    expect(withCap.height).toBeGreaterThan(plain.height);
    expect(withCap.svg).toContain('STEP 1/');
    expect(withCap.svg).toContain('First the browser asks DNS');
    expect(plain.svg).not.toContain('STEP 1/');
  });
});

describe('share links', () => {
  it('round-trips a diagram with positions, flows and notes', async () => {
    const d = await loadTemplate('tls-handshake');
    const encoded = encodeShare(d);
    expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/);
    const back = await decodeShare(encoded);
    expect(back.id).not.toBe(d.id);
    expect(serialize(back)).toBe(serialize(d));
    for (const n of d.nodes) {
      const m = back.nodes.find((x) => x.id === n.id)!;
      expect([m.x, m.y]).toEqual([Math.round(n.x), Math.round(n.y)]);
    }
  });

  it('keeps links short enough for chat apps', async () => {
    const d = await loadTemplate('microservices');
    expect(encodeShare(d).length).toBeLessThan(3000);
  });

  it('reads the payload from the hash and rejects damaged links', async () => {
    expect(shareFromHash('#share=abc_-1')).toBe('abc_-1');
    expect(shareFromHash('#other=1')).toBeUndefined();
    await expect(decodeShare('not-valid')).rejects.toThrow(/damaged/);
  });
});

describe('follow camera target', async () => {
  const { focusRect } = await import('../src/canvas/FollowCamera');
  it('frames the nodes of the step group that is playing', () => {
    const d = parse('svc a\nsvc b\nsvc c\na -> b\nb -> c\nflow "f" {\n  a -> b\n  b -> c\n}').diagram;
    d.nodes.forEach((n, i) => { n.x = i * 300; n.y = 0; });
    const tl = buildTimeline(d, d.flows[0]);
    expect(focusRect(tl, 10)).toEqual({ x: 0, y: 0, w: 300 + d.nodes[1].w, h: d.nodes[0].h });
    expect(focusRect(tl, tl.phases[1].start + 1)?.x).toBe(300);
  });
});
