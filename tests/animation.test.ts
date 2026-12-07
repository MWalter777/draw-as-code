import { describe, expect, it } from 'vitest';
import { parse } from '../src/dsl/parser';
import { buildTimeline, sampleTimeline, PHASE_GAP } from '../src/animation/timeline';
import type { Diagram } from '../src/model/types';

function placed(text: string): Diagram {
  const d = parse(text).diagram;
  d.nodes.forEach((n, i) => { n.x = i * 300; n.y = 0; });
  return d;
}

describe('timeline', () => {
  const d = placed('svc a\nsvc b\nsvc c\na -> b\nb -> c\nb -> a2\nflow "f" {\n a -> b "req" 1000ms\n b -> c\n & b -> a2\n a <- b "res"\n}');
  const tl = buildTimeline(d, d.flows[0]);

  it('groups parallel steps into phases', () => {
    expect(tl.phases.map((p) => p.runs.length)).toEqual([1, 2, 1]);
    expect(tl.phases[1].start).toBe(1000 + PHASE_GAP);
    expect(tl.total).toBeGreaterThan(3000);
  });

  it('places the packet at the edge start, middle and end', () => {
    const a = d.nodes[0], b = d.nodes[1];
    const start = sampleTimeline(tl, 0).packets[0];
    expect(start.x).toBeCloseTo(a.x + a.w, 0);
    const mid = sampleTimeline(tl, 500).packets[0];
    expect(mid.x).toBeGreaterThan(a.x + a.w);
    expect(mid.x).toBeLessThan(b.x);
    expect(mid.label).toBe('req');
    const end = sampleTimeline(tl, 1000).packets[0];
    expect(end.x).toBeCloseTo(b.x, 0);
  });

  it('runs parallel steps at the same time and pulses the target', () => {
    const f = sampleTimeline(tl, 1000 + PHASE_GAP + 400);
    expect(f.packets).toHaveLength(2);
    const arrived = sampleTimeline(tl, 1000 + 50);
    expect(arrived.pulses.some((p) => p.rect === d.nodes[1])).toBe(true);
  });

  it('travels backwards for response steps', () => {
    const p3 = tl.phases[2];
    const early = sampleTimeline(tl, p3.start + 50).packets[0];
    const late = sampleTimeline(tl, p3.start + 950).packets[0];
    expect(early.x).toBeGreaterThan(late.x);
  });
});

describe('moments with staggered starts', () => {
  const src = `svc a\nsvc b\nsvc c\nsvc d\na -> b\na -> c\nc -> d\nflow "f" {\n  a -> b 1s\n  & a -> c 2s delay=500ms\n  c -> d\n}\n`;
  it('a delayed step leaves later and the moment ends when its last packet arrives', () => {
    const tl = buildTimeline(placed(src), parse(src).diagram.flows[0]);
    expect(tl.phases).toHaveLength(2);
    const [b, c] = tl.phases[0].runs;
    expect(b.start).toBe(0);
    expect(c.start).toBe(500);
    expect(tl.phases[0].end).toBe(2500);
    expect(tl.phases[1].start).toBe(2500 + PHASE_GAP);
  });
});
