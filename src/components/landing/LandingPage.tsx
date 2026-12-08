import { DIAGRAM_TYPES, DIAGRAMS_PATH, DT_UI, diagramTypePath } from '../../i18n/diagramTypes';
import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight, BookOpen, Code2, Download, Github, GraduationCap, Link2, MessageSquareText, MonitorSmartphone, Play,
  ScanEye, Shapes, Sparkles, Upload, Workflow,
} from 'lucide-react';
import { diagramFromDsl, loadTemplate } from '../../library/load';
import { TEMPLATES, TEMPLATE_CATEGORIES } from '../../library/templates';
import { SHAPES } from '../../library/shapes';
import { contentBounds, renderToSvg, BUBBLE_ROOM } from '../../render/svg';
import { LiveDiagram, ShareRedirect } from './LiveDiagram';
import { SupportButton, SupportFooterLink } from '../SupportDialog';
import { FeedbackFooterLink } from '../FeedbackDialog';
import { LOCALES, templateCategoryTitle, templateText, withContentLocale, type Locale } from '../../i18n';
import { LANDING } from '../../i18n/landing';
import { HOME_PATH, SITE_NAME, absoluteUrl, homePath, jsonLd, localePath, localizedAlternates, ogBase } from '../../seo/site';
import { LogoMark } from '../LogoMark';
import { DAC } from '../../i18n/diagramAsCode';
import { AccountNav } from '../site/AccountNav';

const FEATURED = ['microservices', 'request-in-code', 'tls-handshake', 'saga', 'kubernetes', 'observer', 'oauth', 'order-state-machine'];
const FEATURE_ICONS = [Play, MessageSquareText, ScanEye, Code2, Sparkles, Github, BookOpen, Download, Link2];
const STEP_ICONS = [Shapes, Workflow, Play];
const EXTRA_ICONS = [GraduationCap, Upload, MonitorSmartphone];

const fill = (s: string) => s.replace(/\{n\}/g, String(TEMPLATES.length)).replace(/\{shapes\}/g, String(SHAPES.length));

/** Path prefix of each locale's pages: English lives at the root, others under /<locale>. */
export const localePrefix = (l: Locale) => (l === 'en' ? '' : `/${l}`);
/** Studio link that also tells the studio which language to use. */
export const studioHref = (l: Locale, query = '') => {
  const q = new URLSearchParams(query);
  if (l !== 'en') q.set('lang', l);
  const s = q.toString();
  return `/app${s ? `?${s}` : ''}`;
};

export function landingMetadata(l: Locale): Metadata {
  const c = LANDING[l];
  return {
    title: { absolute: c.metaTitle },
    description: fill(c.metaDesc),
    openGraph: { ...ogBase(l, localePath(l)), title: c.metaTitle, description: c.ogDesc },
    twitter: { card: 'summary_large_image', title: c.metaTitle, description: c.ogDesc },
    alternates: localizedAlternates(l, HOME_PATH),
  };
}

/** Structured data for the home page: the site itself and the free web app it offers. */
function landingJsonLd(l: Locale) {
  const c = LANDING[l];
  const home = absoluteUrl(homePath(l));
  return {
    '@context': 'https://schema.org',
    '@graph': [
      // Who publishes the site. Add social profiles to sameAs only once they exist and link back here.
      { '@type': 'Organization', '@id': `${absoluteUrl('/')}#organization`, name: SITE_NAME, url: absoluteUrl('/'), logo: { '@type': 'ImageObject', url: absoluteUrl('/icon.svg') } },
      { '@type': 'WebSite', '@id': `${absoluteUrl('/')}#website`, name: SITE_NAME, url: absoluteUrl('/'), inLanguage: LOCALES.map((x) => x.id), publisher: { '@id': `${absoluteUrl('/')}#organization` } },
      {
        '@type': 'WebApplication',
        '@id': `${absoluteUrl('/')}#app`,
        name: SITE_NAME,
        url: home,
        description: fill(c.metaDesc),
        applicationCategory: 'DesignApplication',
        operatingSystem: 'Any (runs in a web browser)',
        browserRequirements: 'Requires JavaScript',
        inLanguage: l,
        featureList: c.features.items.map((f) => f.title),
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        publisher: { '@id': `${absoluteUrl('/')}#organization` },
        creator: { '@type': 'Person', name: 'Walter Marroquin', url: CREATOR_URL, jobTitle: 'Software Engineer' },
      },
    ],
  };
}

async function heroData(l: Locale, direction: 'LR' | 'TB') {
  const d = await diagramFromDsl(LANDING[l].heroDsl.replace('direction LR', `direction ${direction}`));
  const b = contentBounds(d);
  const pad = 28;
  const frame = { x: b.x - pad, y: b.y - pad - BUBBLE_ROOM + 10, w: b.w + pad * 2, h: b.h + pad * 2 + BUBBLE_ROOM - 10 };
  const base = withContentLocale(l, () => renderToSvg(d, { frame, idPrefix: `hero-${direction}`, background: false }).svg);
  return { d, base, frame };
}

async function thumbnails(l: Locale) {
  return Promise.all(
    FEATURED.map(async (id) => {
      const t = TEMPLATES.find((x) => x.id === id)!;
      const d = await loadTemplate(id);
      const svg = withContentLocale(l, () => renderToSvg(d, { padding: 24, idPrefix: `t-${id}`, background: false }).svg);
      return { t, svg, flows: d.flows.length, nodes: d.nodes.length };
    }),
  );
}

export function Logo() {
  return (
    <span className="flex items-center gap-2">
      <span className="grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 shadow-md shadow-indigo-500/30">
        <LogoMark size={26} />
      </span>
      <span className="text-[16px] font-bold tracking-tight text-slate-900">draw<span className="text-indigo-500">-as-</span>code</span>
    </span>
  );
}

/** Links to the same page in every language (plain links, so it works without JavaScript). */
export function LangLinks({ locale, path = '' }: { locale: Locale; path?: string }) {
  return (
    <span className="lp-lang" aria-label={LANDING[locale].footer.language}>
      {LOCALES.map((l) => (
        <Link key={l.id} href={`${path ? `${localePrefix(l.id)}${path}` : homePath(l.id)}?lang=${l.id}`} hrefLang={l.id} lang={l.id} aria-current={l.id === locale ? 'page' : undefined} className={l.id === locale ? 'on' : ''} data-track="language_changed" data-track-id={`lang_${l.id}`} data-testid={`lp-lang-${l.id}`}>
          {l.flag}
        </Link>
      ))}
    </span>
  );
}

/** The creator's portfolio. Also named in the About page and the structured data. */
export const CREATOR_URL = 'https://waltermarroquin.com/';

export function LegalFooterLinks({ locale }: { locale: Locale }) {
  const c = LANDING[locale].footer;
  const p = localePrefix(locale);
  return (
    <>
      <Link href={`${p}/about`} className="hover:text-slate-800" data-track="footer_link_clicked" data-track-id="footer_about" data-testid="lp-about">{c.about}</Link>
      <Link href={`${p}/terms`} className="hover:text-slate-800" data-track="footer_link_clicked" data-track-id="footer_terms" data-testid="lp-terms">{c.terms}</Link>
      <Link href={`${p}/privacy`} className="hover:text-slate-800" data-track="footer_link_clicked" data-track-id="footer_privacy" data-testid="lp-privacy">{c.privacy}</Link>
      <a href={CREATOR_URL} target="_blank" rel="noopener" className="hover:text-slate-800" data-track="footer_link_clicked" data-track-id="footer_creator" data-testid="lp-creator">{locale === 'es' ? 'Creado por Walter Marroquin' : 'Made by Walter Marroquin'}</a>
    </>
  );
}

export async function LandingPage({ locale }: { locale: Locale }) {
  const c = LANDING[locale];
  // Wide screens get the left-to-right layout, phones a top-to-bottom one that stays readable.
  const [hero, heroTall, thumbs] = await Promise.all([heroData(locale, 'LR'), heroData(locale, 'TB'), thumbnails(locale)]);
  const home = homePath(locale);
  return (
    <div className="lp min-h-screen bg-white text-slate-900" lang={locale}>
      <ShareRedirect lang={locale} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(landingJsonLd(locale)) }} />

      {/* Nav */}
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/80 backdrop-blur-md" data-track-section="header">
        <nav className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:gap-6 sm:px-6" aria-label={c.nav.main}>
          <Link href={home} aria-label={c.nav.home} className="sm:shrink-0 sm:whitespace-nowrap" data-track="navigation_item_clicked" data-track-id="nav_logo"><Logo /></Link>
          {/* Links appear as the width allows (the header never wraps or scrolls sideways);
              signed in, the account menus take the place of the Diagram as code link. */}
          <div className="hidden items-center gap-5 whitespace-nowrap text-[14px] text-slate-600 lg:flex">
            <a href="#features" className="hidden hover:text-slate-900 xl:inline" data-track="navigation_item_clicked" data-track-id="nav_features">{c.nav.features}</a>
            <a href="#templates" className="hover:text-slate-900" data-track="navigation_item_clicked" data-track-id="nav_templates">{c.nav.templates}</a>
            <Link href={`${localePrefix(locale)}/diagram-as-code`} className="lp-nav-optional hidden hover:text-slate-900 xl:inline" data-track="navigation_item_clicked" data-track-id="nav_diagram_as_code" data-testid="lp-nav-dac">{DAC[locale].footerLink}</Link>
            <Link href={`${localePrefix(locale)}/learn`} className="hover:text-slate-900" data-track="navigation_item_clicked" data-track-id="nav_learn" data-testid="lp-nav-learn">{locale === 'es' ? 'Aprender' : 'Learn'}</Link>
          </div>
          <span className="ml-auto"><LangLinks locale={locale} /></span>
          <SupportButton locale={locale} variant="nav" />
          <AccountNav locale={locale} />
          <Link href={studioHref(locale)} className="lp-btn lp-btn-primary" data-track="primary_cta_clicked" data-track-id="nav_open_studio" data-testid="lp-nav-cta"><span className="hidden sm:inline">{c.nav.open}</span><span className="sm:hidden">{c.footer.studio}</span> <ArrowRight size={16} /></Link>
        </nav>
      </header>

      <main>
        {/* Hero */}
        <section className="lp-hero relative overflow-hidden">
          <div className="mx-auto max-w-6xl px-4 pb-16 pt-14 sm:px-6 sm:pt-20">
            <div className="mx-auto max-w-3xl text-center">
              <span className="lp-eyebrow"><Sparkles size={14} /> {c.hero.eyebrow}</span>
              <h1 className="mt-5 text-[38px] font-extrabold leading-[1.08] tracking-tight sm:text-[58px]">
                {c.hero.h1a}<br />
                <span className="lp-gradient-text">{c.hero.h1b}</span>
              </h1>
              <p className="mx-auto mt-5 max-w-2xl text-[17px] leading-relaxed text-slate-600 sm:text-[19px]">{c.hero.lead}</p>
              <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Link href={studioHref(locale)} className="lp-btn lp-btn-primary lp-btn-lg" data-track="primary_cta_clicked" data-track-id="hero_start_drawing" data-track-section="hero" data-testid="lp-hero-cta">{c.hero.cta} <ArrowRight size={18} /></Link>
                <a href="#templates" className="lp-btn lp-btn-ghost lp-btn-lg" data-track="secondary_cta_clicked" data-track-id="hero_browse_templates" data-track-section="hero">{fill(c.hero.browse)}</a>
              </div>
              <p className="mt-4 text-[13px] text-slate-500">{c.hero.trust}</p>
            </div>

            <div className="lp-window mx-auto mt-12 max-w-5xl">
              <div className="lp-window-bar">
                <span className="lp-dot bg-rose-400" /><span className="lp-dot bg-amber-400" /><span className="lp-dot bg-emerald-400" />
                <span className="ml-3 truncate text-[12.5px] text-slate-500">{c.hero.window}</span>
                <span className="lp-live-badge ml-auto"><span className="lp-live-pulse" /> {c.hero.live}</span>
              </div>
              <div className="hidden p-6 sm:block">
                <LiveDiagram diagram={hero.d} base={hero.base} frame={hero.frame} locale={locale} />
              </div>
              <div className="p-3 sm:hidden">
                <LiveDiagram diagram={heroTall.d} base={heroTall.base} frame={heroTall.frame} locale={locale} />
              </div>
            </div>
          </div>
        </section>

        {/* Audience */}
        <section className="border-y border-slate-100 bg-slate-50/60">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-8 gap-y-3 px-4 py-6 text-[14px] text-slate-500 sm:px-6">
            <span className="font-semibold text-slate-700">{c.audience.label}</span>
            {c.audience.items.map((x) => <span key={x}>{x}</span>)}
          </div>
        </section>

        {/* Features */}
        <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="lp-h2">{c.features.h2}</h2>
            <p className="lp-lead">{c.features.lead}</p>
          </div>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {c.features.items.map(({ title, text }, i) => {
              const Icon = FEATURE_ICONS[i] ?? Sparkles;
              return (
                <article key={title} className="lp-card">
                  <span className="lp-icon"><Icon size={20} /></span>
                  <h3 className="mt-4 text-[16.5px] font-semibold">{title}</h3>
                  <p className="mt-1.5 text-[14.5px] leading-relaxed text-slate-600">{fill(text)}</p>
                </article>
              );
            })}
          </div>
        </section>

        {/* Code + explain */}
        <section className="lp-dark">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-20 sm:px-6 lg:grid-cols-2">
            <div>
              <h2 className="lp-h2 text-white">{c.code.h2}</h2>
              <p className="mt-4 text-[16.5px] leading-relaxed text-slate-300">{c.code.lead}</p>
              <ul className="mt-6 space-y-3 text-[15px] text-slate-300">
                {c.code.bullets.map((b) => <li key={b} className="flex gap-3"><span className="lp-check">✓</span> {b}</li>)}
              </ul>
            </div>
            <pre className="lp-pre" aria-label={c.code.aria}>
<span className="k">service</span> orders <span className="s">&quot;Orders&quot;</span> <span className="a">comment</span>=<span className="s">&quot;{locale === 'es' ? 'Dueño de cada pedido' : 'Owns every order'}&quot;</span>{'\n'}
<span className="k">database</span> pg <span className="s">&quot;Postgres&quot;</span>{'\n'}
<span className="k">queue</span> q <span className="s">&quot;{locale === 'es' ? 'Cola de correos' : 'Email queue'}&quot;</span>{'\n\n'}
orders <span className="o">-&gt;</span> pg : <span className="c">SQL</span>{'\n'}
orders <span className="o">~&gt;</span> q : <span className="c">enqueue</span>{'\n\n'}
<span className="k">flow</span> <span className="s">&quot;Checkout&quot;</span> <span className="a">color</span>=<span className="n">#6366f1</span> {'{'}{'\n'}
{'  '}orders <span className="o">-&gt;</span> pg <span className="s">&quot;INSERT order&quot;</span>{'\n'}
{'    '}<span className="a">note</span>=<span className="s">&quot;{locale === 'es' ? 'El pedido queda guardado' : 'The order is saved for good'}&quot;</span>{'\n'}
{'  '}orders <span className="o">-&gt;</span> q <span className="s">&quot;SendReceipt&quot;</span> <span className="n">600ms</span>{'\n'}
{'}'}
            </pre>
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="lp-h2">{c.how.h2}</h2>
            <p className="lp-lead">{c.how.lead}</p>
          </div>
          <ol className="mt-12 grid gap-4 md:grid-cols-3">
            {c.how.steps.map(({ title, text }, i) => {
              const Icon = STEP_ICONS[i] ?? Play;
              return (
                <li key={title} className="lp-card relative">
                  <span className="lp-step-num" aria-hidden="true">{i + 1}</span>
                  <span className="lp-icon"><Icon size={20} /></span>
                  <h3 className="mt-4 text-[16.5px] font-semibold">{title}</h3>
                  <p className="mt-1.5 text-[14.5px] leading-relaxed text-slate-600">{fill(text)}</p>
                </li>
              );
            })}
          </ol>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[13.5px] text-slate-500">
            {c.how.extras.map((x, i) => {
              const Icon = EXTRA_ICONS[i] ?? Play;
              return <span key={x} className="flex items-center gap-1.5"><Icon size={15} /> {x}</span>;
            })}
          </div>
        </section>

        {/* Templates */}
        <section id="templates" className="scroll-mt-20 border-t border-slate-100 bg-slate-50/70">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
            <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-end">
              <div className="max-w-2xl">
                <h2 className="lp-h2">{fill(c.templates.h2)}</h2>
                <p className="lp-lead !mx-0 text-left">{c.templates.lead}</p>
              </div>
              <Link href={locale === 'en' ? '/templates' : studioHref(locale)} className="lp-btn lp-btn-ghost shrink-0" data-track="template_gallery_opened" data-track-id="templates_see_all" data-track-section="templates" data-testid="lp-all-templates">{c.templates.all} <ArrowRight size={16} /></Link>
            </div>
            <div className="mt-6 flex flex-wrap gap-2">
              {TEMPLATE_CATEGORIES.map((cat) => (
                <span key={cat} className="lp-chip">{templateCategoryTitle(cat, locale)} <span className="text-slate-400">{TEMPLATES.filter((t) => t.category === cat).length}</span></span>
              ))}
            </div>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {thumbs.map(({ t, svg, flows, nodes }) => {
                const txt = templateText(t, locale);
                return (
                  <Link key={t.id} href={studioHref(locale, `template=${t.id}`)} className="lp-tpl group" data-track="template_card_clicked" data-track-id={t.id} data-track-section="templates" data-track-text={t.id} data-testid={`lp-template-${t.id}`}>
                    <div className="lp-tpl-thumb [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
                    <div className="p-4">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-indigo-500">{templateCategoryTitle(t.category, locale)}</div>
                      <h3 className="mt-1 font-semibold group-hover:text-indigo-600">{txt.name}</h3>
                      <p className="mt-1 line-clamp-2 text-[13px] leading-snug text-slate-600">{txt.description}</p>
                      <div className="mt-3 flex items-center gap-1.5 text-[12.5px] font-medium text-indigo-600">
                        <Play size={13} fill="currentColor" /> {flows === 1 ? c.templates.flow : c.templates.flows.replace('{n}', String(flows))} · {c.templates.nodes.replace('{n}', String(nodes))}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="mx-auto max-w-3xl scroll-mt-20 px-4 py-20 sm:px-6">
          <h2 className="lp-h2 text-center">{c.faq.h2}</h2>
          <div className="mt-10 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
            {c.faq.items.map(({ q, a }, i) => (
              <details key={q} className="lp-faq group">
                <summary data-track="faq_opened" data-track-id={`faq_${i + 1}`} data-track-section="faq">{q}<span className="lp-faq-icon" aria-hidden>+</span></summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Support */}
        <section className="px-4 pb-10 sm:px-6">
          <SupportButton locale={locale} variant="band" />
        </section>

        {/* CTA */}
        <section className="px-4 pb-20 sm:px-6">
          <div className="lp-cta mx-auto max-w-5xl">
            <h2 className="text-[28px] font-bold leading-tight text-white sm:text-[36px]">{c.cta.h2}</h2>
            <p className="mt-3 text-[16.5px] text-indigo-100">{c.cta.lead}</p>
            <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
              <Link href={studioHref(locale)} className="lp-btn lp-btn-white lp-btn-lg" data-track="primary_cta_clicked" data-track-id="final_open_studio" data-track-section="final_cta" data-testid="lp-final-cta">{c.cta.open} <ArrowRight size={18} /></Link>
              <Link href={studioHref(locale, 'new=1')} className="lp-btn lp-btn-outline-white lp-btn-lg" data-track="secondary_cta_clicked" data-track-id="final_blank_canvas" data-track-section="final_cta">{c.cta.blank}</Link>
            </div>
          </div>
        </section>
        {/* Diagram types: one page per kind of diagram */}
        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6" aria-labelledby="diagram-types" data-testid="lp-diagram-types">
          <h2 id="diagram-types" className="text-center text-[26px] font-bold tracking-tight sm:text-[32px]">{DT_UI[locale].hubH1}</h2>
          <p className="mx-auto mt-3 max-w-2xl text-center text-[16px] text-slate-600">{DT_UI[locale].hubLead}</p>
          <ul className="mt-8 flex flex-wrap justify-center gap-2">
            {DIAGRAM_TYPES.map((t) => (
              <li key={t.slug}><Link href={localePath(locale, diagramTypePath(t.slug))} data-track="diagram_type_clicked" data-track-id={t.slug} data-track-section="diagram_types" className="inline-block rounded-full border border-slate-200 bg-white px-4 py-2 text-[14px] font-medium text-slate-700 hover:border-indigo-300 hover:text-indigo-700">{t[locale].name}</Link></li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="border-t border-slate-200" data-track-section="footer">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-[13.5px] text-slate-500 sm:flex-row sm:px-6">
          <Logo />
          <div className="flex flex-wrap justify-center gap-5">
            <a href="#features" className="hover:text-slate-800" data-track="footer_link_clicked" data-track-id="footer_features">{c.nav.features}</a>
            {locale === 'en' ? <Link href="/templates" className="hover:text-slate-800" data-track="footer_link_clicked" data-track-id="footer_templates">{c.nav.templates}</Link> : <a href="#templates" className="hover:text-slate-800" data-track="footer_link_clicked" data-track-id="footer_templates">{c.nav.templates}</a>}
            <a href="#faq" className="hover:text-slate-800" data-track="footer_link_clicked" data-track-id="footer_faq">{c.nav.faq}</a>
            <Link href={localePath(locale, DIAGRAMS_PATH)} className="hover:text-slate-800" data-track="footer_link_clicked" data-track-id="footer_diagram_types" data-testid="lp-footer-types">{DT_UI[locale].hub}</Link>
            <Link href={`${localePrefix(locale)}/diagram-as-code`} className="hover:text-slate-800" data-track="footer_link_clicked" data-track-id="footer_diagram_as_code" data-testid="lp-footer-dac">{DAC[locale].footerLink}</Link>
            <Link href={`${localePrefix(locale)}/learn`} className="hover:text-slate-800" data-track="footer_link_clicked" data-track-id="footer_learn">{locale === 'es' ? 'Aprende arquitectura' : 'Learn architecture'}</Link>
            <Link href={studioHref(locale)} className="hover:text-slate-800" data-track="primary_cta_clicked" data-track-id="footer_open_studio">{c.footer.studio}</Link>
            <LegalFooterLinks locale={locale} />
            <SupportFooterLink locale={locale} />
            <FeedbackFooterLink locale={locale} />
          </div>
          <span className="flex items-center gap-3">{c.footer.local} <LangLinks locale={locale} /></span>
        </div>
      </footer>
    </div>
  );
}
