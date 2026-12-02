import { describe, expect, it } from 'vitest';
import { renderToSvg } from '../src/render/svg';
import { escXml } from '../src/render/primitives';
import { loadTemplate } from '../src/library/load';
import { TEMPLATES } from '../src/library/templates';

describe('renderToSvg', () => {
  it.each(TEMPLATES.map((t) => [t.id]))('renders template %s as valid SVG', async (id) => {
    const d = await loadTemplate(id);
    for (const theme of ['light', 'dark'] as const) {
      const { svg, width, height } = renderToSvg(d, { theme });
      expect(width).toBeGreaterThan(200);
      expect(height).toBeGreaterThan(100);
      const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
      expect(doc.getElementsByTagName('parsererror')).toHaveLength(0);
      for (const n of d.nodes) expect(svg).toContain(escXml(n.label).split(' ')[0].slice(0, 8)); // long labels may wrap after a word
    }
  });

  it('includes packets when a flow time is given and keeps a fixed frame', async () => {
    const d = await loadTemplate('microservices');
    const a = renderToSvg(d, { flowId: d.flows[0].id, time: 400 });
    const b = renderToSvg(d, { flowId: d.flows[0].id, time: 5000, frame: a.frame });
    expect(a.svg).toContain('stroke="#ffffff" stroke-width="2"/>');
    expect([b.width, b.height]).toEqual([a.width, a.height]);
  });

  it.each(TEMPLATES.map((t) => [t.id]))('auto layout of %s has no overlapping nodes', async (id) => {
    const d = await loadTemplate(id);
    for (const a of d.nodes) for (const b of d.nodes) {
      if (a === b) continue;
      const overlap = a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
      expect(overlap, `${a.id} overlaps ${b.id}`).toBe(false);
    }
  });
});
