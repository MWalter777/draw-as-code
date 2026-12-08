import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowRight, ChevronRight, Play } from 'lucide-react';
import { diagramFromDsl } from '../../library/load';
import { TEMPLATES } from '../../library/templates';
import { CATEGORY_META, GROUP_BY_KIND, shapeOf } from '../../library/shapes';
import { contentBounds, renderToSvg, BUBBLE_ROOM } from '../../render/svg';
import { GROUP_ICONS, iconSvg } from '../../render/icons';
import { encodeShare } from '../../io/share';
import { groupDoc, groupTitle, shapeDoc, shapeTitle, templateText, withContentLocale, type Locale } from '../../i18n';
import { DIAGRAM_TYPES, DIAGRAMS_PATH, DT_UI, diagramTypePath, type DiagramType } from '../../i18n/diagramTypes';
import { LANDING } from '../../i18n/landing';
import { absoluteUrl, jsonLd, localePath, localizedAlternates, ogBase } from '../../seo/site';
import { templatePath } from '../../seo/templates';
import { highlight } from './DiagramAsCodePage';
import { LangLinks, LegalFooterLinks, Logo, localePrefix, studioHref } from './LandingPage';
import { LiveDiagram } from './LiveDiagram';
import { SupportButton, SupportFooterLink } from '../SupportDialog';
import { FeedbackFooterLink } from '../FeedbackDialog';
import { AdSlot } from '../AdSlot';
import { learnPath, publishedArticles } from '../../learn';

/**
 * /diagrams and /diagrams/<slug> (plus /es/...): one page per kind of diagram people search for
 * (BPMN, ER diagram, network diagram…). Copy lives in src/i18n/diagramTypes.ts; the symbols
 * table comes from the shape docs and the example is a real template, rendered on the server.
 */

export const typeBySlug = (slug: string) => DIAGRAM_TYPES.find((t) => t.slug === slug);

export function diagramTypeMetadata(l: Locale, slug: string): Metadata {
  const t = typeBySlug(slug)!;
  const c = t[l];
  const path = diagramTypePath(slug);
  return {
    title: c.metaTitle,
    description: c.metaDesc,
    alternates: localizedAlternates(l, path),
    openGraph: { ...ogBase(l, localePath(l, path)), type: 'article', title: c.metaTitle, description: c.metaDesc },
  };
}

export function diagramsHubMetadata(l: Locale): Metadata {
  const u = DT_UI[l];
  return {
    title: u.hubTitle,
    description: u.hubDesc,
    alternates: localizedAlternates(l, DIAGRAMS_PATH),
    openGraph: { ...ogBase(l, localePath(l, DIAGRAMS_PATH)), title: u.hubTitle, description: u.hubDesc },
  };
}

function H2({ id, children }: { id?: string; children: ReactNode }) {
  return <h2 id={id} className="scroll-mt-20 text-[24px] font-bold tracking-tight sm:text-[28px]">{children}</h2>;
}

/** Inline `code` in copy strings (written with backticks). */
function rich(s: string): ReactNode[] {
  return s.split(/(`[^`]+`)/).map((p, i) => (p.startsWith('`') && p.endsWith('`')
    ? <code key={i} className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[0.9em] text-slate-800">{p.slice(1, -1)}</code>
    : p));
}

function tile(icon: string, color: string) {
  return `<svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true"><rect width="36" height="36" rx="9" fill="${color}"/>${iconSvg(icon, 9, 9, 18, '#ffffff', 2.2)}</svg>`;
}

async function exampleData(l: Locale, dsl: string, direction: 'LR' | 'TB', slug: string) {
  const src = /\ndirection (LR|TB)/.test(dsl) ? dsl.replace(/\ndirection (LR|TB)/, `\ndirection ${direction}`) : `direction ${direction}\n${dsl}`;
  const d = await diagramFromDsl(src);
  const b = contentBounds(d);
  const pad = 24;
  const frame = { x: b.x - pad, y: b.y - pad - BUBBLE_ROOM + 10, w: b.w + pad * 2, h: b.h + pad * 2 + BUBBLE_ROOM - 10 };
  const base = withContentLocale(l, () => renderToSvg(d, { frame, idPrefix: `dt-${slug}-${direction}`, background: false }).svg);
  return { d, base, frame };
}

function Shell({ locale, path, children }: { locale: Locale; path: string; children: ReactNode }) {
  const nav = LANDING[locale];
  const u = DT_UI[locale];
  const home = localePrefix(locale) || '/';
  return (
    <div className="lp min-h-screen bg-white text-slate-900" lang={locale}>
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/80 backdrop-blur-md" data-track-section="header">
        <nav className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:gap-6 sm:px-6" aria-label={nav.nav.main}>
          <Link href={home} aria-label={nav.nav.home}><Logo /></Link>
          <Link href={localePath(locale, DIAGRAMS_PATH)} className="hidden text-[14px] text-slate-600 hover:text-slate-900 md:inline">{u.hub}</Link>
          {locale === 'en' && <Link href="/templates" className="hidden text-[14px] text-slate-600 hover:text-slate-900 md:inline">{nav.nav.templates}</Link>}
          <span className="ml-auto"><LangLinks locale={locale} path={path} /></span>
          <SupportButton locale={locale} variant="nav" />
          <Link href={studioHref(locale)} className="lp-btn lp-btn-primary" data-track="primary_cta_clicked" data-track-id="nav_open_studio"><span className="hidden sm:inline">{nav.nav.open}</span><span className="sm:hidden">{nav.footer.studio}</span> <ArrowRight size={16} /></Link>
        </nav>
      </header>
      {children}
      <footer className="border-t border-slate-200" data-track-section="footer">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          <nav aria-label={u.hub} className="mb-6 flex flex-wrap justify-center gap-x-5 gap-y-2 text-[13.5px] text-slate-600">
            {DIAGRAM_TYPES.map((t) => <Link key={t.slug} href={localePath(locale, diagramTypePath(t.slug))} className="hover:text-slate-900">{t[locale].name}</Link>)}
          </nav>
          <div className="flex flex-col items-center justify-between gap-4 text-[13.5px] text-slate-500 sm:flex-row">
            <Logo />
            <div className="flex flex-wrap justify-center gap-5">
              <Link href={home} className="hover:text-slate-800">{u.home}</Link>
              <Link href={localePath(locale, '/diagram-as-code')} className="hover:text-slate-800">Diagram as code</Link>
              {locale === 'en' && <Link href="/templates" className="hover:text-slate-800">{nav.nav.templates}</Link>}
              {locale === 'en' && <Link href="/learn" className="hover:text-slate-800">Learn</Link>}
              <Link href={studioHref(locale)} className="hover:text-slate-800">{nav.footer.studio}</Link>
              <LegalFooterLinks locale={locale} />
              <SupportFooterLink locale={locale} />
              <FeedbackFooterLink locale={locale} />
            </div>
            <span className="flex items-center gap-3">{nav.footer.local} <LangLinks locale={locale} path={path} /></span>
          </div>
        </div>
      </footer>
    </div>
  );
}

function Crumbs({ items }: { items: { name: string; path?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="text-[13px] text-slate-500">
      <ol className="flex flex-wrap items-center gap-1">
        {items.map((x, i) => (
          <li key={x.name} className="flex items-center gap-1">
            {i > 0 && <ChevronRight size={13} aria-hidden className="text-slate-400" />}
            {x.path ? <Link href={x.path} className="hover:text-slate-800">{x.name}</Link> : <span aria-current="page" className="text-slate-700">{x.name}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}

const breadcrumbLd = (items: { name: string; path: string }[]) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: x.name, item: absoluteUrl(x.path) })),
});

export async function DiagramTypePage({ locale, slug }: { locale: Locale; slug: string }) {
  const t = typeBySlug(slug)!;
  const c = t[locale];
  const u = DT_UI[locale];
  const home = localePrefix(locale) || '/';
  const path = diagramTypePath(slug);
  const tpl = TEMPLATES.find((x) => x.id === t.example)!;
  const [wide, tall] = await Promise.all([exampleData(locale, tpl.dsl, 'LR', slug), exampleData(locale, tpl.dsl, 'TB', slug)]);
  const exampleHref = `${studioHref(locale)}#share=${encodeShare(wide.d)}`;
  const crumbs = [{ name: u.home, path: home }, { name: u.hub, path: localePath(locale, DIAGRAMS_PATH) }, { name: c.name, path: localePath(locale, path) }];
  const symbols = [
    ...t.symbols.nodes.map((k) => {
      const s = shapeOf(k);
      return { key: k, title: shapeTitle(k, locale), what: shapeDoc(k, locale).what, icon: tile(s.icon, CATEGORY_META[s.category].color) };
    }),
    ...t.symbols.groups.map((k) => ({
      key: k, title: `${groupTitle(k, locale)} (${u.container})`, what: groupDoc(k, locale).what,
      icon: tile(GROUP_ICONS[k] ?? 'Square', GROUP_BY_KIND.get(k)?.color ?? '#64748b'),
    })),
  ];
  const others = DIAGRAM_TYPES.filter((x) => x.slug !== slug);
  // Guides are English only, so the Spanish page does not link to them.
  const guides = locale === 'en' ? publishedArticles().filter((g) => g.status === 'published' && g.diagramTypes.includes(slug)) : [];

  return (
    <Shell locale={locale} path={path}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbLd(crumbs)) }} />
      <main data-testid="dt-page">
        <section className="lp-hero relative overflow-hidden">
          <div className="mx-auto max-w-6xl px-4 pb-12 pt-8 sm:px-6 sm:pt-10">
            <Crumbs items={[crumbs[0], crumbs[1], { name: c.name }]} />
            <div className="mx-auto mt-8 max-w-3xl text-center">
              <h1 className="text-[34px] font-extrabold leading-[1.1] tracking-tight sm:text-[50px]">{c.h1}</h1>
              <p className="mx-auto mt-5 max-w-2xl text-[17px] leading-relaxed text-slate-600 sm:text-[18.5px]">{c.lead}</p>
              <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Link href={studioHref(locale, `template=${t.example}`)} className="lp-btn lp-btn-primary lp-btn-lg" data-track="primary_cta_clicked" data-track-id={`diagram_type_start_${t.slug}`} data-track-section="diagram_type_hero" data-testid="dt-cta">{u.cta} <ArrowRight size={18} /></Link>
                <a href={exampleHref} className="lp-btn lp-btn-ghost lp-btn-lg" data-track="secondary_cta_clicked" data-track-id={`diagram_type_example_${t.slug}`}><Play size={17} fill="currentColor" /> {u.ctaExample}</a>
              </div>
              {guides.length > 0 && (
                <p className="mt-6 text-[14.5px] text-slate-600" data-testid="dt-guides">
                  Learn the concepts first:{' '}
                  {guides.map((g, i) => <span key={g.slug}>{i > 0 && ' · '}<Link href={learnPath(g.slug)} className="font-medium text-indigo-600 hover:text-indigo-800" data-track="related_article_clicked" data-track-id={`dt_guide_${g.slug}`} data-track-cta-location="diagram_type_hero">{g.seoTitle.replace(/, with diagrams$/, '')}</Link></span>)}
                </p>
              )}
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <section className="mx-auto max-w-3xl py-12">
            <H2>{c.whatH}</H2>
            {c.whatP.map((p, i) => <p key={i} className="mt-4 text-[16.5px] leading-relaxed text-slate-700">{rich(p)}</p>)}
          </section>

          <section className="py-8" aria-labelledby="example">
            <H2 id="example">{u.exampleH}: {templateText(tpl, locale).name}</H2>
            <p className="mt-3 max-w-3xl text-[16px] leading-relaxed text-slate-600">{u.exampleP}</p>
            <div className="mt-8 lp-window">
              <div className="lp-window-bar">
                <span className="lp-dot bg-rose-400" /><span className="lp-dot bg-amber-400" /><span className="lp-dot bg-emerald-400" />
                <span className="ml-3 truncate text-[12.5px] text-slate-500">{templateText(tpl, locale).name}</span>
                <span className="lp-live-badge ml-auto"><span className="lp-live-pulse" /> {u.live}</span>
              </div>
              <div className="hidden p-6 sm:block"><LiveDiagram diagram={wide.d} base={wide.base} frame={wide.frame} locale={locale} /></div>
              <div className="p-3 sm:hidden"><LiveDiagram diagram={tall.d} base={tall.base} frame={tall.frame} locale={locale} /></div>
            </div>
            <details className="mx-auto mt-6 max-w-3xl">
              <summary className="cursor-pointer text-[14px] font-medium text-indigo-600">{u.codeLabel}</summary>
              <pre className="lp-pre mt-3 max-h-[480px] overflow-auto text-[12.5px] !leading-[1.7]" data-testid="dt-code"><code>{highlight(tpl.dsl)}</code></pre>
            </details>
          </section>

          <section className="py-12" aria-labelledby="symbols">
            <H2 id="symbols">{u.symbolsH}</H2>
            <p className="mt-3 text-[16px] text-slate-600">{u.symbolsP}</p>
            <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200">
              <table className="w-full min-w-[560px] text-left text-[14px]" data-testid="dt-symbols">
                <thead className="bg-slate-50 text-[12.5px] uppercase tracking-wider text-slate-500">
                  <tr>{u.symbolCols.map((h) => <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {symbols.map((s) => (
                    <tr key={s.key}>
                      <td className="px-4 py-2.5"><span className="flex items-center gap-3"><span className="shrink-0" dangerouslySetInnerHTML={{ __html: s.icon }} /><span className="font-medium">{s.title}</span></span></td>
                      <td className="whitespace-nowrap px-4 py-2.5"><code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[13px] text-slate-800">{s.key}</code></td>
                      <td className="px-4 py-2.5 text-slate-600">{s.what}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="py-12">
            <H2>{u.stepsH}</H2>
            <ol className="mt-6 grid gap-4 sm:grid-cols-3">
              {c.steps.map((s, i) => (
                <li key={s.title} className="rounded-2xl border border-slate-200 p-5">
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-indigo-50 text-[14px] font-bold text-indigo-600">{i + 1}</span>
                  <h3 className="mt-3 font-semibold">{s.title}</h3>
                  <p className="mt-1.5 text-[14.5px] leading-relaxed text-slate-600">{rich(s.text)}</p>
                </li>
              ))}
            </ol>
          </section>

          <section className="py-12">
            <H2>{u.templatesH}</H2>
            <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {t.templates.map((id) => {
                const x = TEMPLATES.find((y) => y.id === id)!;
                const tt = templateText(x, locale);
                return (
                  <li key={id}>
                    <Link href={locale === 'en' ? templatePath(id) : studioHref(locale, `template=${id}`)} className="block h-full rounded-2xl border border-slate-200 p-4 hover:border-indigo-300" data-testid={`dt-tpl-${id}`}>
                      <span className="font-semibold">{tt.name}</span>
                      <span className="mt-1 block text-[13.5px] leading-snug text-slate-600">{tt.description}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="mx-auto max-w-3xl py-12">
            <H2>{u.faqH}</H2>
            <dl className="mt-6 divide-y divide-slate-200 border-y border-slate-200">
              {c.faq.map((f) => (
                <div key={f.q} className="py-4">
                  <dt className="font-semibold">{f.q}</dt>
                  <dd className="mt-1.5 text-[15px] leading-relaxed text-slate-600">{rich(f.a)}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="py-12">
            <H2>{u.otherH}</H2>
            <ul className="mt-6 flex flex-wrap gap-2">
              {others.map((o) => (
                <li key={o.slug}><Link href={localePath(locale, diagramTypePath(o.slug))} className="inline-block rounded-full border border-slate-200 px-4 py-2 text-[14px] hover:border-indigo-300">{o[locale].name}</Link></li>
              ))}
            </ul>
          </section>

          <section className="py-14 text-center">
            <H2>{u.endH}</H2>
            <p className="mx-auto mt-3 max-w-xl text-[16px] text-slate-600">{u.endP}</p>
            <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link href={studioHref(locale, `template=${t.example}`)} className="lp-btn lp-btn-primary lp-btn-lg">{u.cta} <ArrowRight size={18} /></Link>
              <a href={exampleHref} className="lp-btn lp-btn-ghost lp-btn-lg" data-track="secondary_cta_clicked" data-track-id={`diagram_type_example_${t.slug}`}><Play size={17} fill="currentColor" /> {u.ctaExample}</a>
            </div>
          </section>
        </div>
        <AdSlot variant="page" locale={locale} />
      </main>
    </Shell>
  );
}

/** Symbol icons for a hub card: the first few shapes of the type. */
function cardIcons(t: DiagramType) {
  return t.symbols.nodes.slice(0, 4).map((k) => {
    const s = shapeOf(k);
    return tile(s.icon, CATEGORY_META[s.category].color);
  });
}

export function DiagramsHubPage({ locale }: { locale: Locale }) {
  const u = DT_UI[locale];
  const home = localePrefix(locale) || '/';
  const crumbs = [{ name: u.home, path: home }, { name: u.hub, path: localePath(locale, DIAGRAMS_PATH) }];
  return (
    <Shell locale={locale} path={DIAGRAMS_PATH}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbLd(crumbs)) }} />
      <main data-testid="dt-hub">
        <section className="lp-hero relative overflow-hidden">
          <div className="mx-auto max-w-6xl px-4 pb-10 pt-8 sm:px-6 sm:pt-10">
            <Crumbs items={[crumbs[0], { name: u.hub }]} />
            <div className="mx-auto mt-8 max-w-3xl text-center">
              <h1 className="text-[34px] font-extrabold leading-[1.1] tracking-tight sm:text-[50px]">{u.hubH1}</h1>
              <p className="mx-auto mt-5 max-w-2xl text-[17px] leading-relaxed text-slate-600 sm:text-[18.5px]">{u.hubLead}</p>
            </div>
          </div>
        </section>
        <div className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {DIAGRAM_TYPES.map((t) => (
              <li key={t.slug}>
                <Link href={localePath(locale, diagramTypePath(t.slug))} className="block h-full rounded-2xl border border-slate-200 p-5 hover:border-indigo-300" data-testid={`dt-card-${t.slug}`}>
                  <span className="flex gap-1.5">{cardIcons(t).map((svg, i) => <span key={i} dangerouslySetInnerHTML={{ __html: svg }} />)}</span>
                  <h2 className="mt-4 text-[18px] font-semibold">{t[locale].name}</h2>
                  <p className="mt-1.5 text-[14px] leading-relaxed text-slate-600">{t[locale].metaDesc}</p>
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <AdSlot variant="page" locale={locale} />
      </main>
    </Shell>
  );
}
