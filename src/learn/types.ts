/**
 * Content model of the learning hub (/learn). Articles are plain TypeScript data, so they are
 * type-checked, reviewed in pull requests and need no CMS. Inline text supports `code`,
 * **bold** and [links](/path) (see components/learn/Rich.tsx).
 */

export type Difficulty = 'beginner' | 'intermediate' | 'advanced';

export type Block =
  | { type: 'p'; text: string }
  | { type: 'h3'; text: string }
  | { type: 'list'; items: string[]; ordered?: boolean }
  /**
   * A live diagram drawn by the app from DSL. `explain` is the accessible text version: what
   * the picture shows, readable without the image (screen readers, crawlers, no-JS).
   */
  | { type: 'diagram'; id: string; title: string; dsl: string; explain: string; direction?: 'LR' | 'TB' }
  | { type: 'callout'; tone: 'note' | 'tip' | 'warning'; title: string; text: string }
  | { type: 'code'; lang: string; code: string; caption?: string }
  | { type: 'table'; caption: string; head: string[]; rows: string[][] }
  | { type: 'exercise'; question: string; answer: string };

export interface Section {
  /** Stable anchor (#id), used by the table of contents and analytics. */
  id: string;
  title: string;
  blocks: Block[];
}

export interface Reference { title: string; publisher: string; url: string }

export interface Article {
  slug: string;
  /** Drafts are only served by the dev server: never routed, listed or put in the sitemap in production. */
  status: 'published' | 'draft';
  /** The H1. */
  title: string;
  /** <title> without the site suffix; keep it under ~60 characters. */
  seoTitle: string;
  /** Meta description, ~140-160 characters. */
  description: string;
  /** One or two sentences shown under the H1 and on cards. */
  summary: string;
  category: string;
  /** Other topic pages that list this article. */
  alsoIn?: string[];
  tags: string[];
  difficulty: Difficulty;
  /** ISO dates. Only change `updated` when the content really changes. */
  published: string;
  updated: string;
  /** Search intent this page is written for (editorial; not rendered as keywords meta). */
  keywords: { primary: string; secondary: string[]; intent: string };
  sections: Section[];
  /** Related articles (slugs); unpublished ones are skipped when rendering. */
  related: string[];
  /** /diagrams/<slug> pages and templates that go deeper on the same subject. */
  diagramTypes: string[];
  templates: string[];
  references: Reference[];
}

export interface Category {
  slug: string;
  name: string;
  /** <title> of the topic page. */
  seoTitle: string;
  description: string;
  /** Introduction paragraphs of the topic page (real content, not a list of links). */
  intro: string[];
  /** Key ideas of the topic, as short bullet points. */
  concepts: string[];
}
