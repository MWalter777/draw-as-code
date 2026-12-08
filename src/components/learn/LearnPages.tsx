import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, ChevronRight, Clock, ExternalLink, Lightbulb, Pencil, Play, TriangleAlert, Info } from 'lucide-react';
import { diagramFromDsl } from '../../library/load';
import { TEMPLATES } from '../../library/templates';
import { contentBounds, renderToSvg, BUBBLE_ROOM } from '../../render/svg';
import { encodeShare } from '../../io/share';
import { shapeTitle } from '../../i18n';
import { DIAGRAM_TYPES, diagramTypePath } from '../../i18n/diagramTypes';
import { absoluteUrl, jsonLd, ogBase, SITE_NAME } from '../../seo/site';
import { templatePath } from '../../seo/templates';
import {
  CATEGORIES, LEARN_PATH, articleBySlug, articlesInCategory, categoryBySlug, diagramsOf, isTopicIndexable,
  learnPath, neighbours, publishedArticles, readingMinutes, searchIndex, type Article, type Block, type Category,
} from '../../learn';
import { LegalFooterLinks, Logo, studioHref } from '../landing/LandingPage';
import { SupportFooterLink } from '../SupportDialog';
import { FeedbackFooterLink } from '../FeedbackDialog';
import { Rich } from './Rich';
import { ArticleDiagram } from './ArticleDiagram';
import { HubSearch, HubViewed, ReadingProgress, TocSpy } from './LearnClient';

/**
 * The learning hub: /learn (hub), /learn/<topic> (topic clusters) and /learn/<article>.
 * Everything is rendered on the server from src/learn, including every diagram's static picture,
 * so crawlers and readers without JavaScript get the full article. English only for now.
 */

const HUB_TITLE = 'Learn software architecture with animated diagrams';
const HUB_DESC = 'Free guides to software architecture and distributed systems: Kafka, microservices, event-driven design and more, explained with animated diagrams you can edit.';
const DIFFICULTY: Record<Article['difficulty'], string> = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' };

const fmtDate = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const categoryName = (slug: string) => categoryBySlug(slug)?.name ?? slug;

// ---------------------------------------------------------------- metadata

export function learnHubMetadata(): Metadata {
  return {
    title: HUB_TITLE,
    description: HUB_DESC,
    alternates: { canonical: absoluteUrl(LEARN_PATH) },
    openGraph: { ...ogBase('en', LEARN_PATH), title: HUB_TITLE, description: HUB_DESC },
  };
}

export function learnPageMetadata(slug: string): Metadata {
  const a = articleBySlug(slug);
  const path = learnPath(slug);
  if (a) {
    return {
      title: a.seoTitle,
      description: a.description,
      alternates: { canonical: absoluteUrl(path) },
      openGraph: {
        ...ogBase('en', path), type: 'article', title: a.seoTitle, description: a.description,
        publishedTime: a.published, modifiedTime: a.updated, section: categoryName(a.category), tags: a.tags,
      },
      ...(a.status === 'draft' ? { robots: { index: false, follow: false } } : {}),
    };
  }
  const c = categoryBySlug(slug)!;
  return {
    title: c.seoTitle,
    description: c.description,
    alternates: { canonical: absoluteUrl(path) },
    openGraph: { ...ogBase('en', path), title: c.seoTitle, description: c.description },
    ...(isTopicIndexable(slug) ? {} : { robots: { index: false, follow: true } }),
  };
}

export { learnSlugs, learnSitemapPaths } from '../../learn';

// ---------------------------------------------------------------- structured data

const breadcrumbLd = (items: { name: string; path: string }[]) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: x.name, item: absoluteUrl(x.path) })),
});

const publisher = { '@type': 'Organization', name: SITE_NAME, url: absoluteUrl('/'), logo: { '@type': 'ImageObject', url: absoluteUrl('/icon.svg') } };

function articleLd(a: Article) {
  return {
    '@context': 'https://schema.org',
    '@type': 'TechArticle',
    headline: a.title.length > 110 ? a.seoTitle : a.title,
    description: a.description,
    url: absoluteUrl(learnPath(a.slug)),
    mainEntityOfPage: absoluteUrl(learnPath(a.slug)),
    datePublished: a.published,
    dateModified: a.updated,
    inLanguage: 'en',
    articleSection: categoryName(a.category),
    keywords: a.tags.join(', '),
    proficiencyLevel: DIFFICULTY[a.difficulty],
    // The site has no named staff writers; the articles are published by the project itself.
    author: { '@type': 'Organization', name: SITE_NAME, url: absoluteUrl('/about') },
    publisher,
    citation: a.references.map((r) => r.url),
  };
}

// ---------------------------------------------------------------- shell

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="lp min-h-screen bg-white text-slate-900" lang="en">
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/85 backdrop-blur-md" data-track-section="header">
        <nav className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:gap-6 sm:px-6" aria-label="Main">
          <Link href="/" aria-label="draw-as-code home"><Logo /></Link>
          <Link href={LEARN_PATH} className="text-[14px] font-medium text-slate-700 hover:text-slate-900">Learn</Link>
          <Link href="/templates" className="hidden text-[14px] text-slate-600 hover:text-slate-900 sm:inline">Templates</Link>
          <Link href="/diagrams" className="hidden text-[14px] text-slate-600 hover:text-slate-900 md:inline">Diagram types</Link>
          <Link href={studioHref('en')} className="lp-btn lp-btn-primary ml-auto" data-track="primary_cta_clicked" data-track-id="nav_open_studio"><span className="hidden sm:inline">Open the studio</span><span className="sm:hidden">Studio</span> <ArrowRight size={16} /></Link>
        </nav>
      </header>
      {children}
      <footer className="border-t border-slate-200" data-track-section="footer">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          <nav aria-label="Learning topics" className="mb-6 flex flex-wrap justify-center gap-x-5 gap-y-2 text-[13.5px] text-slate-600">
            <Link href={LEARN_PATH} className="font-medium hover:text-slate-900">All guides</Link>
            {CATEGORIES.filter((c) => isTopicIndexable(c.slug)).map((c) => <Link key={c.slug} href={learnPath(c.slug)} className="hover:text-slate-900">{c.name}</Link>)}
          </nav>
          <div className="flex flex-col items-center justify-between gap-4 text-[13.5px] text-slate-500 sm:flex-row">
            <Logo />
            <div className="flex flex-wrap justify-center gap-5">
              <Link href="/" className="hover:text-slate-800">Home</Link>
              <Link href="/templates" className="hover:text-slate-800">Templates</Link>
              <Link href="/diagram-as-code" className="hover:text-slate-800">Diagram as code</Link>
              <Link href={studioHref('en')} className="hover:text-slate-800">Studio</Link>
              <LegalFooterLinks locale="en" />
              <SupportFooterLink locale="en" />
              <FeedbackFooterLink locale="en" />
            </div>
            <span>Free, in your browser.</span>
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

function ArticleCard({ a, location, eager }: { a: Article; location: string; eager?: boolean }) {
  const diagrams = diagramsOf(a).length;
  return (
    <Link href={learnPath(a.slug)} className="group flex h-full flex-col rounded-2xl border border-slate-200 p-5 transition hover:border-indigo-300 hover:shadow-sm" data-track="related_article_clicked" data-track-id={`${location}_${a.slug}`} data-track-cta-location={location} data-testid={`learn-card-${a.slug}`}>
      <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-500">{categoryName(a.category)}</span>
      <span className={`mt-1.5 font-bold leading-snug text-slate-900 group-hover:text-indigo-700 ${eager ? 'text-[19px]' : 'text-[17px]'}`}>{a.title}</span>
      <span className="mt-2 flex-1 text-[14px] leading-relaxed text-slate-600">{a.summary}</span>
      <span className="mt-4 flex flex-wrap gap-x-3 gap-y-1 text-[12.5px] text-slate-500">
        <span>{DIFFICULTY[a.difficulty]}</span><span aria-hidden>·</span><span>{readingMinutes(a)} min read</span><span aria-hidden>·</span><span>{diagrams} animated diagrams</span>
      </span>
    </Link>
  );
}

// ---------------------------------------------------------------- /learn

export function LearnHub() {
  const articles = publishedArticles();
  const crumbs = [{ name: 'Home', path: '/' }, { name: 'Learn', path: LEARN_PATH }];
  const itemList = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: HUB_TITLE,
    itemListElement: articles.map((a, i) => ({ '@type': 'ListItem', position: i + 1, url: absoluteUrl(learnPath(a.slug)), name: a.title })),
  };
  return (
    <Shell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbLd(crumbs)) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(itemList) }} />
      <HubViewed count={articles.length} />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14" data-track-section="learn_hub">
        <Crumbs items={[crumbs[0], { name: 'Learn' }]} />
        <header className="mt-5 max-w-3xl">
          <h1 className="text-[32px] font-extrabold leading-tight tracking-tight sm:text-[44px]">Learn how software systems work</h1>
          <p className="mt-4 text-[17px] leading-relaxed text-slate-600">
            Understand the architecture behind the systems you build. Each guide explains one subject in depth, with animated diagrams
            that show every request and event moving, step by step. Pause them, replay them, then open any diagram in the editor and change it.
          </p>
        </header>
        <div className="mt-8 max-w-2xl"><HubSearch entries={searchIndex()} categories={Object.fromEntries(CATEGORIES.map((c) => [c.slug, c.name]))} /></div>

        <section className="mt-12" aria-labelledby="guides">
          <h2 id="guides" className="text-[22px] font-bold tracking-tight">In-depth guides</h2>
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {articles.map((a) => <ArticleCard key={a.slug} a={a} location="hub" eager />)}
          </div>
        </section>

        <section className="mt-14" aria-labelledby="topics">
          <h2 id="topics" className="text-[22px] font-bold tracking-tight">Topics</h2>
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {CATEGORIES.map((c) => {
              const list = articlesInCategory(c.slug);
              return (
                <div key={c.slug} className="rounded-2xl border border-slate-200 p-5">
                  <h3 className="text-[17px] font-bold"><Link href={learnPath(c.slug)} className="hover:text-indigo-700" data-track="navigation_item_clicked" data-track-id={`topic_${c.slug}`}>{c.name}</Link></h3>
                  <p className="mt-2 text-[14px] leading-relaxed text-slate-600">{c.description}</p>
                  <ul className="mt-3 space-y-1.5 text-[14px]">
                    {list.map((a) => <li key={a.slug}><Link href={learnPath(a.slug)} className="lr-link" data-track="related_article_clicked" data-track-id={`topic_${c.slug}_${a.slug}`} data-track-cta-location="hub_topic">{a.seoTitle.replace(/, with diagrams$/, '')}</Link></li>)}
                  </ul>
                </div>
              );
            })}
          </div>
        </section>

        <section className="mt-14 rounded-2xl bg-slate-50 p-6 sm:p-8" aria-labelledby="how">
          <h2 id="how" className="text-[20px] font-bold tracking-tight">How these guides work</h2>
          <ul className="mt-4 grid gap-4 text-[14.5px] leading-relaxed text-slate-700 md:grid-cols-3">
            <li><strong className="block text-slate-900">Explained first</strong>Every guide stands on its own: concepts, step-by-step walkthroughs, real examples, trade-offs and common mistakes, with links to the primary documentation.</li>
            <li><strong className="block text-slate-900">Diagrams that move</strong>Each diagram plays the flow it describes. Use the controls to pause or go step by step; a text description sits under every diagram.</li>
            <li><strong className="block text-slate-900">Yours to change</strong>Open any diagram in the free editor, add a service, rewire a connection, export it as SVG, PNG, GIF or MP4 for your own docs.</li>
          </ul>
        </section>
      </main>
    </Shell>
  );
}

// ---------------------------------------------------------------- /learn/<topic>

export function TopicPage({ c }: { c: Category }) {
  const list = articlesInCategory(c.slug);
  const crumbs = [{ name: 'Home', path: '/' }, { name: 'Learn', path: LEARN_PATH }, { name: c.name, path: learnPath(c.slug) }];
  return (
    <Shell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbLd(crumbs)) }} />
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14" data-track-section="learn_topic">
        <Crumbs items={[crumbs[0], crumbs[1], { name: c.name }]} />
        <header className="mt-5 max-w-3xl">
          <p className="text-[12px] font-semibold uppercase tracking-wider text-indigo-500">Topic</p>
          <h1 className="mt-2 text-[30px] font-extrabold leading-tight tracking-tight sm:text-[40px]">{c.name}</h1>
          {c.intro.map((p, i) => <p key={i} className="mt-4 text-[16.5px] leading-relaxed text-slate-600">{p}</p>)}
        </header>
        <section className="mt-8 rounded-2xl bg-slate-50 p-6" aria-labelledby="key-ideas">
          <h2 id="key-ideas" className="text-[18px] font-bold">Key ideas in this topic</h2>
          <ul className="mt-3 grid gap-2 text-[15px] text-slate-700 sm:grid-cols-2">
            {c.concepts.map((x) => <li key={x} className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-400" aria-hidden />{x}</li>)}
          </ul>
        </section>
        <section className="mt-10" aria-labelledby="guides">
          <h2 id="guides" className="text-[22px] font-bold tracking-tight">Guides</h2>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {list.map((a) => <ArticleCard key={a.slug} a={a} location={`topic_${c.slug}`} />)}
          </div>
        </section>
        <p className="mt-10 text-[14.5px] text-slate-600">
          More topics: {CATEGORIES.filter((x) => x.slug !== c.slug).map((x, i) => <span key={x.slug}>{i > 0 && ', '}<Link href={learnPath(x.slug)} className="lr-link">{x.name}</Link></span>)}.
        </p>
      </main>
    </Shell>
  );
}

// ---------------------------------------------------------------- /learn/<article>

const rendered = new Map<string, ReturnType<typeof renderDiagramNow>>();
/** Each diagram is laid out once per build, then reused (blocks, CTA list). */
function renderDiagram(b: Extract<Block, { type: 'diagram' }>) {
  let r = rendered.get(b.id);
  if (!r) { r = renderDiagramNow(b); rendered.set(b.id, r); }
  return r;
}

async function renderDiagramNow(b: Extract<Block, { type: 'diagram' }>) {
  const src = b.direction ? (/^direction (LR|TB)$/m.test(b.dsl) ? b.dsl.replace(/^direction (LR|TB)$/m, `direction ${b.direction}`) : `direction ${b.direction}\n${b.dsl}`) : b.dsl;
  const d = await diagramFromDsl(src);
  const bb = contentBounds(d);
  const pad = 24;
  const frame = { x: bb.x - pad, y: bb.y - pad - BUBBLE_ROOM + 10, w: bb.w + pad * 2, h: bb.h + pad * 2 + BUBBLE_ROOM - 10 };
  const base = renderToSvg(d, { frame, idPrefix: `lr-${b.id}`, background: false }).svg;
  return { d, base, frame, href: `${studioHref('en')}#share=${encodeShare(d)}` };
}

const CALLOUT = {
  note: { icon: Info, cls: 'border-sky-200 bg-sky-50', ic: 'text-sky-600' },
  tip: { icon: Lightbulb, cls: 'border-emerald-200 bg-emerald-50', ic: 'text-emerald-600' },
  warning: { icon: TriangleAlert, cls: 'border-amber-200 bg-amber-50', ic: 'text-amber-600' },
} as const;

async function BlockView({ b, a }: { b: Block; a: Article }) {
  switch (b.type) {
    case 'p': return <p><Rich text={b.text} /></p>;
    case 'h3': return <h3><Rich text={b.text} /></h3>;
    case 'list': {
      const items = b.items.map((x, i) => <li key={i}><Rich text={x} /></li>);
      return b.ordered ? <ol>{items}</ol> : <ul>{items}</ul>;
    }
    case 'callout': {
      const s = CALLOUT[b.tone];
      const Icon = s.icon;
      return (
        <aside className={`lr-callout ${s.cls}`} aria-label={b.title}>
          <Icon size={18} className={`mt-0.5 shrink-0 ${s.ic}`} aria-hidden />
          <div><p className="!m-0 font-semibold text-slate-900">{b.title}</p><p className="!mt-1 !mb-0"><Rich text={b.text} /></p></div>
        </aside>
      );
    }
    case 'code':
      return (
        <figure className="lr-figure">
          <pre className="lr-pre"><code data-lang={b.lang}>{b.code}</code></pre>
          {b.caption && <figcaption className="lr-cap">{b.caption}</figcaption>}
        </figure>
      );
    case 'table':
      return (
        <div className="lr-table-wrap">
          <table className="lr-table">
            <caption>{b.caption}</caption>
            <thead><tr>{b.head.map((h, i) => <th key={i} scope="col"><Rich text={h} /></th>)}</tr></thead>
            <tbody>{b.rows.map((r, i) => <tr key={i}>{r.map((c, j) => (j === 0 ? <th key={j} scope="row"><Rich text={c} /></th> : <td key={j}><Rich text={c} /></td>))}</tr>)}</tbody>
          </table>
        </div>
      );
    case 'exercise':
      return (
        <div className="lr-exercise">
          <p className="!m-0 text-[12px] font-bold uppercase tracking-wider text-indigo-600">Check your understanding</p>
          <p className="!mt-1.5 !mb-0 font-medium text-slate-900"><Rich text={b.question} /></p>
          <details className="mt-2">
            <summary className="cursor-pointer text-[14px] font-medium text-indigo-600" data-track="article_diagram_interacted" data-track-id={`exercise_${a.slug}`} data-track-feature="exercise_answer">Show the answer</summary>
            <p className="!mt-2 !mb-0"><Rich text={b.answer} /></p>
          </details>
        </div>
      );
    case 'diagram': {
      const { d, base, frame, href } = await renderDiagram(b);
      const parts = d.nodes.filter((n) => n.comment);
      return (
        <figure className="lr-figure lr-diagram" aria-labelledby={`${b.id}-title`} data-diagram={b.id}>
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
            <p id={`${b.id}-title`} className="!m-0 text-[14px] font-semibold text-slate-800">{b.title}</p>
            <Link href={href} className="inline-flex items-center gap-1.5 text-[13px] font-medium text-indigo-600 hover:text-indigo-800" data-track="article_diagram_opened_in_editor" data-track-id={`open_${b.id}`} data-track-diagram={b.id} data-track-cta-location="diagram_toolbar" data-testid={`open-${b.id}`} rel="nofollow">
              <Pencil size={13} aria-hidden /> Edit this diagram
            </Link>
          </div>
          <ArticleDiagram id={b.id} slug={a.slug} diagram={d} base={base} frame={frame} title={b.title} />
          <figcaption className="lr-cap"><span className="font-semibold text-slate-700">What it shows: </span>{b.explain}</figcaption>
          {parts.length > 0 && (
            <details className="lr-parts">
              <summary data-track="article_diagram_interacted" data-track-id={`inspect_${b.id}`} data-track-diagram={b.id} data-track-feature="inspect_components">Inspect the {d.nodes.length} components</summary>
              <dl>
                {d.nodes.map((n) => (
                  <div key={n.id}>
                    <dt>{n.label} <span className="font-normal text-slate-500">· {shapeTitle(n.kind, 'en')}</span></dt>
                    {n.comment && <dd>{n.comment}</dd>}
                  </div>
                ))}
              </dl>
            </details>
          )}
        </figure>
      );
    }
  }
}

export async function ArticlePage({ a }: { a: Article }) {
  const c = categoryBySlug(a.category)!;
  const crumbs = [{ name: 'Home', path: '/' }, { name: 'Learn', path: LEARN_PATH }, { name: c.name, path: learnPath(c.slug) }, { name: a.seoTitle.replace(/, with diagrams$/, ''), path: learnPath(a.slug) }];
  const related = a.related.map((s) => articleBySlug(s)).filter((x): x is Article => !!x);
  const { prev, next } = neighbours(a.slug);
  const diagrams = diagramsOf(a);
  const first = diagrams[0] ? await renderDiagram(diagrams[0]) : undefined;
  const types = a.diagramTypes.map((s) => DIAGRAM_TYPES.find((t) => t.slug === s)).filter((t): t is (typeof DIAGRAM_TYPES)[number] => !!t);
  const templates = a.templates.map((id) => TEMPLATES.find((t) => t.id === id)).filter((t): t is (typeof TEMPLATES)[number] => !!t);
  const toc = [...a.sections.map((s) => ({ id: s.id, title: s.title })), { id: 'experiment', title: 'Experiment with the diagrams' }, { id: 'further-learning', title: 'Further learning' }];

  return (
    <Shell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(articleLd(a)) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbLd(crumbs)) }} />
      <ReadingProgress slug={a.slug} category={a.category} />
      <TocSpy ids={toc.map((t) => t.id)} />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12" data-article-slug={a.slug}>
        <Crumbs items={[crumbs[0], crumbs[1], { name: c.name, path: crumbs[2].path }, { name: crumbs[3].name }]} />
        <div className="mt-6 lg:grid lg:grid-cols-[minmax(0,1fr)_240px] lg:gap-12">
          <article className="min-w-0">
            <header className="max-w-3xl">
              <Link href={learnPath(c.slug)} className="text-[12px] font-semibold uppercase tracking-wider text-indigo-500 hover:text-indigo-700">{c.name}</Link>
              <h1 className="mt-2 text-[28px] font-extrabold leading-[1.15] tracking-tight sm:text-[38px]">{a.title}</h1>
              <p className="mt-4 text-[17px] leading-relaxed text-slate-600">{a.summary}</p>
              <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-slate-500" data-testid="article-meta">
                <span className="inline-flex items-center gap-1"><BookOpen size={14} aria-hidden /> {DIFFICULTY[a.difficulty]}</span>
                <span aria-hidden>·</span>
                <span className="inline-flex items-center gap-1"><Clock size={14} aria-hidden /> {readingMinutes(a)} min read</span>
                <span aria-hidden>·</span>
                <span>{diagrams.length} animated diagrams</span>
                <span aria-hidden>·</span>
                <span>{a.updated !== a.published ? 'Updated' : 'Published'} <time dateTime={a.updated}>{fmtDate(a.updated)}</time></span>
                <span aria-hidden>·</span>
                <span>By the <Link href="/about" className="hover:text-slate-800">draw-as-code</Link> project</span>
              </p>
            </header>

            <details className="lr-toc-mobile mt-6 lg:hidden">
              <summary>On this page</summary>
              <TocList items={toc} slug={a.slug} />
            </details>

            <div className="lr-prose mt-8 max-w-3xl" data-article-body>
              {a.sections.map((s) => (
                <section key={s.id} id={s.id} aria-labelledby={`${s.id}-h`} data-content-section={s.id} className="scroll-mt-24">
                  <h2 id={`${s.id}-h`}><a href={`#${s.id}`} className="lr-anchor">{s.title}</a></h2>
                  {s.blocks.map((b, i) => <BlockView key={i} b={b} a={a} />)}
                </section>
              ))}

              <section id="experiment" aria-labelledby="experiment-h" data-content-section="experiment" className="scroll-mt-24">
                <h2 id="experiment-h">Experiment with the diagrams</h2>
                <div className="lr-cta not-prose">
                  <p className="!m-0 text-[16px] leading-relaxed text-slate-700">
                    Every diagram in this guide is real, editable diagram code. Open one in the free editor to add a component, rewire a connection,
                    change the animated flow, then export it as SVG, PNG, GIF or MP4 for your own documentation. Nothing to install, no account.
                  </p>
                  <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                    {first && (
                      <Link href={first.href} className="lp-btn lp-btn-primary lp-btn-lg" rel="nofollow" data-track="article_cta_clicked" data-track-id={`experiment_open_${diagrams[0].id}`} data-track-diagram={diagrams[0].id} data-track-cta-location="experiment_section" data-testid="article-cta">
                        <Play size={17} fill="currentColor" /> Open “{diagrams[0].title}” in the editor
                      </Link>
                    )}
                    <Link href={studioHref('en', 'new=1')} className="lp-btn lp-btn-ghost lp-btn-lg" data-track="article_cta_clicked" data-track-id="experiment_blank" data-track-cta-location="experiment_section">Start your own diagram</Link>
                  </div>
                  <p className="!mt-5 !mb-2 text-[14px] font-semibold text-slate-800">Or pick any diagram from this guide:</p>
                  <ul className="!mt-0 grid gap-x-6 sm:grid-cols-2">
                    {await Promise.all(diagrams.map(async (x) => {
                      const r = await renderDiagram(x);
                      return <li key={x.id}><Link href={r.href} className="lr-link" rel="nofollow" data-track="article_diagram_opened_in_editor" data-track-id={`list_${x.id}`} data-track-diagram={x.id} data-track-cta-location="experiment_list">{x.title}</Link></li>;
                    }))}
                  </ul>
                  <p className="!mt-4 !mb-0 text-[14px] text-slate-600">Try this: add a second consumer, break a connection, or record a new flow, then press Play and see how the behaviour changes.</p>
                </div>
              </section>

              <section id="further-learning" aria-labelledby="further-learning-h" data-content-section="further_learning" className="scroll-mt-24">
                <h2 id="further-learning-h">Further learning</h2>
                {related.length > 0 && (
                  <>
                    <h3>Related guides</h3>
                    <div className="not-prose grid gap-4 sm:grid-cols-2">{related.map((r) => <ArticleCard key={r.slug} a={r} location="related" />)}</div>
                  </>
                )}
                {(types.length > 0 || templates.length > 0) && (
                  <>
                    <h3>Diagram guides and templates</h3>
                    <ul>
                      {types.map((t) => <li key={t.slug}><Link href={diagramTypePath(t.slug)} className="lr-link" data-track="related_article_clicked" data-track-id={`type_${t.slug}`} data-track-cta-location="further_learning">{t.en.name}: symbols, examples and how to draw one</Link></li>)}
                      {templates.map((t) => <li key={t.id}><Link href={templatePath(t.id)} className="lr-link" data-track="related_article_clicked" data-track-id={`template_${t.id}`} data-track-cta-location="further_learning">{t.name} template</Link> <span className="text-slate-500">· {t.description}</span></li>)}
                    </ul>
                  </>
                )}
                <h3>References and official documentation</h3>
                <ol className="lr-refs">
                  {a.references.map((r) => (
                    <li key={r.url}>
                      <a href={r.url} rel="noopener" className="lr-link">{r.title}</a> <span className="text-slate-500">· {r.publisher}</span>
                      <ExternalLink size={12} className="ml-1 inline text-slate-400" aria-hidden />
                    </li>
                  ))}
                </ol>
              </section>
            </div>

            <nav className="mt-12 grid max-w-3xl gap-4 border-t border-slate-200 pt-8 sm:grid-cols-2" aria-label="More guides">
              {prev ? (
                <Link href={learnPath(prev.slug)} className="rounded-xl border border-slate-200 p-4 hover:border-indigo-300" data-track="related_article_clicked" data-track-id={`prev_${prev.slug}`} data-track-cta-location="prev_next">
                  <span className="flex items-center gap-1 text-[12.5px] text-slate-500"><ArrowLeft size={13} aria-hidden /> Previous guide</span>
                  <span className="mt-1 block font-semibold">{prev.seoTitle.replace(/, with diagrams$/, '')}</span>
                </Link>
              ) : <span />}
              {next && (
                <Link href={learnPath(next.slug)} className="rounded-xl border border-slate-200 p-4 text-right hover:border-indigo-300" data-track="related_article_clicked" data-track-id={`next_${next.slug}`} data-track-cta-location="prev_next">
                  <span className="flex items-center justify-end gap-1 text-[12.5px] text-slate-500">Next guide <ArrowRight size={13} aria-hidden /></span>
                  <span className="mt-1 block font-semibold">{next.seoTitle.replace(/, with diagrams$/, '')}</span>
                </Link>
              )}
            </nav>
          </article>

          <aside className="hidden lg:block" aria-label="Table of contents">
            <div className="sticky top-24">
              <p className="text-[12px] font-semibold uppercase tracking-wider text-slate-500">On this page</p>
              <TocList items={toc} slug={a.slug} />
              <Link href={first?.href ?? studioHref('en')} rel="nofollow" className="mt-6 flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 p-3 text-[13px] font-medium text-indigo-700 hover:bg-indigo-100" data-track="article_cta_clicked" data-track-id="sidebar_open_editor" data-track-cta-location="toc_sidebar">
                <Pencil size={14} aria-hidden /> Edit these diagrams in the free editor
              </Link>
            </div>
          </aside>
        </div>
      </main>
    </Shell>
  );
}

function TocList({ items, slug }: { items: { id: string; title: string }[]; slug: string }) {
  return (
    <ol className="lr-toc">
      {items.map((t) => (
        <li key={t.id}>
          <a href={`#${t.id}`} data-toc={t.id} data-track="article_toc_clicked" data-track-id={`toc_${t.id}`} data-track-content-section={t.id} data-article-slug={slug}>{t.title}</a>
        </li>
      ))}
    </ol>
  );
}

export const learnPageKind = (slug: string): 'article' | 'topic' | undefined => (articleBySlug(slug) ? 'article' : categoryBySlug(slug) ? 'topic' : undefined);
