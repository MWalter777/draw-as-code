import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowRight, ChevronRight, Play } from 'lucide-react';
import { diagramFromDsl } from '../../library/load';
import { TEMPLATES } from '../../library/templates';
import { contentBounds, renderToSvg, BUBBLE_ROOM } from '../../render/svg';
import { encodeShare } from '../../io/share';
import { templateText, withContentLocale, type Locale } from '../../i18n';
import { DAC, DAC_EXAMPLE, DAC_TEMPLATES } from '../../i18n/diagramAsCode';
import { LANDING } from '../../i18n/landing';
import { absoluteUrl, jsonLd, localePath, localizedAlternates, ogBase } from '../../seo/site';
import { templatePath } from '../../seo/templates';
import { LangLinks, LegalFooterLinks, Logo, localePrefix, studioHref } from './LandingPage';
import { LiveDiagram } from './LiveDiagram';
import { SupportButton, SupportFooterLink } from '../SupportDialog';
import { FeedbackFooterLink } from '../FeedbackDialog';
import { AdSlot } from '../AdSlot';

/**
 * /diagram-as-code (and /es/diagram-as-code): a guide to writing diagrams as code with
 * draw-as-code. The example is real DSL, rendered on the server and animated in the page, and
 * the syntax table is checked against the parser by a unit test.
 */

export const DAC_PATH = '/diagram-as-code';

export function diagramAsCodeMetadata(l: Locale): Metadata {
  const c = DAC[l];
  const path = localePath(l, DAC_PATH);
  return {
    title: c.metaTitle,
    description: c.metaDesc,
    alternates: localizedAlternates(l, DAC_PATH),
    openGraph: { ...ogBase(l, path), type: 'article', title: c.metaTitle, description: c.metaDesc },
  };
}

/** Light syntax colouring for the example (classes from .lp-pre in globals.css). */
export function highlight(code: string): ReactNode[] {
  const TOKEN = /("(?:[^"\\]|\\.)*")|(#[0-9a-fA-F]{3,8}\b)|(\s#.*$)|(->|~>|=>|<-)|(\b[a-z]+=)|(\b\d+(?:ms|s)\b)/g;
  return code.split('\n').map((line, li) => {
    const out: ReactNode[] = [];
    // A leading word is a keyword (shape kind, title, direction, flow) unless an arrow follows it.
    const m = /^(\s*)([a-z]+)(?!\s*(?:->|~>|=>|<-|,))\b/.exec(line);
    let i = 0;
    if (m) {
      out.push(m[1], <span key="k" className="k">{m[2]}</span>);
      i = m[0].length;
    }
    const rest = line.slice(i);
    let last = 0;
    for (const t of rest.matchAll(TOKEN)) {
      const at = t.index ?? 0;
      if (at > last) out.push(rest.slice(last, at));
      const cls = t[1] ? 's' : t[2] ? 'n' : t[3] ? 'c' : t[4] ? 'o' : t[5] ? 'a' : 'n';
      out.push(<span key={at} className={cls}>{t[0]}</span>);
      last = at + t[0].length;
    }
    out.push(rest.slice(last));
    return <span key={li}>{out}{'\n'}</span>;
  });
}

async function exampleData(l: Locale, direction: 'LR' | 'TB') {
  const d = await diagramFromDsl(DAC_EXAMPLE[l].replace('direction LR', `direction ${direction}`));
  const b = contentBounds(d);
  const pad = 24;
  const frame = { x: b.x - pad, y: b.y - pad - BUBBLE_ROOM + 10, w: b.w + pad * 2, h: b.h + pad * 2 + BUBBLE_ROOM - 10 };
  const base = withContentLocale(l, () => renderToSvg(d, { frame, idPrefix: `dac-${direction}`, background: false }).svg);
  return { d, base, frame };
}

function H2({ id, children }: { id?: string; children: ReactNode }) {
  return <h2 id={id} className="scroll-mt-20 text-[24px] font-bold tracking-tight sm:text-[28px]">{children}</h2>;
}

export async function DiagramAsCodePage({ locale }: { locale: Locale }) {
  const c = DAC[locale];
  const nav = LANDING[locale];
  const home = localePrefix(locale) || '/';
  // Wide screens get the left-to-right layout, phones a top-to-bottom one that stays readable.
  const [wide, tall] = await Promise.all([exampleData(locale, 'LR'), exampleData(locale, 'TB')]);
  // The example opens in the studio through a share link: the diagram travels in the URL fragment.
  const exampleHref = `${studioHref(locale)}#share=${encodeShare(wide.d)}`;
  const examples = DAC_TEMPLATES.map((id) => TEMPLATES.find((t) => t.id === id)!);
  const crumbs = [{ name: c.home, path: home }, { name: c.crumb, path: localePath(locale, DAC_PATH) }];
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: x.name, item: absoluteUrl(x.path) })),
  };

  return (
    <div className="lp min-h-screen bg-white text-slate-900" lang={locale}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(ld) }} />
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/80 backdrop-blur-md" data-track-section="header">
        <nav className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:gap-6 sm:px-6" aria-label={nav.nav.main}>
          <Link href={home} aria-label={nav.nav.home}><Logo /></Link>
          {locale === 'en' && <Link href="/templates" className="hidden text-[14px] text-slate-600 hover:text-slate-900 md:inline">{nav.nav.templates}</Link>}
          <span className="ml-auto"><LangLinks locale={locale} path={DAC_PATH} /></span>
          <SupportButton locale={locale} variant="nav" />
          <Link href={studioHref(locale)} className="lp-btn lp-btn-primary" data-track="primary_cta_clicked" data-track-id="nav_open_studio"><span className="hidden sm:inline">{nav.nav.open}</span><span className="sm:hidden">{nav.footer.studio}</span> <ArrowRight size={16} /></Link>
        </nav>
      </header>

      <main data-testid="dac-page">
        <section className="lp-hero relative overflow-hidden">
          <div className="mx-auto max-w-6xl px-4 pb-14 pt-8 sm:px-6 sm:pt-10">
            <nav aria-label="Breadcrumb" className="text-[13px] text-slate-500">
              <ol className="flex flex-wrap items-center gap-1">
                <li><Link href={home} className="hover:text-slate-800">{c.home}</Link></li>
                <li className="flex items-center gap-1"><ChevronRight size={13} aria-hidden className="text-slate-400" /><span aria-current="page" className="text-slate-700">{c.crumb}</span></li>
              </ol>
            </nav>
            <div className="mx-auto mt-8 max-w-3xl text-center">
              <span className="lp-eyebrow">{c.eyebrow}</span>
              <h1 className="mt-5 text-[34px] font-extrabold leading-[1.1] tracking-tight sm:text-[50px]">{c.h1}</h1>
              <p className="mx-auto mt-5 max-w-2xl text-[17px] leading-relaxed text-slate-600 sm:text-[18.5px]">{c.lead}</p>
              <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Link href={studioHref(locale, 'new=1')} className="lp-btn lp-btn-primary lp-btn-lg" data-track="primary_cta_clicked" data-track-id="guide_start_blank" data-track-section="guide_hero" data-testid="dac-cta">{c.cta} <ArrowRight size={18} /></Link>
                <a href={exampleHref} className="lp-btn lp-btn-ghost lp-btn-lg" data-track="secondary_cta_clicked" data-track-id="guide_open_example" data-track-section="guide_hero" data-testid="dac-example-open"><Play size={17} fill="currentColor" /> {c.ctaExample}</a>
              </div>
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <section className="mx-auto max-w-3xl py-12">
            <H2>{c.whatH}</H2>
            {c.whatP.map((p, i) => <p key={i} className="mt-4 text-[16.5px] leading-relaxed text-slate-700">{p}</p>)}
          </section>

          <section className="py-8" aria-labelledby="example">
            <H2 id="example">{c.exampleH}</H2>
            <p className="mt-3 max-w-3xl text-[16px] leading-relaxed text-slate-600">{c.exampleP}</p>
            <div className="mt-8 grid gap-6">
              <div className="mx-auto w-full min-w-0 max-w-3xl">
                <div className="mb-2 text-[12.5px] font-medium text-slate-500">{c.codeLabel}</div>
                <pre className="lp-pre text-[12.5px] !leading-[1.7]" data-testid="dac-code"><code>{highlight(DAC_EXAMPLE[locale])}</code></pre>
              </div>
              <div className="min-w-0">
                <div className="lp-window">
                  <div className="lp-window-bar">
                    <span className="lp-dot bg-rose-400" /><span className="lp-dot bg-amber-400" /><span className="lp-dot bg-emerald-400" />
                    <span className="ml-3 truncate text-[12.5px] text-slate-500">{c.resultLabel}</span>
                    <span className="lp-live-badge ml-auto"><span className="lp-live-pulse" /> {c.live}</span>
                  </div>
                  <div className="hidden p-6 sm:block"><LiveDiagram diagram={wide.d} base={wide.base} frame={wide.frame} locale={locale} /></div>
                  <div className="p-3 sm:hidden"><LiveDiagram diagram={tall.d} base={tall.base} frame={tall.frame} locale={locale} /></div>
                </div>
              </div>
            </div>
          </section>

          <section className="py-12">
            <H2>{c.whyH}</H2>
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {c.why.map((w) => (
                <div key={w.title} className="rounded-2xl border border-slate-200 p-5">
                  <h3 className="font-semibold">{w.title}</h3>
                  <p className="mt-1.5 text-[14.5px] leading-relaxed text-slate-600">{w.text}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="py-12" aria-labelledby="syntax">
            <H2 id="syntax">{c.syntaxH}</H2>
            <p className="mt-3 text-[16px] text-slate-600">{c.syntaxP}</p>
            <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200">
              <table className="w-full min-w-[560px] text-left text-[14px]" data-testid="dac-syntax">
                <thead className="bg-slate-50 text-[12.5px] uppercase tracking-wider text-slate-500">
                  <tr><th scope="col" className="px-4 py-3 font-semibold">{c.syntaxCols[0]}</th><th scope="col" className="px-4 py-3 font-semibold">{c.syntaxCols[1]}</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {c.syntax.map((r) => (
                    <tr key={r.code}>
                      <td className="whitespace-nowrap px-4 py-2.5"><code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[13px] text-slate-800">{r.code}</code></td>
                      <td className="px-4 py-2.5 text-slate-600">{r.text}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-4 text-[14.5px] leading-relaxed text-slate-600">{c.shapesNote}</p>
          </section>

          <section className="py-12" aria-labelledby="compare">
            <H2 id="compare">{c.compareH}</H2>
            <p className="mt-3 text-[16px] text-slate-600">{c.compareP}</p>
            <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200">
              <table className="w-full min-w-[640px] text-left text-[14px]" data-testid="dac-compare">
                <thead className="bg-slate-50 text-[12.5px] uppercase tracking-wider text-slate-500">
                  <tr>{c.compareCols.map((h) => <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-slate-100 align-top">
                  {c.compare.map((r) => (
                    <tr key={r.tool}>
                      <th scope="row" className="px-4 py-3 font-semibold">{r.tool}</th>
                      <td className="px-4 py-3 text-slate-600">{r.known}</td>
                      <td className="px-4 py-3 text-slate-700">{r.pick}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-4 text-[14.5px] leading-relaxed text-slate-600">{c.togetherP}</p>
          </section>

          <section className="py-12">
            <H2>{c.stepsH}</H2>
            <ol className="mt-6 grid gap-4 sm:grid-cols-3">
              {c.steps.map((s, i) => (
                <li key={s.title} className="rounded-2xl border border-slate-200 p-5">
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-indigo-50 text-[14px] font-bold text-indigo-600">{i + 1}</span>
                  <h3 className="mt-3 font-semibold">{s.title}</h3>
                  <p className="mt-1.5 text-[14.5px] leading-relaxed text-slate-600">{s.text}</p>
                </li>
              ))}
            </ol>
          </section>

          <section className="py-12">
            <H2>{c.templatesH}</H2>
            <p className="mt-3 text-[16px] text-slate-600">{c.templatesP}</p>
            <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {examples.map((t) => {
                const tt = templateText(t, locale);
                return (
                  <li key={t.id}>
                    <Link href={locale === 'en' ? templatePath(t.id) : studioHref(locale, `template=${t.id}`)} className="block h-full rounded-2xl border border-slate-200 p-4 hover:border-indigo-300" data-testid={`dac-tpl-${t.id}`}>
                      <span className="font-semibold">{tt.name}</span>
                      <span className="mt-1 block text-[13.5px] leading-snug text-slate-600">{tt.description}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
            {locale === 'en' && <p className="mt-5 text-[14px]"><Link href="/templates" className="font-medium text-indigo-600 hover:text-indigo-800">{c.allTemplates} ({TEMPLATES.length}) →</Link></p>}
          </section>

          <section className="mx-auto max-w-3xl py-12">
            <H2>{c.faqH}</H2>
            <dl className="mt-6 divide-y divide-slate-200 border-y border-slate-200">
              {c.faq.map((f) => (
                <div key={f.q} className="py-4">
                  <dt className="font-semibold">{f.q}</dt>
                  <dd className="mt-1.5 text-[15px] leading-relaxed text-slate-600">{f.a}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="py-14 text-center">
            <H2>{c.endH}</H2>
            <p className="mx-auto mt-3 max-w-xl text-[16px] text-slate-600">{c.endP}</p>
            <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link href={studioHref(locale, 'new=1')} className="lp-btn lp-btn-primary lp-btn-lg" data-track="primary_cta_clicked" data-track-id="guide_final_start" data-track-section="guide_end">{c.cta} <ArrowRight size={18} /></Link>
              <a href={exampleHref} className="lp-btn lp-btn-ghost lp-btn-lg"><Play size={17} fill="currentColor" /> {c.ctaExample}</a>
            </div>
          </section>
        </div>
        <AdSlot variant="page" locale={locale} />
      </main>

      <footer className="border-t border-slate-200" data-track-section="footer">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-[13.5px] text-slate-500 sm:flex-row sm:px-6">
          <Logo />
          <div className="flex flex-wrap justify-center gap-5">
            <Link href={home} className="hover:text-slate-800">{c.home}</Link>
            <Link href={localePath(locale, '/diagrams')} className="hover:text-slate-800">{locale === 'es' ? 'Tipos de diagrama' : 'Diagram types'}</Link>
            {locale === 'en' && <Link href="/templates" className="hover:text-slate-800">{nav.nav.templates}</Link>}
            <Link href={studioHref(locale)} className="hover:text-slate-800">{nav.footer.studio}</Link>
            <LegalFooterLinks locale={locale} />
            <SupportFooterLink locale={locale} />
            <FeedbackFooterLink locale={locale} />
          </div>
          <span className="flex items-center gap-3">{nav.footer.local} <LangLinks locale={locale} path={DAC_PATH} /></span>
        </div>
      </footer>
    </div>
  );
}
