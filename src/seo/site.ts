import type { Metadata } from 'next';
import { LOCALES, type Locale } from '../i18n';

/**
 * Site-wide SEO constants and helpers. Every indexable page builds its canonical URL and
 * language alternates here, so they always point at the production domain (never a
 * vercel.app alias or a preview deployment) and stay reciprocal between languages.
 */

export const SITE_NAME = 'draw-as-code';

/** The public origin. Override with NEXT_PUBLIC_SITE_URL (no trailing slash) for another domain. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://drawascode.com').replace(/\/+$/, '');

/** Absolute URL for a site path ('/' → the bare origin with a trailing slash). */
export const absoluteUrl = (path = '/') => `${SITE_URL}${path === '/' ? '/' : path.startsWith('/') ? path : `/${path}`}`;

/** Path prefix of each locale: English lives at the root, others under /<locale>. */
export const localePath = (l: Locale, path = '/') => {
  const p = path === '/' ? '' : path;
  return l === 'en' ? p || '/' : `/${l}${p}`;
};

/** The landing page. "/" itself redirects guests here and shows the studio to signed-in users. */
export const HOME_PATH = '/home';
export const homePath = (l: Locale) => localePath(l, HOME_PATH);

/**
 * Canonical + hreflang for a page that exists in every locale.
 * `path` is the English path ('/', '/privacy'); x-default points at English.
 */
export function localizedAlternates(locale: Locale, path = '/'): Metadata['alternates'] {
  const languages: Record<string, string> = Object.fromEntries(LOCALES.map((l) => [l.id, absoluteUrl(localePath(l.id, path))]));
  languages['x-default'] = absoluteUrl(localePath('en', path));
  return { canonical: absoluteUrl(localePath(locale, path)), languages };
}

/** Open Graph fields every page shares (merged shallowly by Next, so pages spread this in). */
export const ogBase = (locale: Locale, path: string) => ({
  siteName: SITE_NAME,
  type: 'website' as const,
  locale: locale === 'es' ? 'es_ES' : 'en_US',
  url: absoluteUrl(path),
});

/** Serializes JSON-LD safely for an inline <script> (no `</script>` breakout). */
export const jsonLd = (data: unknown) => JSON.stringify(data).replace(/</g, '\\u003c');

/** Robots policy: only the production deployment is indexable. */
export const isIndexableDeployment = () => !process.env.VERCEL_ENV || process.env.VERCEL_ENV === 'production';
