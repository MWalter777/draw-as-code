import type { Locale } from '../i18n';
import { localePath } from '../seo/site';
import type { Article, ArticleText, Block, Category } from './types';
import { CATEGORIES as BASE_CATEGORIES, TOPIC_MIN_ARTICLES } from './categories';
import { kafkaExplained } from './articles/kafka-explained';
import { microservicesExplained } from './articles/microservices-architecture-explained';
import { eventDrivenExplained } from './articles/event-driven-architecture-explained';
import { kafkaExplainedEs } from './articles/es/kafka-explained';
import { microservicesExplainedEs } from './articles/es/microservices-architecture-explained';
import { eventDrivenExplainedEs } from './articles/es/event-driven-architecture-explained';

export type { Article, ArticleText, Block, Category, Section, Reference, Difficulty } from './types';

/** Every article (English originals), in hub order. Add new ones here. */
export const ALL_ARTICLES: Article[] = [kafkaExplained, microservicesExplained, eventDrivenExplained];

/**
 * Reviewed translations, by slug. An article only appears in a language once its text exists
 * there; nothing is machine-translated at runtime.
 */
export const TRANSLATIONS: Partial<Record<Locale, Record<string, ArticleText>>> = {
  es: {
    'kafka-explained': kafkaExplainedEs,
    'microservices-architecture-explained': microservicesExplainedEs,
    'event-driven-architecture-explained': eventDrivenExplainedEs,
  },
};

export const LEARN_PATH = '/learn';
/** Locale-prefixed path of the hub or of /learn/<slug>. */
export const learnPath = (l: Locale, slug?: string) => localePath(l, slug ? `${LEARN_PATH}/${slug}` : LEARN_PATH);

/** Drafts are visible only in `next dev`, so writers can preview them; never in a production build. */
const showDrafts = () => process.env.NODE_ENV === 'development';

/** The article as shown in a language: shared facts from the original, text from the translation. */
function localized(a: Article, l: Locale): Article | undefined {
  if (l === 'en') return a;
  const t = TRANSLATIONS[l]?.[a.slug];
  return t ? { ...a, ...t } : undefined;
}

export const hasArticle = (l: Locale, slug: string) => !!ALL_ARTICLES.find((a) => a.slug === slug && localized(a, l));

export const publishedArticles = (l: Locale): Article[] =>
  ALL_ARTICLES.filter((a) => a.status === 'published' || showDrafts()).map((a) => localized(a, l)).filter((a): a is Article => !!a);

export const articleBySlug = (l: Locale, slug: string): Article | undefined => publishedArticles(l).find((a) => a.slug === slug);

export const categoriesFor = (l: Locale): Category[] =>
  BASE_CATEGORIES.map((c) => (l === 'es' && c.es ? { ...c, ...c.es } : c));
export const CATEGORIES = BASE_CATEGORIES;

export const categoryBySlug = (l: Locale, slug: string): Category | undefined => categoriesFor(l).find((c) => c.slug === slug);

export const articlesInCategory = (l: Locale, slug: string): Article[] =>
  publishedArticles(l).filter((a) => a.category === slug || a.alsoIn?.includes(slug));

/** Topic pages with too few articles (in that language) are served noindex and kept out of the sitemap. */
export const isTopicIndexable = (l: Locale, slug: string) =>
  ALL_ARTICLES.filter((a) => a.status === 'published' && localized(a, l) && (a.category === slug || a.alsoIn?.includes(slug))).length >= TOPIC_MIN_ARTICLES;

/** Previous/next inside the hub order (published only). */
export function neighbours(l: Locale, slug: string): { prev?: Article; next?: Article } {
  const list = publishedArticles(l);
  const i = list.findIndex((a) => a.slug === slug);
  return { prev: i > 0 ? list[i - 1] : undefined, next: i >= 0 && i < list.length - 1 ? list[i + 1] : undefined };
}

/** Plain text of a block (markup stripped), for word counts and the search index. */
export function blockText(b: Block): string {
  switch (b.type) {
    case 'p': case 'h3': return b.text;
    case 'list': return b.items.join(' ');
    case 'diagram': return `${b.title} ${b.explain}`;
    case 'callout': return `${b.title} ${b.text}`;
    case 'code': return b.caption ?? '';
    case 'table': return [b.caption, ...b.head, ...b.rows.flat()].join(' ');
    case 'exercise': return `${b.question} ${b.answer}`;
  }
}

export const plainText = (s: string) => s.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\*\*|`/g, '');

export function wordCount(a: Article): number {
  const text = a.sections.flatMap((s) => [s.title, ...s.blocks.map(blockText)]).map(plainText).join(' ');
  return text.split(/\s+/).filter(Boolean).length;
}

/** Minutes at ~220 words per minute, plus a little time for each diagram. */
export function readingMinutes(a: Article): number {
  const diagrams = a.sections.flatMap((s) => s.blocks).filter((b) => b.type === 'diagram').length;
  return Math.max(1, Math.round(wordCount(a) / 220 + diagrams * 0.5));
}

export const diagramsOf = (a: Article) =>
  a.sections.flatMap((s) => s.blocks.filter((b): b is Extract<Block, { type: 'diagram' }> => b.type === 'diagram').map((b) => ({ ...b, section: s.id })));

/** Lowercase, without accents, so "categoría" matches "categoria". */
export const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Compact entries for the hub's client-side search (no full text: titles, summary, tags, headings). */
export const searchIndex = (l: Locale) => publishedArticles(l).map((a) => ({
  slug: a.slug,
  href: learnPath(l, a.slug),
  title: a.title,
  summary: a.summary,
  category: a.category,
  text: fold([a.title, a.summary, a.tags.join(' '), a.keywords.primary, ...a.keywords.secondary, ...a.sections.map((s) => s.title)].join(' ')),
}));
export type SearchEntry = ReturnType<typeof searchIndex>[number];

/** Every /learn/<slug> generated for a language: its published articles and all topics (one URL namespace). */
export const learnSlugs = (l: Locale) => [...publishedArticles(l).map((a) => a.slug), ...BASE_CATEGORIES.map((c) => c.slug)];

/**
 * Sitemap paths (English form) with the languages each one exists in: the hub, indexable topics
 * and published (non-draft) articles.
 */
export function learnSitemapEntries(): { path: string; locales: Locale[] }[] {
  const both: Locale[] = ['en', 'es'];
  const inLangs = (ok: (l: Locale) => boolean) => both.filter(ok);
  return [
    { path: LEARN_PATH, locales: both },
    ...BASE_CATEGORIES.map((c) => ({ path: `${LEARN_PATH}/${c.slug}`, locales: inLangs((l) => isTopicIndexable(l, c.slug)) })),
    ...ALL_ARTICLES.filter((a) => a.status === 'published').map((a) => ({ path: `${LEARN_PATH}/${a.slug}`, locales: inLangs((l) => !!localized(a, l)) })),
  ].filter((e) => e.locales.length > 0);
}
