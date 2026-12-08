import type { Metadata } from 'next';
import { AccountNav } from '../site/AccountNav';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, ChevronRight, Clock, ExternalLink, Lightbulb, Pencil, Play, TriangleAlert, Info } from 'lucide-react';
import { diagramFromDsl } from '../../library/load';
import { TEMPLATES } from '../../library/templates';
import { contentBounds, renderToSvg, BUBBLE_ROOM } from '../../render/svg';
import { encodeShare } from '../../io/share';
import { shapeTitle, templateText, withContentLocale, type Locale } from '../../i18n';
import { DIAGRAM_TYPES, DIAGRAMS_PATH, diagramTypePath } from '../../i18n/diagramTypes';
import { absoluteUrl, jsonLd, localePath, localizedAlternates, ogBase, SITE_NAME, homePath } from '../../seo/site';
import { templatePath } from '../../seo/templates';
import {
  LEARN_PATH, articleBySlug, articlesInCategory, categoriesFor, categoryBySlug, diagramsOf, hasArticle, isTopicIndexable,
  learnPath, neighbours, publishedArticles, readingMinutes, searchIndex, type Article, type Block, type Category,
} from '../../learn';
import { LEARN_UI } from '../../learn/ui';
import { LangLinks, LegalFooterLinks, Logo, studioHref } from '../landing/LandingPage';
import { SupportFooterLink } from '../SupportDialog';
import { FeedbackFooterLink } from '../FeedbackDialog';
import { Rich } from './Rich';
import { ArticleDiagram } from './ArticleDiagram';
import { HubSearch, HubViewed, ReadingProgress, TocSpy } from './LearnClient';

/**
 * The learning hub, in English (/learn…) and Spanish (/es/learn…): the hub, topic clusters and
 * articles. Everything is rendered on the server from src/learn, including every diagram's
 * static picture, so crawlers and readers without JavaScript get the full article.
 */

const fmtDate = (l: Locale, iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString(LEARN_UI[l].dateLocale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const categoryName = (l: Locale, slug: string) => categoryBySlug(l, slug)?.name ?? slug;
/** The SEO title without its ", with diagrams" tail, for breadcrumbs and links. */
export const shortTitle = (a: Pick<Article, 'seoTitle'>) => a.seoTitle.replace(/, (with diagrams|con diagramas)$/, '');

// ---------------------------------------------------------------- metadata

/** Canonical + hreflang: both languages when the page exists in both, otherwise only itself. */
function alternates(l: Locale, enPath: string, both: boolean): Metadata['alternates'] {
  return both ? localizedAlternates(l, enPath) : { canonical: absoluteUrl(localePath(l, enPath)) };
}

export function learnHubMetadata(l: Locale): Metadata {
  const u = LEARN_UI[l];
  return {
    title: u.hubTitle,
    description: u.hubDesc,
    alternates: localizedAlternates(l, LEARN_PATH),
    openGraph: { ...ogBase(l, learnPath(l)), title: u.hubTitle, description: u.hubDesc },
  };
}

export function learnPageMetadata(l: Locale, slug: string): Metadata {
  const a = articleBySlug(l, slug);
  const enPath = `${LEARN_PATH}/${slug}`;
  if (a) {
    return {
      title: a.seoTitle,
      description: a.description,
      alternates: alternates(l, enPath, hasArticle('en', slug) && hasArticle('es', slug)),
      openGraph: {
        ...ogBase(l, learnPath(l, slug)), type: 'article', title: a.seoTitle, description: a.description,
        publishedTime: a.published, modifiedTime: a.updated, section: categoryName(l, a.category), tags: a.tags,
      },
      ...(a.status === 'draft' ? { robots: { index: false, follow: false } } : {}),
    };
  }
  const c = categoryBySlug(l, slug)!;
  return {
    title: c.seoTitle,
    description: c.description,
    alternates: alternates(l, enPath, isTopicIndexable('en', slug) && isTopicIndexable('es', slug)),
    openGraph: { ...ogBase(l, learnPath(l, slug)), title: c.seoTitle, description: c.description },
    ...(isTopicIndexable(l, slug) ? {} : { robots: { index: false, follow: true } }),
  };
}

export const learnPageKind = (l: Locale, slug: string): 'article' | 'topic' | undefined =>
  (articleBySlug(l, slug) ? 'article' : categoryBySlug(l, slug) ? 'topic' : undefined);

// ---------------------------------------------------------------- structured data

const breadcrumbLd = (items: { name: string; path: string }[]) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: x.name, item: absoluteUrl(x.path) })),
});

const publisher = { '@type': 'Organization', name: SITE_NAME, url: absoluteUrl('/'), logo: { '@type': 'ImageObject', url: absoluteUrl('/icon.svg') } };

function articleLd(l: Locale, a: Article) {
  const url = absoluteUrl(learnPath(l, a.slug));
  return {
    '@context': 'https://schema.org',
    '@type': 'TechArticle',
    headline: a.title.length > 110 ? a.seoTitle : a.title,
    description: a.description,
    url,
    mainEntityOfPage: url,
    datePublished: a.published,
    dateModified: a.updated,
    inLanguage: l,
    articleSection: categoryName(l, a.category),
    keywords: a.tags.join(', '),
    proficiencyLevel: LEARN_UI.en.difficulty[a.difficulty],
    // The site has no named staff writers; the articles are published by the project itself.
    author: { '@type': 'Organization', name: SITE_NAME, url: absoluteUrl(localePath(l, '/about')) },
    publisher,
    citation: a.references.map((r) => r.url),
  };
}

// ---------------------------------------------------------------- shell

/** `langPath`: the English path of this page when it exists in both languages (shows EN/ES links). */
function Shell({ l, langPath, children }: { l: Locale; langPath?: string; children: ReactNode }) {
  const u = LEARN_UI[l];
  const home = homePath(l);
  return (
    <div className="lp min-h-screen bg-white text-slate-900" lang={l}>
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/85 backdrop-blur-md" data-track-section="header">
        <nav className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:gap-6 sm:px-6" aria-label={l === 'es' ? 'Principal' : 'Main'}>
          <Link href={home} aria-label="draw-as-code"><Logo /></Link>
          <Link href={learnPath(l)} className="text-[14px] font-medium text-slate-700 hover:text-slate-900">{u.nav}</Link>
          {l === 'en' && <Link href="/templates" className="hidden text-[14px] text-slate-600 hover:text-slate-900 sm:inline">{u.templates}</Link>}
          <Link href={localePath(l, DIAGRAMS_PATH)} className="hidden text-[14px] text-slate-600 hover:text-slate-900 md:inline">{u.diagramTypes}</Link>
          <span className="ml-auto">{langPath && <LangLinks locale={l} path={langPath} />}</span>
          <AccountNav locale={l} />
          <Link href={studioHref(l)} className="lp-btn lp-btn-primary" data-track="primary_cta_clicked" data-track-id="nav_open_studio"><span className="hidden sm:inline">{u.openStudio}</span><span className="sm:hidden">{u.studio}</span> <ArrowRight size={16} /></Link>
        </nav>
      </header>
      {children}
      <footer className="border-t border-slate-200" data-track-section="footer">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          <nav aria-label={u.topicsNav} className="mb-6 flex flex-wrap justify-center gap-x-5 gap-y-2 text-[13.5px] text-slate-600">
            <Link href={learnPath(l)} className="font-medium hover:text-slate-900">{u.allGuides}</Link>
            {categoriesFor(l).filter((c) => isTopicIndexable(l, c.slug)).map((c) => <Link key={c.slug} href={learnPath(l, c.slug)} className="hover:text-slate-900">{c.name}</Link>)}
          </nav>
          <div className="flex flex-col items-center justify-between gap-4 text-[13.5px] text-slate-500 sm:flex-row">
            <Logo />
            <div className="flex flex-wrap justify-center gap-5">
              <Link href={home} className="hover:text-slate-800">{u.home}</Link>
              {l === 'en' && <Link href="/templates" className="hover:text-slate-800">{u.templates}</Link>}
              <Link href={localePath(l, '/diagram-as-code')} className="hover:text-slate-800">Diagram as code</Link>
              <Link href={studioHref(l)} className="hover:text-slate-800">{u.studio}</Link>
              <LegalFooterLinks locale={l} />
              <SupportFooterLink locale={l} />
              <FeedbackFooterLink locale={l} />
            </div>
            <span>{u.footerTagline}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

function Crumbs({ items, l }: { items: { name: string; path?: string }[]; l: Locale }) {
  return (
    <nav aria-label={l === 'es' ? 'Ruta de navegación' : 'Breadcrumb'} className="text-[13px] text-slate-500">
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

function ArticleCard({ l, a, location, eager }: { l: Locale; a: Article; location: string; eager?: boolean }) {
  const u = LEARN_UI[l];
  return (
    <Link href={learnPath(l, a.slug)} className="group flex h-full flex-col rounded-2xl border border-slate-200 p-5 transition hover:border-indigo-300 hover:shadow-sm" data-track="related_article_clicked" data-track-id={`${location}_${a.slug}`} data-track-cta-location={location} data-testid={`learn-card-${a.slug}`}>
      <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-500">{categoryName(l, a.category)}</span>
      <span className={`mt-1.5 font-bold leading-snug text-slate-900 group-hover:text-indigo-700 ${eager ? 'text-[19px]' : 'text-[17px]'}`}>{a.title}</span>
      <span className="mt-2 flex-1 text-[14px] leading-relaxed text-slate-600">{a.summary}</span>
      <span className="mt-4 flex flex-wrap gap-x-3 gap-y-1 text-[12.5px] text-slate-500">
        <span>{u.difficulty[a.difficulty]}</span><span aria-hidden>·</span><span>{u.minRead(readingMinutes(a))}</span><span aria-hidden>·</span><span>{u.diagramsCount(diagramsOf(a).length)}</span>
      </span>
    </Link>
  );
}

// ---------------------------------------------------------------- /learn

export function LearnHub({ l }: { l: Locale }) {
  const u = LEARN_UI[l];
  const articles = publishedArticles(l);
  const cats = categoriesFor(l);
  const home = homePath(l);
  const crumbs = [{ name: u.home, path: home }, { name: u.nav, path: learnPath(l) }];
  const itemList = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: u.hubTitle,
    itemListElement: articles.map((a, i) => ({ '@type': 'ListItem', position: i + 1, url: absoluteUrl(learnPath(l, a.slug)), name: a.title })),
  };
  return (
    <Shell l={l} langPath={LEARN_PATH}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbLd(crumbs)) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(itemList) }} />
      <HubViewed count={articles.length} />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14" data-track-section="learn_hub">
        <Crumbs l={l} items={[crumbs[0], { name: u.nav }]} />
        <header className="mt-5 max-w-3xl">
          <h1 className="text-[32px] font-extrabold leading-tight tracking-tight sm:text-[44px]">{u.hubH1}</h1>
          <p className="mt-4 text-[17px] leading-relaxed text-slate-600">{u.hubLead}</p>
        </header>
        <div className="mt-8 max-w-2xl">
          <HubSearch entries={searchIndex(l)} categories={Object.fromEntries(cats.map((c) => [c.slug, c.name]))} text={{ label: u.searchLabel, placeholder: u.searchPlaceholder, results: u.searchResults, none: u.searchNone }} />
        </div>

        <section className="mt-12" aria-labelledby="guides">
          <h2 id="guides" className="text-[22px] font-bold tracking-tight">{u.guides}</h2>
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {articles.map((a) => <ArticleCard key={a.slug} l={l} a={a} location="hub" eager />)}
          </div>
        </section>

        <section className="mt-14" aria-labelledby="topics">
          <h2 id="topics" className="text-[22px] font-bold tracking-tight">{u.topics}</h2>
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {cats.map((c) => (
              <div key={c.slug} className="rounded-2xl border border-slate-200 p-5">
                <h3 className="text-[17px] font-bold"><Link href={learnPath(l, c.slug)} className="hover:text-indigo-700" data-track="navigation_item_clicked" data-track-id={`topic_${c.slug}`}>{c.name}</Link></h3>
                <p className="mt-2 text-[14px] leading-relaxed text-slate-600">{c.description}</p>
                <ul className="mt-3 space-y-1.5 text-[14px]">
                  {articlesInCategory(l, c.slug).map((a) => <li key={a.slug}><Link href={learnPath(l, a.slug)} className="lr-link" data-track="related_article_clicked" data-track-id={`topic_${c.slug}_${a.slug}`} data-track-cta-location="hub_topic">{shortTitle(a)}</Link></li>)}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-14 rounded-2xl bg-slate-50 p-6 sm:p-8" aria-labelledby="how">
          <h2 id="how" className="text-[20px] font-bold tracking-tight">{u.howH}</h2>
          <ul className="mt-4 grid gap-4 text-[14.5px] leading-relaxed text-slate-700 md:grid-cols-3">
            {u.how.map(([h, t]) => <li key={h}><strong className="block text-slate-900">{h}</strong>{t}</li>)}
          </ul>
        </section>
      </main>
    </Shell>
  );
}

// ---------------------------------------------------------------- /learn/<topic>

export function TopicPage({ l, c }: { l: Locale; c: Category }) {
  const u = LEARN_UI[l];
  const home = homePath(l);
  const crumbs = [{ name: u.home, path: home }, { name: u.nav, path: learnPath(l) }, { name: c.name, path: learnPath(l, c.slug) }];
  const both = isTopicIndexable('en', c.slug) && isTopicIndexable('es', c.slug);
  return (
    <Shell l={l} langPath={both ? `${LEARN_PATH}/${c.slug}` : undefined}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbLd(crumbs)) }} />
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14" data-track-section="learn_topic">
        <Crumbs l={l} items={[crumbs[0], crumbs[1], { name: c.name }]} />
        <header className="mt-5 max-w-3xl">
          <p className="text-[12px] font-semibold uppercase tracking-wider text-indigo-500">{u.topic}</p>
          <h1 className="mt-2 text-[30px] font-extrabold leading-tight tracking-tight sm:text-[40px]">{c.name}</h1>
          {c.intro.map((p, i) => <p key={i} className="mt-4 text-[16.5px] leading-relaxed text-slate-600">{p}</p>)}
        </header>
        <section className="mt-8 rounded-2xl bg-slate-50 p-6" aria-labelledby="key-ideas">
          <h2 id="key-ideas" className="text-[18px] font-bold">{u.keyIdeas}</h2>
          <ul className="mt-3 grid gap-2 text-[15px] text-slate-700 sm:grid-cols-2">
            {c.concepts.map((x) => <li key={x} className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-400" aria-hidden />{x}</li>)}
          </ul>
        </section>
        <section className="mt-10" aria-labelledby="guides">
          <h2 id="guides" className="text-[22px] font-bold tracking-tight">{u.guidesH}</h2>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {articlesInCategory(l, c.slug).map((a) => <ArticleCard key={a.slug} l={l} a={a} location={`topic_${c.slug}`} />)}
          </div>
        </section>
        <p className="mt-10 text-[14.5px] text-slate-600">
          {u.moreTopics} {categoriesFor(l).filter((x) => x.slug !== c.slug).map((x, i) => <span key={x.slug}>{i > 0 && ', '}<Link href={learnPath(l, x.slug)} className="lr-link">{x.name}</Link></span>)}.
        </p>
      </main>
    </Shell>
  );
}

// ---------------------------------------------------------------- /learn/<article>

type DiagramBlock = Extract<Block, { type: 'diagram' }>;
const rendered = new Map<string, ReturnType<typeof renderDiagramNow>>();
/** Each diagram is laid out once per build and language, then reused (blocks, CTA list). */
function renderDiagram(l: Locale, b: DiagramBlock) {
  const key = `${l}:${b.id}`;
  let r = rendered.get(key);
  if (!r) { r = renderDiagramNow(l, b); rendered.set(key, r); }
  return r;
}

async function renderDiagramNow(l: Locale, b: DiagramBlock) {
  const src = b.direction ? (/^direction (LR|TB)$/m.test(b.dsl) ? b.dsl.replace(/^direction (LR|TB)$/m, `direction ${b.direction}`) : `direction ${b.direction}\n${b.dsl}`) : b.dsl;
  const d = await diagramFromDsl(src);
  const bb = contentBounds(d);
  const pad = 24;
  const frame = { x: bb.x - pad, y: bb.y - pad - BUBBLE_ROOM + 10, w: bb.w + pad * 2, h: bb.h + pad * 2 + BUBBLE_ROOM - 10 };
  // Shape subtitles ("Microservice", "Microservicio") follow the page language.
  const base = withContentLocale(l, () => renderToSvg(d, { frame, idPrefix: `lr-${l}-${b.id}`, background: false }).svg);
  return { d, base, frame, href: `${studioHref(l)}#share=${encodeShare(d)}` };
}

const CALLOUT = {
  note: { icon: Info, cls: 'border-sky-200 bg-sky-50', ic: 'text-sky-600' },
  tip: { icon: Lightbulb, cls: 'border-emerald-200 bg-emerald-50', ic: 'text-emerald-600' },
  warning: { icon: TriangleAlert, cls: 'border-amber-200 bg-amber-50', ic: 'text-amber-600' },
} as const;

async function BlockView({ l, b, a }: { l: Locale; b: Block; a: Article }) {
  const u = LEARN_UI[l];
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
          <p className="!m-0 text-[12px] font-bold uppercase tracking-wider text-indigo-600">{u.checkUnderstanding}</p>
          <p className="!mt-1.5 !mb-0 font-medium text-slate-900"><Rich text={b.question} /></p>
          <details className="mt-2">
            <summary className="cursor-pointer text-[14px] font-medium text-indigo-600" data-track="article_diagram_interacted" data-track-id={`exercise_${a.slug}`} data-track-feature="exercise_answer">{u.showAnswer}</summary>
            <p className="!mt-2 !mb-0"><Rich text={b.answer} /></p>
          </details>
        </div>
      );
    case 'diagram': {
      const { d, base, frame, href } = await renderDiagram(l, b);
      const parts = d.nodes.filter((n) => n.comment);
      return (
        <figure className="lr-figure lr-diagram" aria-labelledby={`${b.id}-title`} data-diagram={b.id}>
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
            <p id={`${b.id}-title`} className="!m-0 text-[14px] font-semibold text-slate-800">{b.title}</p>
            <Link href={href} className="inline-flex items-center gap-1.5 text-[13px] font-medium text-indigo-600 hover:text-indigo-800" data-track="article_diagram_opened_in_editor" data-track-id={`open_${b.id}`} data-track-diagram={b.id} data-track-cta-location="diagram_toolbar" data-testid={`open-${b.id}`} rel="nofollow">
              <Pencil size={13} aria-hidden /> {u.editDiagram}
            </Link>
          </div>
          <ArticleDiagram id={b.id} slug={a.slug} diagram={d} base={base} frame={frame} title={b.title}
            labels={{ controls: u.controls('').replace(/: $/, ''), prev: u.prevStep, next: u.nextStep, play: u.play, pause: u.pause, replay: u.replay, step: u.step(0, 0).replace(/0\/0$/, '') }} />
          <figcaption className="lr-cap"><span className="font-semibold text-slate-700">{u.whatItShows}</span>{b.explain}</figcaption>
          {parts.length > 0 && (
            <details className="lr-parts">
              <summary data-track="article_diagram_interacted" data-track-id={`inspect_${b.id}`} data-track-diagram={b.id} data-track-feature="inspect_components">{u.inspect(d.nodes.length)}</summary>
              <dl>
                {d.nodes.map((n) => (
                  <div key={n.id}>
                    <dt>{n.label} <span className="font-normal text-slate-500">· {shapeTitle(n.kind, l)}</span></dt>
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

export async function ArticlePage({ l, a }: { l: Locale; a: Article }) {
  const u = LEARN_UI[l];
  const c = categoryBySlug(l, a.category)!;
  const home = homePath(l);
  const crumbs = [
    { name: u.home, path: home }, { name: u.nav, path: learnPath(l) },
    { name: c.name, path: learnPath(l, c.slug) }, { name: shortTitle(a), path: learnPath(l, a.slug) },
  ];
  const related = a.related.map((s) => articleBySlug(l, s)).filter((x): x is Article => !!x);
  const { prev, next } = neighbours(l, a.slug);
  const diagrams = diagramsOf(a);
  const first = diagrams[0] ? await renderDiagram(l, diagrams[0]) : undefined;
  const types = a.diagramTypes.map((s) => DIAGRAM_TYPES.find((t) => t.slug === s)).filter((t): t is (typeof DIAGRAM_TYPES)[number] => !!t);
  const templates = a.templates.map((id) => TEMPLATES.find((t) => t.id === id)).filter((t): t is (typeof TEMPLATES)[number] => !!t);
  const toc = [...a.sections.map((s) => ({ id: s.id, title: s.title })), { id: 'experiment', title: u.experimentH }, { id: 'further-learning', title: u.furtherH }];
  const both = hasArticle('en', a.slug) && hasArticle('es', a.slug);

  return (
    <Shell l={l} langPath={both ? `${LEARN_PATH}/${a.slug}` : undefined}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(articleLd(l, a)) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbLd(crumbs)) }} />
      <ReadingProgress slug={a.slug} category={a.category} />
      <TocSpy ids={toc.map((t) => t.id)} />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12" data-article-slug={a.slug}>
        <Crumbs l={l} items={[crumbs[0], crumbs[1], crumbs[2], { name: crumbs[3].name }]} />
        <div className="mt-6 lg:grid lg:grid-cols-[minmax(0,1fr)_240px] lg:gap-12">
          <article className="min-w-0">
            <header className="max-w-3xl">
              <Link href={learnPath(l, c.slug)} className="text-[12px] font-semibold uppercase tracking-wider text-indigo-500 hover:text-indigo-700">{c.name}</Link>
              <h1 className="mt-2 text-[28px] font-extrabold leading-[1.15] tracking-tight sm:text-[38px]">{a.title}</h1>
              <p className="mt-4 text-[17px] leading-relaxed text-slate-600">{a.summary}</p>
              <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-slate-500" data-testid="article-meta">
                <span className="inline-flex items-center gap-1"><BookOpen size={14} aria-hidden /> {u.difficulty[a.difficulty]}</span>
                <span aria-hidden>·</span>
                <span className="inline-flex items-center gap-1"><Clock size={14} aria-hidden /> {u.minRead(readingMinutes(a))}</span>
                <span aria-hidden>·</span>
                <span>{u.diagramsCount(diagrams.length)}</span>
                <span aria-hidden>·</span>
                <span>{a.updated !== a.published ? u.updated : u.published} <time dateTime={a.updated}>{fmtDate(l, a.updated)}</time></span>
                <span aria-hidden>·</span>
                <span>{u.byPrefix} <Link href={localePath(l, '/about')} className="hover:text-slate-800">draw-as-code</Link>{u.bySuffix && ` ${u.bySuffix}`}</span>
              </p>
            </header>

            <details className="lr-toc-mobile mt-6 lg:hidden">
              <summary>{u.onThisPage}</summary>
              <TocList items={toc} slug={a.slug} />
            </details>

            <div className="lr-prose mt-8 max-w-3xl" data-article-body>
              {a.sections.map((s) => (
                <section key={s.id} id={s.id} aria-labelledby={`${s.id}-h`} data-content-section={s.id} className="scroll-mt-24">
                  <h2 id={`${s.id}-h`}><a href={`#${s.id}`} className="lr-anchor">{s.title}</a></h2>
                  {s.blocks.map((b, i) => <BlockView key={i} l={l} b={b} a={a} />)}
                </section>
              ))}

              <section id="experiment" aria-labelledby="experiment-h" data-content-section="experiment" className="scroll-mt-24">
                <h2 id="experiment-h">{u.experimentH}</h2>
                <div className="lr-cta not-prose">
                  <p className="!m-0 text-[16px] leading-relaxed text-slate-700">{u.experimentText}</p>
                  <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                    {first && (
                      <Link href={first.href} className="lp-btn lp-btn-primary lp-btn-lg" rel="nofollow" data-track="article_cta_clicked" data-track-id={`experiment_open_${diagrams[0].id}`} data-track-diagram={diagrams[0].id} data-track-cta-location="experiment_section" data-testid="article-cta">
                        <Play size={17} fill="currentColor" /> {u.openInEditor(diagrams[0].title)}
                      </Link>
                    )}
                    <Link href={studioHref(l, 'new=1')} className="lp-btn lp-btn-ghost lp-btn-lg" data-track="article_cta_clicked" data-track-id="experiment_blank" data-track-cta-location="experiment_section">{u.startOwn}</Link>
                  </div>
                  <p className="!mt-5 !mb-2 text-[14px] font-semibold text-slate-800">{u.pickAny}</p>
                  <ul className="!mt-0 grid gap-x-6 sm:grid-cols-2">
                    {await Promise.all(diagrams.map(async (x) => {
                      const r = await renderDiagram(l, x);
                      return <li key={x.id}><Link href={r.href} className="lr-link" rel="nofollow" data-track="article_diagram_opened_in_editor" data-track-id={`list_${x.id}`} data-track-diagram={x.id} data-track-cta-location="experiment_list">{x.title}</Link></li>;
                    }))}
                  </ul>
                  <p className="!mt-4 !mb-0 text-[14px] text-slate-600">{u.tryThis}</p>
                </div>
              </section>

              <section id="further-learning" aria-labelledby="further-learning-h" data-content-section="further_learning" className="scroll-mt-24">
                <h2 id="further-learning-h">{u.furtherH}</h2>
                {related.length > 0 && (
                  <>
                    <h3>{u.relatedH}</h3>
                    <div className="not-prose grid gap-4 sm:grid-cols-2">{related.map((r) => <ArticleCard key={r.slug} l={l} a={r} location="related" />)}</div>
                  </>
                )}
                {(types.length > 0 || templates.length > 0) && (
                  <>
                    <h3>{u.diagramGuidesH}</h3>
                    <ul>
                      {types.map((t) => <li key={t.slug}><Link href={localePath(l, diagramTypePath(t.slug))} className="lr-link" data-track="related_article_clicked" data-track-id={`type_${t.slug}`} data-track-cta-location="further_learning">{u.typeLink(t[l].name)}</Link></li>)}
                      {templates.map((t) => {
                        const tt = templateText(t, l);
                        // Template pages are English only; in Spanish the template opens in the studio.
                        const href = l === 'en' ? templatePath(t.id) : studioHref(l, `template=${t.id}`);
                        return <li key={t.id}><Link href={href} className="lr-link" data-track="related_article_clicked" data-track-id={`template_${t.id}`} data-track-cta-location="further_learning">{u.templateLink(tt.name)}</Link> <span className="text-slate-500">· {tt.description}</span></li>;
                      })}
                    </ul>
                  </>
                )}
                <h3>{u.referencesH}</h3>
                <ol className="lr-refs">
                  {a.references.map((r) => (
                    <li key={r.url}>
                      <a href={r.url} rel="noopener" hrefLang="en" className="lr-link">{r.title}</a> <span className="text-slate-500">· {r.publisher}</span>
                      <ExternalLink size={12} className="ml-1 inline text-slate-400" aria-hidden />
                    </li>
                  ))}
                </ol>
              </section>
            </div>

            <nav className="mt-12 grid max-w-3xl gap-4 border-t border-slate-200 pt-8 sm:grid-cols-2" aria-label={u.moreGuides}>
              {prev ? (
                <Link href={learnPath(l, prev.slug)} className="rounded-xl border border-slate-200 p-4 hover:border-indigo-300" data-track="related_article_clicked" data-track-id={`prev_${prev.slug}`} data-track-cta-location="prev_next">
                  <span className="flex items-center gap-1 text-[12.5px] text-slate-500"><ArrowLeft size={13} aria-hidden /> {u.prev}</span>
                  <span className="mt-1 block font-semibold">{shortTitle(prev)}</span>
                </Link>
              ) : <span />}
              {next && (
                <Link href={learnPath(l, next.slug)} className="rounded-xl border border-slate-200 p-4 text-right hover:border-indigo-300" data-track="related_article_clicked" data-track-id={`next_${next.slug}`} data-track-cta-location="prev_next">
                  <span className="flex items-center justify-end gap-1 text-[12.5px] text-slate-500">{u.next} <ArrowRight size={13} aria-hidden /></span>
                  <span className="mt-1 block font-semibold">{shortTitle(next)}</span>
                </Link>
              )}
            </nav>
          </article>

          <aside className="hidden lg:block" aria-label={u.toc}>
            <div className="sticky top-24">
              <p className="text-[12px] font-semibold uppercase tracking-wider text-slate-500">{u.onThisPage}</p>
              <TocList items={toc} slug={a.slug} />
              <Link href={first?.href ?? studioHref(l)} rel="nofollow" className="mt-6 flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 p-3 text-[13px] font-medium text-indigo-700 hover:bg-indigo-100" data-track="article_cta_clicked" data-track-id="sidebar_open_editor" data-track-cta-location="toc_sidebar">
                <Pencil size={14} aria-hidden /> {u.sidebarCta}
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

export { learnSlugs } from '../../learn';
