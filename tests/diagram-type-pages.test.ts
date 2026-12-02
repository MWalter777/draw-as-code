import { describe, expect, it } from 'vitest';
import { DIAGRAM_TYPES, DT_UI } from '../src/i18n/diagramTypes';
import { TEMPLATES } from '../src/library/templates';
import { SHAPE_BY_KIND, GROUP_BY_KIND } from '../src/library/shapes';
import sitemap from '../src/app/sitemap';

describe('diagram type pages', () => {
  it('every slug is unique and URL-safe', () => {
    const slugs = DIAGRAM_TYPES.map((t) => t.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const s of slugs) expect(s).toMatch(/^[a-z0-9-]+$/);
  });

  it.each(DIAGRAM_TYPES.map((t) => [t.slug, t] as const))('%s: symbols, example and templates exist', (_s, t) => {
    for (const k of t.symbols.nodes) expect(SHAPE_BY_KIND.has(k), k).toBe(true);
    for (const k of t.symbols.groups) expect(GROUP_BY_KIND.has(k), k).toBe(true);
    expect(TEMPLATES.some((x) => x.id === t.example)).toBe(true);
    expect(t.templates).toContain(t.example);
    for (const id of t.templates) expect(TEMPLATES.some((x) => x.id === id), id).toBe(true);
  });

  it.each(DIAGRAM_TYPES.map((t) => [t.slug, t] as const))('%s: complete, distinct copy in both languages', (_s, t) => {
    for (const l of ['en', 'es'] as const) {
      const c = t[l];
      expect(c.metaTitle.length, `${l} title`).toBeLessThanOrEqual(62);
      expect(c.metaDesc.length, `${l} description`).toBeGreaterThan(110);
      expect(c.metaDesc.length, `${l} description`).toBeLessThanOrEqual(175);
      expect(c.whatP.length).toBeGreaterThanOrEqual(2);
      expect(c.steps).toHaveLength(3);
      expect(c.faq.length).toBeGreaterThanOrEqual(3);
    }
    expect(t.es.h1).not.toBe(t.en.h1);
  });

  it('titles and descriptions are unique across pages', () => {
    for (const l of ['en', 'es'] as const) {
      const titles = [...DIAGRAM_TYPES.map((t) => t[l].metaTitle), DT_UI[l].hubTitle];
      expect(new Set(titles).size).toBe(titles.length);
      const descs = DIAGRAM_TYPES.map((t) => t[l].metaDesc);
      expect(new Set(descs).size).toBe(descs.length);
    }
  });

  it('the sitemap lists the hub and every type page in both languages', () => {
    const urls = sitemap().map((u) => u.url);
    expect(urls).toContain('https://drawascode.com/diagrams');
    expect(urls).toContain('https://drawascode.com/es/diagrams');
    for (const t of DIAGRAM_TYPES) {
      expect(urls).toContain(`https://drawascode.com/diagrams/${t.slug}`);
      expect(urls).toContain(`https://drawascode.com/es/diagrams/${t.slug}`);
    }
  });

  it('covers the searches people make', () => {
    const slugs = DIAGRAM_TYPES.map((t) => t.slug);
    for (const s of ['bpmn', 'swimlane-diagram', 'flowchart', 'er-diagram', 'database-schema', 'data-flow-diagram', 'uml-diagram', 'network-diagram', 'cloud-architecture-diagram']) expect(slugs).toContain(s);
  });
});
