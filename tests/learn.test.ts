import { describe, expect, it } from 'vitest';
import { parse } from '../src/dsl/parser';
import { diagramFromDsl } from '../src/library/load';
import { TEMPLATES } from '../src/library/templates';
import { DIAGRAM_TYPES } from '../src/i18n/diagramTypes';
import {
  ALL_ARTICLES, CATEGORIES, TRANSLATIONS, articlesInCategory, blockText, categoriesFor, diagramsOf, isTopicIndexable,
  learnSitemapEntries, learnSlugs, neighbours, publishedArticles, readingMinutes, searchIndex, wordCount, type Article,
} from '../src/learn';
import { LEARN_UI } from '../src/learn/ui';
import { EVENTS, pageType, sanitizeParams } from '../src/analytics/events';
import sitemap from '../src/app/sitemap';

const published = ALL_ARTICLES.filter((a) => a.status === 'published');
const LOCALES = ['en', 'es'] as const;
const inLang = (l: 'en' | 'es') => publishedArticles(l);
const LINK = /\[[^\]]+\]\(([^)\s]+)\)/g;
const allText = (a: Article) => a.sections.flatMap((s) => s.blocks.map((b) => {
  if (b.type === 'p' || b.type === 'h3') return b.text;
  if (b.type === 'list') return b.items.join('\n');
  if (b.type === 'callout') return b.text;
  if (b.type === 'exercise') return `${b.question}\n${b.answer}`;
  if (b.type === 'table') return b.rows.flat().join('\n');
  return '';
})).join('\n');

describe('learning hub content', () => {
  it('has unique slugs, and articles and topics never share a URL', () => {
    const slugs = [...ALL_ARTICLES.map((a) => a.slug), ...CATEGORIES.map((c) => c.slug)];
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const s of slugs) expect(s).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    expect(learnSlugs('en')).toEqual(expect.arrayContaining(published.map((a) => a.slug)));
  });

  it('ships the three flagship articles, complete', () => {
    expect(published.map((a) => a.slug)).toEqual(expect.arrayContaining(['kafka-explained', 'microservices-architecture-explained', 'event-driven-architecture-explained']));
    for (const a of published) {
      const ids = a.sections.map((s) => s.id);
      expect(ids, a.slug).toEqual(expect.arrayContaining(['practical-example', 'common-mistakes', 'when-to-use']));
      expect(new Set(ids).size).toBe(ids.length);
      expect(wordCount(a), a.slug).toBeGreaterThan(1500);
      expect(diagramsOf(a).length, a.slug).toBeGreaterThanOrEqual(5);
      expect(a.references.length, a.slug).toBeGreaterThanOrEqual(5);
      expect(readingMinutes(a)).toBeGreaterThan(5);
    }
  });

  it('has search-friendly titles and descriptions', () => {
    for (const a of ALL_ARTICLES) {
      expect(a.seoTitle.length, a.slug).toBeLessThanOrEqual(60);
      expect(a.description.length, a.slug).toBeGreaterThanOrEqual(120);
      expect(a.description.length, a.slug).toBeLessThanOrEqual(165);
      expect(a.title.length, a.slug).toBeLessThanOrEqual(110);
    }
    for (const c of CATEGORIES) {
      expect(c.seoTitle.length, c.slug).toBeLessThanOrEqual(60);
      expect(c.description.length, c.slug).toBeLessThanOrEqual(165);
    }
    // One search intent per article.
    const primaries = ALL_ARTICLES.map((a) => a.keywords.primary);
    expect(new Set(primaries).size).toBe(primaries.length);
  });

  it.each(LOCALES)('draws every diagram from valid DSL with an animated flow and a text explanation (%s)', async (l) => {
    for (const a of inLang(l)) {
      const ids = diagramsOf(a).map((d) => d.id);
      expect(new Set(ids).size, a.slug).toBe(ids.length);
      for (const b of diagramsOf(a)) {
        const r = parse(b.dsl);
        expect(r.diagnostics, `${a.slug}/${b.id}`).toEqual([]);
        expect(r.diagram.flows.length, b.id).toBeGreaterThan(0);
        expect(r.diagram.flows[0].steps.length, b.id).toBeGreaterThan(1);
        expect(b.explain.length, b.id).toBeGreaterThan(80);
        // Longer node labels get cut with "…" in the rendered picture.
        for (const n of r.diagram.nodes) expect(n.label.length, `${b.id}/${n.id} "${n.label}"`).toBeLessThanOrEqual(18);
        const d = await diagramFromDsl(b.dsl);
        for (const n of d.nodes) expect(Number.isFinite(n.x) && Number.isFinite(n.y), `${b.id}/${n.id}`).toBe(true);
      }
    }
  });

  it.each(LOCALES)('links only to pages and anchors that exist, in the same language (%s)', (l) => {
    const list = inLang(l);
    const anchors = new Map(list.map((a) => [a.slug, new Set(a.sections.map((s) => s.id))]));
    const prefix = l === 'en' ? '' : `/${l}`;
    for (const a of list) {
      for (const [, href] of allText(a).matchAll(LINK)) {
        if (/^https:\/\//.test(href)) continue;
        const m = new RegExp(`^${prefix}/learn/([a-z0-9-]+)(?:#([a-z0-9-]+))?$`).exec(href);
        expect(m, `${a.slug} → ${href}`).not.toBeNull();
        expect(anchors.has(m![1]), `${a.slug} → ${href}`).toBe(true);
        if (m![2]) expect(anchors.get(m![1])!.has(m![2]), `${a.slug} → ${href}`).toBe(true);
      }
      for (const s of a.related) expect(ALL_ARTICLES.some((x) => x.slug === s), s).toBe(true);
      for (const id of a.templates) expect(TEMPLATES.some((t) => t.id === id), id).toBe(true);
      for (const s of a.diagramTypes) expect(DIAGRAM_TYPES.some((t) => t.slug === s), s).toBe(true);
      expect(CATEGORIES.some((c) => c.slug === a.category)).toBe(true);
      for (const r of a.references) expect(r.url, r.title).toMatch(/^https:\/\//);
    }
  });

  it('keeps thin topic pages out of the index and lists every published page in the sitemap', () => {
    for (const l of LOCALES) for (const c of CATEGORIES) expect(isTopicIndexable(l, c.slug)).toBe(articlesInCategory(l, c.slug).length >= 2);
    const paths = learnSitemapEntries().map((e) => e.path);
    expect(paths).toContain('/learn');
    for (const a of published) expect(paths).toContain(`/learn/${a.slug}`);
    for (const a of ALL_ARTICLES.filter((x) => x.status === 'draft')) expect(paths).not.toContain(`/learn/${a.slug}`);
    const map = sitemap();
    const urls = map.map((e) => e.url);
    expect(urls).toContain('https://drawascode.com/learn/kafka-explained');
    expect(urls).toContain('https://drawascode.com/es/learn/kafka-explained');
    expect(map.find((e) => e.url === 'https://drawascode.com/es/learn')?.alternates?.languages).toEqual({ en: 'https://drawascode.com/learn', es: 'https://drawascode.com/es/learn' });
    expect(new Set(urls).size).toBe(urls.length);
  });

  it('builds prev/next and a search index without the article bodies', () => {
    expect(neighbours('en', published[0].slug).prev).toBeUndefined();
    expect(neighbours('en', published[0].slug).next?.slug).toBe(published[1].slug);
    const idx = searchIndex('en');
    expect(idx.find((e) => e.slug === 'kafka-explained')?.text).toContain('consumer groups');
    const es = searchIndex('es');
    expect(es.find((e) => e.slug === 'kafka-explained')?.href).toBe('/es/learn/kafka-explained');
    expect(es.find((e) => e.slug === 'kafka-explained')?.text).toContain('grupos de consumidores');
    const body = blockText(published[0].sections[0].blocks[0]);
    expect(idx[0].text.length).toBeLessThan(body.length * 3);
  });
});

describe('learning hub in Spanish', () => {
  const es = TRANSLATIONS.es!;

  it('translates every published article with the same structure', () => {
    for (const a of published) {
      const t = es[a.slug];
      expect(t, a.slug).toBeDefined();
      expect(t.sections.map((s) => s.id), a.slug).toEqual(a.sections.map((s) => s.id));
      // Same blocks in the same order, so diagrams, anchors and analytics ids line up.
      for (const [i, s] of a.sections.entries()) expect(t.sections[i].blocks.map((b) => b.type), `${a.slug}/${s.id}`).toEqual(s.blocks.map((b) => b.type));
      const ids = (x: Pick<Article, 'sections'>) => x.sections.flatMap((s) => s.blocks.flatMap((b) => (b.type === 'diagram' ? [b.id] : [])));
      expect(ids(t), a.slug).toEqual(ids(a));
      expect(wordCount({ ...a, ...t }), a.slug).toBeGreaterThan(1500);
    }
  });

  it("keeps each diagram's shape when translating its labels", () => {
    for (const a of published) {
      const en = diagramsOf(a);
      const tr = diagramsOf({ ...a, ...es[a.slug] });
      for (const [i, b] of en.entries()) {
        const x = parse(b.dsl).diagram, y = parse(tr[i].dsl).diagram;
        expect(y.nodes.map((n) => [n.id, n.kind]), b.id).toEqual(x.nodes.map((n) => [n.id, n.kind]));
        expect(y.edges.length, b.id).toBe(x.edges.length);
        expect(y.flows.map((f) => f.steps.length), b.id).toEqual(x.flows.map((f) => f.steps.length));
        expect(tr[i].direction, b.id).toBe(b.direction);
      }
    }
  });

  it('has Spanish search titles and descriptions within the limits', () => {
    for (const a of inLang('es')) {
      expect(a.seoTitle.length, a.slug).toBeLessThanOrEqual(60);
      expect(a.description.length, a.slug).toBeGreaterThanOrEqual(120);
      expect(a.description.length, a.slug).toBeLessThanOrEqual(165);
      expect(a.title.length, a.slug).toBeLessThanOrEqual(110);
    }
    for (const c of categoriesFor('es')) {
      expect(c.es, c.slug).toBeDefined();
      expect(c.seoTitle.length, c.slug).toBeLessThanOrEqual(60);
      expect(c.description.length, c.slug).toBeLessThanOrEqual(165);
    }
    const primaries = inLang('es').map((a) => a.keywords.primary);
    expect(new Set(primaries).size).toBe(primaries.length);
    expect(LEARN_UI.es.hubDesc.length).toBeLessThanOrEqual(165);
    expect(Object.keys(LEARN_UI.es).sort()).toEqual(Object.keys(LEARN_UI.en).sort());
  });
});

describe('learning hub analytics', () => {
  it('declares the learning events and only safe parameters', () => {
    for (const e of ['learn_hub_viewed', 'article_viewed', 'article_scroll_depth', 'article_toc_clicked', 'article_diagram_interacted',
      'article_diagram_opened_in_editor', 'article_cta_clicked', 'related_article_clicked', 'article_search_used']) expect(EVENTS).toContain(e);
    for (const e of EVENTS) expect(e.length).toBeLessThanOrEqual(40);
    expect(sanitizeParams({ article_slug: 'kafka-explained', content_section: 'replication', percent_scrolled: 50, query: 'secret' } as never))
      .toEqual({ article_slug: 'kafka-explained', content_section: 'replication', percent_scrolled: 50 });
    expect(pageType('/learn')).toBe('learn_hub');
    expect(pageType('/learn/kafka-explained')).toBe('learn_page');
    expect(pageType('/es/learn/kafka-explained')).toBe('learn_page');
  });
});
