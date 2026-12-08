import type { MetadataRoute } from 'next';
import { TEMPLATES } from '../library/templates';
import { LOCALES } from '../i18n';
import { absoluteUrl, localePath } from '../seo/site';
import { templatePath } from '../seo/templates';
import { DIAGRAM_TYPES, DIAGRAMS_PATH, diagramTypePath } from '../i18n/diagramTypes';
import { learnSitemapEntries } from '../learn';

/**
 * Every indexable page, with absolute canonical URLs. The studio (/app) is left out on purpose
 * (noindex). No lastModified: there is no reliable per-page change date, and a build timestamp
 * on every URL would be misleading.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const localized = (path: string): MetadataRoute.Sitemap =>
    LOCALES.map((l) => ({
      url: absoluteUrl(localePath(l.id, path)),
      alternates: { languages: Object.fromEntries(LOCALES.map((x) => [x.id, absoluteUrl(localePath(x.id, path))])) },
    }));
  return [
    ...localized('/home'),
    ...localized('/diagram-as-code'),
    ...localized(DIAGRAMS_PATH),
    ...DIAGRAM_TYPES.flatMap((t) => localized(diagramTypePath(t.slug))),
    { url: absoluteUrl('/templates') },
    ...TEMPLATES.map((t) => ({ url: absoluteUrl(templatePath(t.id)) })),
    // Learning hub: each page in the languages it exists in, with hreflang when there are two.
    ...learnSitemapEntries().flatMap((e) => (e.locales.length === LOCALES.length
      ? localized(e.path)
      : e.locales.map((l) => ({ url: absoluteUrl(localePath(l, e.path)) })))),
    ...localized('/privacy'),
    ...localized('/terms'),
    ...localized('/about'),
  ];
}
