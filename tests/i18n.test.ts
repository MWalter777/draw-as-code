import { describe, expect, it } from 'vitest';
import { en } from '../src/i18n/en';
import { es } from '../src/i18n/es';
import { LOCALES, detectLocale, groupTitle, shapeDoc, shapeTitle, templateText, translate, withContentLocale, contentLocale } from '../src/i18n';
import { SHAPE_DOCS_ES, SHAPE_TITLES_ES, TEMPLATES_ES } from '../src/i18n/content-es';
import { PRIVACY, TERMS } from '../src/i18n/legal';
import { LANDING } from '../src/i18n/landing';
import { TOUR } from '../src/i18n/tour';
import { GROUPS, SHAPES } from '../src/library/shapes';
import { TEMPLATES } from '../src/library/templates';
import { parse } from '../src/dsl/parser';
import { renderToSvg } from '../src/render/svg';

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('i18n dictionaries', () => {
  it('Spanish has every key, non-empty, with the same placeholders', () => {
    for (const k of Object.keys(en) as (keyof typeof en)[]) {
      expect(es[k], k).toBeTruthy();
      expect(placeholders(es[k]), k).toEqual(placeholders(en[k]));
    }
    expect(Object.keys(es).sort()).toEqual(Object.keys(en).sort());
  });

  it('translate fills variables and falls back to English', () => {
    expect(translate('es', 'play.step', { n: 2, total: 5 })).toBe('Paso 2/5');
    expect(translate('en', 'play.step', { n: 2, total: 5 })).toBe('Step 2/5');
  });

  it('detects the browser language', () => {
    expect(detectLocale(['es-AR', 'en'])).toBe('es');
    expect(detectLocale(['fr-FR', 'en-US'])).toBe('en');
    expect(detectLocale(['de'])).toBe('en');
    expect(LOCALES.map((l) => l.id)).toEqual(['en', 'es']);
  });
});

describe('Spanish library content', () => {
  it('covers every element, container and template', () => {
    for (const s of SHAPES) {
      expect(SHAPE_TITLES_ES[s.kind], s.kind).toBeTruthy();
      const d = SHAPE_DOCS_ES[s.kind];
      expect(d.what && d.use && d.how && d.examples.length, s.kind).toBeTruthy();
    }
    for (const g of GROUPS) expect(groupTitle(g.kind, 'es')).not.toBe(g.kind);
    for (const t of TEMPLATES) expect(TEMPLATES_ES[t.id]?.name, t.id).toBeTruthy();
    expect(templateText(TEMPLATES[0], 'es').name).not.toBe(TEMPLATES[0].name);
    expect(shapeDoc('cache', 'es').what).toMatch(/memoria/);
  });

  it('renders node subtitles in the content locale, without leaking it', () => {
    const d = parse('cache c "Redis"').diagram;
    const svgEs = withContentLocale('es', () => renderToSvg(d).svg);
    expect(svgEs).toContain(shapeTitle('cache', 'es'));
    expect(contentLocale()).toBe('en');
    expect(renderToSvg(d).svg).toContain('Cache');
  });
});

describe('legal, landing and tour texts', () => {
  it('have the same structure in every language', () => {
    for (const doc of [TERMS, PRIVACY]) {
      expect(doc.es.sections.length).toBe(doc.en.sections.length);
      for (const l of LOCALES) for (const s of doc[l.id].sections) expect(s.p.length).toBeGreaterThan(0);
    }
    expect(LANDING.es.features.items.length).toBe(LANDING.en.features.items.length);
    expect(LANDING.es.faq.items.length).toBe(LANDING.en.faq.items.length);
    expect(Object.keys(TOUR.es).sort()).toEqual(Object.keys(TOUR.en).sort());
  });

  it('the Spanish hero diagram parses cleanly', () => {
    const r = parse(LANDING.es.heroDsl);
    expect(r.hasErrors).toBe(false);
    expect(r.diagram.flows[0].steps.length).toBe(parse(LANDING.en.heroDsl).diagram.flows[0].steps.length);
  });
});
