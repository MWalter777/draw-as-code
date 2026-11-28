/**
 * Platform-neutral i18n core, shared by the web app and the React Native app.
 * No React, DOM or storage here: each platform keeps the chosen locale itself and
 * calls `setContentLocale()` so shared renderers (SVG subtitles, docs) follow it.
 */
import { en, type MessageKey } from './en';
import { es } from './es';
import type { GroupKind, NodeKind } from '../model/types';
import { CATEGORY_META, GROUP_BY_KIND, SHAPE_BY_KIND, type Category } from '../library/shapes';
import { GROUP_DOCS, SHAPE_DOCS, type ShapeDoc } from '../library/shape-docs';
import type { Template, TemplateCategory } from '../library/templates';
import { CATEGORY_TITLES_ES, GROUP_DOCS_ES, GROUP_TITLES_ES, SHAPE_DOCS_ES, SHAPE_TITLES_ES, TEMPLATES_ES, TEMPLATE_CATEGORIES_ES } from './content-es';

export type { MessageKey };
export type Locale = 'en' | 'es';

export const LOCALES: { id: Locale; name: string; flag: string }[] = [
  { id: 'en', name: 'English', flag: 'EN' },
  { id: 'es', name: 'Español', flag: 'ES' },
];

const DICTS: Record<Locale, Record<MessageKey, string>> = { en, es };

export function isLocale(x: unknown): x is Locale {
  return typeof x === 'string' && LOCALES.some((l) => l.id === x);
}

/** Picks the best supported locale from a list of BCP-47 tags (e.g. navigator.languages). */
export function detectLocale(tags: readonly (string | undefined | null)[]): Locale {
  for (const tag of tags) {
    const base = tag?.toLowerCase().split(/[-_]/)[0];
    if (isLocale(base)) return base;
  }
  return 'en';
}

export type Vars = Record<string, string | number>;

export function translate(locale: Locale, key: MessageKey, vars?: Vars): string {
  const s = DICTS[locale]?.[key] ?? en[key] ?? key;
  return vars ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : s;
}

/* ---------- content locale (used by shared renderers) ---------- */

let current: Locale = 'en';
export function setContentLocale(l: Locale) { current = l; }
export function contentLocale(): Locale { return current; }

/** Translate with the current content locale (for non-React code). */
export function tr(key: MessageKey, vars?: Vars): string { return translate(current, key, vars); }

export function shapeTitle(kind: NodeKind, locale: Locale = current): string {
  if (locale === 'es') return SHAPE_TITLES_ES[kind] ?? SHAPE_BY_KIND.get(kind)?.title ?? kind;
  return SHAPE_BY_KIND.get(kind)?.title ?? kind;
}

export function shapeDoc(kind: NodeKind, locale: Locale = current): ShapeDoc {
  if (locale === 'es') return SHAPE_DOCS_ES[kind] ?? SHAPE_DOCS[kind] ?? SHAPE_DOCS.box;
  return SHAPE_DOCS[kind] ?? SHAPE_DOCS.box;
}

export function groupTitle(kind: GroupKind, locale: Locale = current): string {
  if (locale === 'es') return GROUP_TITLES_ES[kind] ?? GROUP_BY_KIND.get(kind)?.title ?? kind;
  return GROUP_BY_KIND.get(kind)?.title ?? kind;
}

export function groupDoc(kind: GroupKind, locale: Locale = current): { what: string; use: string } {
  return (locale === 'es' ? GROUP_DOCS_ES[kind] : undefined) ?? GROUP_DOCS[kind];
}

export function categoryTitle(c: Category, locale: Locale = current): string {
  return locale === 'es' ? CATEGORY_TITLES_ES[c] : CATEGORY_META[c].title;
}

export function templateCategoryTitle(c: TemplateCategory | 'All', locale: Locale = current): string {
  if (c === 'All') return translate(locale, 'lib.all');
  return locale === 'es' ? TEMPLATE_CATEGORIES_ES[c] : c;
}

export function templateText(t: Pick<Template, 'id' | 'name' | 'description'>, locale: Locale = current): { name: string; description: string } {
  return (locale === 'es' ? TEMPLATES_ES[t.id] : undefined) ?? { name: t.name, description: t.description };
}

/** Runs a synchronous render with another content locale (e.g. server-rendering the Spanish landing page). */
export function withContentLocale<T>(l: Locale, fn: () => T): T {
  const prev = current;
  current = l;
  try { return fn(); } finally { current = prev; }
}
