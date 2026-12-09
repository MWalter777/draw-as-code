import { DIAGRAM_TYPES, diagramTypePath } from '../../i18n/diagramTypes';
import type { Metadata } from 'next';
import Link from 'next/link';
import { learnPath, publishedArticles } from '../../learn';
import { ArrowRight, ChevronRight, Play } from 'lucide-react';
import { loadTemplate } from '../../library/load';
import { TEMPLATES, TEMPLATE_CATEGORIES, type Template } from '../../library/templates';
import { shapeTitle } from '../../i18n';
import { absoluteUrl, jsonLd, ogBase } from '../../seo/site';
import { categoryAnchor, relatedTemplates, templatePath, templateSeoTitle } from '../../seo/templates';
import { renderToSvg } from '../../render/svg';
import { LegalFooterLinks, Logo, studioHref } from './LandingPage';
import { SupportFooterLink } from '../SupportDialog';
import { FeedbackFooterLink } from '../FeedbackDialog';
import { AccountNav } from '../site/AccountNav';

/**
 * Public, server-rendered template pages (English):
 *   /templates       every template, grouped by category
 *   /templates/<id>  one template: the diagram, what each part does, every animated flow step
 *                    by step, and its source code, with a link that opens it in the studio.
 * The text comes from the templates themselves (node comments, step labels and captions), so
 * each page describes a real, distinct diagram.
 */

const INDEX_TITLE = 'Architecture diagram templates';
const INDEX_DESC = `${TEMPLATES.length} free, animated diagram templates: microservices, system design, messaging, security, cryptography, design patterns and DevOps. Open one and press Play to watch the data flow.`;

/** Diagram as a standalone SVG (served at /templates/<id>/diagram.svg). */
export async function templateSvg(id: string) {
  const d = await loadTemplate(id);
  return renderToSvg(d, { padding: 24, idPrefix: `t-${id}`, background: false });
}

const diagramSrc = (id: string) => `${templatePath(id)}/diagram.svg`;

function breadcrumbLd(items: { name: string; path: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: x.name, item: absoluteUrl(x.path) })),
  };
}

function Breadcrumbs({ items }: { items: { name: string; path?: string }[] }) {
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

function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/80 backdrop-blur-md" data-track-section="header">
      <nav className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:gap-6 sm:px-6" aria-label="Main">
        <Link href="/home" aria-label="draw-as-code home"><Logo /></Link>
        <Link href="/templates" className="hidden text-[14px] text-slate-600 hover:text-slate-900 sm:inline">Templates</Link>
        <Link href="/diagram-as-code" className="hidden text-[14px] text-slate-600 hover:text-slate-900 md:inline">Diagram as code</Link>
        <Link href="/learn" className="hidden text-[14px] text-slate-600 hover:text-slate-900 md:inline">Learn</Link>
        <span className="ml-auto"><AccountNav locale="en" /></span>
        <Link href={studioHref('en')} className="lp-btn lp-btn-primary" data-track="primary_cta_clicked" data-track-id="nav_open_studio"><span className="hidden sm:inline">Open the studio</span><span className="sm:hidden">Studio</span> <ArrowRight size={16} /></Link>
      </nav>
    </header>
  );
}

function SiteFooter() {
  return (
    <footer className="border-t border-slate-200" data-track-section="footer">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-[13.5px] text-slate-500 sm:flex-row sm:px-6">
        <Logo />
        <div className="flex flex-wrap justify-center gap-5">
          <Link href="/home" className="hover:text-slate-800">Home</Link>
          <Link href="/templates" className="hover:text-slate-800">Templates</Link>
          <Link href="/diagram-as-code" className="hover:text-slate-800">Diagram as code</Link>
          <Link href="/learn" className="hover:text-slate-800">Learn</Link>
          <Link href={studioHref('en')} className="hover:text-slate-800">Studio</Link>
          <LegalFooterLinks locale="en" />
          <SupportFooterLink locale="en" />
          <FeedbackFooterLink locale="en" />
        </div>
        <span>Draw without an account, or sign in to save and share.</span>
      </div>
    </footer>
  );
}

function TemplateCard({ t, eager = false }: { t: Template; eager?: boolean }) {
  return (
    <Link href={templatePath(t.id)} className="lp-tpl group" data-testid={`tpl-card-${t.id}`}>
      <div className="lp-tpl-thumb">
        <img src={diagramSrc(t.id)} alt="" loading={eager ? 'eager' : 'lazy'} decoding="async" className="h-full w-full object-contain" />
      </div>
      <div className="p-4">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-indigo-500">{t.category}</div>
        <h3 className="mt-1 font-semibold group-hover:text-indigo-600">{t.name}</h3>
        <p className="mt-1 line-clamp-2 text-[13px] leading-snug text-slate-600">{t.description}</p>
      </div>
    </Link>
  );
}

// ---------------------------------------------------------------- /templates

export const templatesIndexMetadata: Metadata = {
  title: INDEX_TITLE,
  description: INDEX_DESC,
  alternates: { canonical: absoluteUrl('/templates') },
  openGraph: { ...ogBase('en', '/templates'), title: INDEX_TITLE, description: INDEX_DESC },
};

export function TemplatesIndex() {
  return (
    <div className="lp min-h-screen bg-white text-slate-900">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbLd([{ name: 'Home', path: '/' }, { name: 'Templates', path: '/templates' }])) }} />
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        <Breadcrumbs items={[{ name: 'Home', path: '/' }, { name: 'Templates' }]} />
        <h1 className="mt-4 text-[32px] font-extrabold tracking-tight sm:text-[44px]">{INDEX_TITLE}</h1>
        <p className="mt-3 max-w-3xl text-[16.5px] leading-relaxed text-slate-600">
          {TEMPLATES.length} ready-made diagrams, each with animated data flows, a caption for every step and a comment on every
          part. Read them here, or open one in the studio, press Play and make it your own. All free, in your browser.
        </p>
        <p className="mt-4 text-[14.5px] text-slate-600">
          By diagram type:{' '}
          {DIAGRAM_TYPES.map((x, i) => <span key={x.slug}>{i > 0 && ' · '}<Link href={diagramTypePath(x.slug)} className="font-medium text-indigo-600 hover:text-indigo-800">{x.en.name}</Link></span>)}
        </p>
        <nav aria-label="Categories" className="mt-6 flex flex-wrap gap-2">
          {TEMPLATE_CATEGORIES.map((c) => (
            <a key={c} href={`#${categoryAnchor(c)}`} className="lp-chip hover:border-indigo-300">{c} <span className="text-slate-400">{TEMPLATES.filter((t) => t.category === c).length}</span></a>
          ))}
        </nav>
        {TEMPLATE_CATEGORIES.map((c, ci) => (
          <section key={c} id={categoryAnchor(c)} className="mt-12 scroll-mt-20">
            <h2 className="text-[22px] font-bold tracking-tight">{c}</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {TEMPLATES.filter((t) => t.category === c).map((t, i) => <TemplateCard key={t.id} t={t} eager={ci === 0 && i < 4} />)}
            </div>
          </section>
        ))}
      </main>
      <SiteFooter />
    </div>
  );
}

// ---------------------------------------------------------------- /templates/<id>

export function templateMetadata(t: Template): Metadata {
  const title = templateSeoTitle(t);
  const description = `${t.description} An animated, step-by-step ${t.category === 'Design patterns' ? 'pattern' : 'diagram'} you can open, play and edit for free.`;
  const path = templatePath(t.id);
  return {
    title,
    description,
    alternates: { canonical: absoluteUrl(path) },
    openGraph: { ...ogBase('en', path), type: 'article', title, description },
  };
}

export async function TemplateDetail({ t }: { t: Template }) {
  const d = await loadTemplate(t.id);
  const { width, height } = renderToSvg(d, { padding: 24, idPrefix: `t-${t.id}`, background: false });
  const title = templateSeoTitle(t);
  const label = new Map(d.nodes.map((n) => [n.id, n.label]));
  for (const g of d.groups) label.set(g.id, g.label);
  const name = (id: string) => label.get(id) ?? id;
  const related = relatedTemplates(t);
  const types = DIAGRAM_TYPES.filter((x) => x.templates.includes(t.id));
  const guides = publishedArticles('en').filter((g) => g.status === 'published' && g.templates.includes(t.id));
  const crumbs = [{ name: 'Home', path: '/' }, { name: 'Templates', path: '/templates' }, { name: t.name, path: templatePath(t.id) }];
  const steps = d.flows.reduce((a, f) => a + f.steps.length, 0);
  const alt = `${title}: ${d.nodes.map((n) => n.label).join(', ')}`;

  return (
    <div className="lp min-h-screen bg-white text-slate-900">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbLd(crumbs)) }} />
      <SiteHeader />
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
        <Breadcrumbs items={[crumbs[0], crumbs[1], { name: t.name }]} />
        <article>
          <header className="mt-4">
            <div className="text-[12px] font-semibold uppercase tracking-wider text-indigo-500">
              <Link href={`/templates#${categoryAnchor(t.category)}`} className="hover:text-indigo-700">{t.category}</Link>
            </div>
            <h1 className="mt-2 text-[30px] font-extrabold leading-tight tracking-tight sm:text-[40px]">{title}</h1>
            <p className="mt-3 max-w-3xl text-[16.5px] leading-relaxed text-slate-600">{t.description}</p>
            <p className="mt-2 text-[13.5px] text-slate-500">
              {d.nodes.length} parts · {d.flows.length === 1 ? '1 animated flow' : `${d.flows.length} animated flows`} · {steps} steps
            </p>
            {types.length > 0 && (
              <p className="mt-2 text-[14px] text-slate-600" data-testid="tpl-types">
                Diagram type:{' '}
                {types.map((x, i) => <span key={x.slug}>{i > 0 && ', '}<Link href={diagramTypePath(x.slug)} className="font-medium text-indigo-600 hover:text-indigo-800">{x.en.name}</Link></span>)}
              </p>
            )}
            {guides.length > 0 && (
              <p className="mt-2 text-[14px] text-slate-600" data-testid="tpl-guides">
                Learn the concepts:{' '}
                {guides.map((g, i) => <span key={g.slug}>{i > 0 && ', '}<Link href={learnPath('en', g.slug)} className="font-medium text-indigo-600 hover:text-indigo-800" data-track="related_article_clicked" data-track-id={`tpl_guide_${g.slug}`} data-track-cta-location="template_page">{g.seoTitle.replace(/, with diagrams$/, '')}</Link></span>)}
              </p>
            )}
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Link href={studioHref('en', `template=${t.id}`)} className="lp-btn lp-btn-primary lp-btn-lg" data-track="primary_cta_clicked" data-track-id={`template_open_${t.id}`} data-track-section="template_page" data-testid="tpl-open"><Play size={17} fill="currentColor" /> Open and play in the studio</Link>
              <a href="#code" className="lp-btn lp-btn-ghost lp-btn-lg" data-track="secondary_cta_clicked" data-track-id="template_see_code" data-track-section="template_page">See the code</a>
            </div>
          </header>

          <figure className="lp-window mt-10">
            <div className="lp-tpl-thumb !h-auto !border-0 p-3 sm:p-6">
              <img src={diagramSrc(t.id)} alt={alt} width={width} height={height} fetchPriority="high" className="mx-auto h-auto w-full max-w-full" />
            </div>
            <figcaption className="border-t border-slate-100 px-4 py-3 text-[13px] text-slate-500">
              Static preview. In the studio, press Play to watch each request travel along the arrows.
            </figcaption>
          </figure>

          <section className="mt-12">
            <h2 className="text-[22px] font-bold tracking-tight">What each part does</h2>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {d.nodes.map((n) => (
                <li key={n.id} className="rounded-xl border border-slate-200 p-4">
                  <div className="font-semibold">{n.label} <span className="text-[12.5px] font-normal text-slate-500">· {shapeTitle(n.kind, 'en')}</span></div>
                  {n.comment && <p className="mt-1 text-[14px] leading-relaxed text-slate-600">{n.comment}</p>}
                </li>
              ))}
            </ul>
          </section>

          {d.flows.map((f) => (
            <section key={f.id} className="mt-12">
              <h2 className="text-[22px] font-bold tracking-tight">
                <span className="mr-2 inline-block h-3 w-3 rounded-full align-middle" style={{ background: f.color }} aria-hidden />
                Step by step: {f.name}
              </h2>
              <ol className="mt-4 space-y-2">
                {f.steps.map((s, i) => (
                  <li key={i} className="flex gap-3 rounded-xl border border-slate-200 p-3.5 text-[14.5px]">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-indigo-50 text-[12px] font-semibold text-indigo-600">{i + 1}</span>
                    <div>
                      <div>
                        <strong className="font-semibold">{name(s.from)}</strong> <span aria-label="to">→</span> <strong className="font-semibold">{name(s.to)}</strong>
                        {s.label && <span className="text-slate-600">: {s.label}</span>}
                        {s.parallel && <span className="ml-2 text-[12px] text-slate-400">(at the same time)</span>}
                      </div>
                      {s.note && <p className="mt-0.5 text-slate-600">{s.note}</p>}
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          ))}

          <section id="code" className="mt-12 scroll-mt-20">
            <h2 className="text-[22px] font-bold tracking-tight">The diagram as code</h2>
            <p className="mt-2 max-w-3xl text-[15px] leading-relaxed text-slate-600">
              This is the whole diagram, flows included, in the draw-as-code language. Paste it into the studio&apos;s code panel,
              or open the template and edit either the code or the canvas: the other one follows.{' '}
              <Link href="/diagram-as-code#syntax" className="font-medium text-indigo-600 hover:text-indigo-800">Learn the syntax</Link>.
            </p>
            <pre className="lp-pre mt-4 text-[13px]"><code>{t.dsl}</code></pre>
          </section>
        </article>

        <section className="mt-14">
          <h2 className="text-[22px] font-bold tracking-tight">Related templates</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((r) => <TemplateCard key={r.id} t={r} />)}
          </div>
          <p className="mt-6 text-[14px]"><Link href="/templates" className="font-medium text-indigo-600 hover:text-indigo-800">All {TEMPLATES.length} templates →</Link></p>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

