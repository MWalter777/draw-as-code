import type { Article, Block, Category } from './types';
import { CATEGORIES, TOPIC_MIN_ARTICLES } from './categories';
import { kafkaExplained } from './articles/kafka-explained';
import { microservicesExplained } from './articles/microservices-architecture-explained';
import { eventDrivenExplained } from './articles/event-driven-architecture-explained';

export type { Article, Block, Category, Section, Reference, Difficulty } from './types';
export { CATEGORIES } from './categories';

/** Every article, in hub order. Add new ones here. */
export const ALL_ARTICLES: Article[] = [kafkaExplained, microservicesExplained, eventDrivenExplained];

export const LEARN_PATH = '/learn';
export const learnPath = (slug: string) => `${LEARN_PATH}/${slug}`;

/** Drafts are visible only in `next dev`, so writers can preview them; never in a production build. */
const showDrafts = () => process.env.NODE_ENV === 'development';

export const publishedArticles = (): Article[] => ALL_ARTICLES.filter((a) => a.status === 'published' || showDrafts());

export const articleBySlug = (slug: string): Article | undefined => publishedArticles().find((a) => a.slug === slug);

export const categoryBySlug = (slug: string): Category | undefined => CATEGORIES.find((c) => c.slug === slug);

export const articlesInCategory = (slug: string): Article[] =>
  publishedArticles().filter((a) => a.category === slug || a.alsoIn?.includes(slug));

/** Topic pages with too few articles are served noindex and kept out of the sitemap. */
export const isTopicIndexable = (slug: string) => articlesInCategory(slug).length >= TOPIC_MIN_ARTICLES;

/** Previous/next inside the hub order (published only). */
export function neighbours(slug: string): { prev?: Article; next?: Article } {
  const list = publishedArticles();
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

/** Compact entries for the hub's client-side search (no full text: titles, summary, tags, headings). */
export const searchIndex = () => publishedArticles().map((a) => ({
  slug: a.slug,
  title: a.title,
  summary: a.summary,
  category: a.category,
  text: [a.title, a.summary, a.tags.join(' '), a.keywords.primary, ...a.keywords.secondary, ...a.sections.map((s) => s.title)].join(' ').toLowerCase(),
}));
export type SearchEntry = ReturnType<typeof searchIndex>[number];

/** Every /learn/<slug> the build generates: published articles and topics (one URL namespace). */
export const learnSlugs = () => [...publishedArticles().map((a) => a.slug), ...CATEGORIES.map((c) => c.slug)];

/** Sitemap paths: the hub, indexable topics and published (non-draft) articles. */
export const learnSitemapPaths = () => [
  LEARN_PATH,
  ...CATEGORIES.filter((c) => isTopicIndexable(c.slug)).map((c) => learnPath(c.slug)),
  ...ALL_ARTICLES.filter((a) => a.status === 'published').map((a) => learnPath(a.slug)),
];
