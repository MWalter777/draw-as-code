import { describe, expect, it } from 'vitest';
import { TEMPLATES } from '../src/library/templates';
import { TEMPLATE_SEO_TITLES, relatedTemplates, templateSeoTitle } from '../src/seo/templates';
import { SITE_URL, absoluteUrl, jsonLd, localePath, localizedAlternates } from '../src/seo/site';
import sitemap from '../src/app/sitemap';
import robots from '../src/app/robots';

describe('site URLs', () => {
  it('builds absolute production URLs', () => {
    expect(SITE_URL).toBe('https://drawascode.com');
    expect(absoluteUrl('/')).toBe('https://drawascode.com/');
    expect(absoluteUrl('/templates')).toBe('https://drawascode.com/templates');
    expect(localePath('en')).toBe('/');
    expect(localePath('es')).toBe('/es');
    expect(localePath('es', '/privacy')).toBe('/es/privacy');
  });

  it('gives each language a self canonical and reciprocal hreflang with x-default', () => {
    const en = localizedAlternates('en', '/privacy')!;
    const es = localizedAlternates('es', '/privacy')!;
    expect(en.canonical).toBe('https://drawascode.com/privacy');
    expect(es.canonical).toBe('https://drawascode.com/es/privacy');
    expect(en.languages).toEqual(es.languages);
    expect(en.languages).toEqual({
      en: 'https://drawascode.com/privacy',
      es: 'https://drawascode.com/es/privacy',
      'x-default': 'https://drawascode.com/privacy',
    });
  });

  it('serializes JSON-LD without a way out of the script tag', () => {
    expect(jsonLd({ a: '</script><script>alert(1)</script>' })).not.toContain('<');
  });
});

describe('template pages', () => {
  it('every template has its own search heading', () => {
    for (const t of TEMPLATES) expect(TEMPLATE_SEO_TITLES[t.id], t.id).toBeTruthy();
    const titles = TEMPLATES.map(templateSeoTitle);
    expect(new Set(titles).size).toBe(titles.length);
  });

  it('has no headings for templates that no longer exist', () => {
    const ids = new Set(TEMPLATES.map((t) => t.id));
    for (const id of Object.keys(TEMPLATE_SEO_TITLES)) expect(ids.has(id), id).toBe(true);
  });

  it('every template description is unique (they become meta descriptions)', () => {
    const d = TEMPLATES.map((t) => t.description);
    expect(new Set(d).size).toBe(d.length);
  });

  it('related templates exclude the page itself and prefer the same category', () => {
    const t = TEMPLATES.find((x) => x.id === 'observer')!;
    const r = relatedTemplates(t);
    expect(r).toHaveLength(4);
    expect(r.some((x) => x.id === t.id)).toBe(false);
    expect(r[0].category).toBe(t.category);
  });
});

describe('sitemap and robots', () => {
  const urls = sitemap().map((e) => e.url);

  it('lists every indexable page once, with absolute URLs', () => {
    expect(urls).toContain('https://drawascode.com/home');
    expect(urls).not.toContain('https://drawascode.com/');
    expect(urls).toContain('https://drawascode.com/es/home');
    expect(urls).toContain('https://drawascode.com/templates');
    expect(urls).toContain('https://drawascode.com/diagram-as-code');
    expect(urls).toContain('https://drawascode.com/es/diagram-as-code');
    expect(urls).toContain('https://drawascode.com/es/privacy');
    for (const t of TEMPLATES) expect(urls).toContain(`https://drawascode.com/templates/${t.id}`);
    expect(new Set(urls).size).toBe(urls.length);
    for (const u of urls) expect(u.startsWith('https://drawascode.com/')).toBe(true);
  });

  it('leaves out the noindex studio and the API', () => {
    expect(urls.some((u) => u.includes('/app') || u.includes('/api'))).toBe(false);
  });

  it('allows crawling in production and points at the sitemap', () => {
    const r = robots();
    expect(r.sitemap).toBe('https://drawascode.com/sitemap.xml');
    expect(r.rules).toEqual({ userAgent: '*', allow: '/', disallow: ['/api/', '/admin', '/auth/', '/invite/'] });
  });

  it('blocks crawling on preview deployments', () => {
    const prev = process.env.VERCEL_ENV;
    process.env.VERCEL_ENV = 'preview';
    try {
      expect(robots().rules).toEqual({ userAgent: '*', disallow: '/' });
    } finally {
      if (prev === undefined) delete process.env.VERCEL_ENV; else process.env.VERCEL_ENV = prev;
    }
  });
});
