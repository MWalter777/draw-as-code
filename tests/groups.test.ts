import { describe, expect, it } from 'vitest';
import { parse } from '../src/dsl/parser';
import { computeGroupRects } from '../src/model/geometry';
import { mergeLayout } from '../src/model/layout';
import { exportNative, importNative } from '../src/io/native';
import type { Diagram } from '../src/model/types';

function diagram(): Diagram {
  const d = parse('vpc net "Net" {\n  service a\n}\n').diagram;
  d.nodes[0].x = 100; d.nodes[0].y = 100;
  return d;
}

describe('resizable groups', () => {
  it('a resized group keeps its box and still grows to fit its members', () => {
    const d = diagram();
    const fitted = computeGroupRects(d).get('net')!;
    d.groups[0] = { ...d.groups[0], x: fitted.x, y: fitted.y, w: fitted.w + 300, h: fitted.h + 200, sized: true };
    expect(computeGroupRects(d).get('net')).toMatchObject({ x: fitted.x, y: fitted.y, w: fitted.w + 300, h: fitted.h + 200 });
    d.nodes[0].x = 2000; // a member moved past the box: the group grows
    expect(computeGroupRects(d).get('net')!.w).toBeGreaterThan(fitted.w + 1500);
  });

  it('an unsized group still fits its members exactly', () => {
    const d = diagram();
    const r = computeGroupRects(d).get('net')!;
    expect(r.x).toBeLessThan(100);
    expect(r.x + r.w).toBeLessThan(100 + d.nodes[0].w + 60);
  });

  it('the size survives code edits and saved files', () => {
    const d = diagram();
    d.groups[0] = { ...d.groups[0], x: 0, y: 0, w: 900, h: 600, sized: true };
    const merged = mergeLayout(d, parse('vpc net "Net" {\n  service a\n  service b\n}\n').diagram).diagram;
    expect(merged.groups[0]).toMatchObject({ w: 900, h: 600, sized: true });
    const back = importNative(exportNative(d));
    expect(back.groups[0]).toMatchObject({ w: 900, h: 600, sized: true });
  });
});
