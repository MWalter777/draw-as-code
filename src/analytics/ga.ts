/**
 * Google Tag Manager or Google Analytics 4, with Google's Consent Mode v2.
 *
 *   NEXT_PUBLIC_GTM_ID=GTM-XXXXXXX       (Tag Manager container; add a "Google tag" with your G- ID inside it)
 *   NEXT_PUBLIC_GA_ID=G-XXXXXXXXXX       (or GA4 directly, without Tag Manager)
 *
 * If both are set, Tag Manager wins (configure GA4 inside the container). Nothing loads while
 * neither is set. When set, gtag.js loads with every storage type DENIED, so
 * Google only receives cookieless pings (used for its modelling) and no cookie is written. If the
 * visitor clicks "Allow cookies" on the banner, analytics_storage is granted: full reports, return
 * visits. Ad-related consent is never granted from here.
 *
 * Vercel Web Analytics (cookieless, no banner) runs alongside it; see components/Analytics.tsx.
 * Page views are sent by the app (first load and every client-side navigation, see components/Analytics.tsx),
 * so the GA4 config must not send its own: send_page_view is off here, and in GTM the Google
 * tag's "Send a page view event" option must be off (plan/docs/gtm-configuration.md).
 */

import { setSink, trackEvent } from './events';

export const GA_ID_RAW = process.env.NEXT_PUBLIC_GA_ID;
export const GTM_ID_RAW = process.env.NEXT_PUBLIC_GTM_ID;

/** Only real GA4 measurement IDs pass, since the value ends up in a script URL. */
export function gaId(raw: string | undefined = GA_ID_RAW): string | undefined {
  const v = raw?.trim();
  return v && /^G-[A-Z0-9]{4,16}$/.test(v) ? v : undefined;
}

/** Only real Tag Manager container IDs pass (the value ends up in a script URL). */
export function gtmId(raw: string | undefined = GTM_ID_RAW): string | undefined {
  const v = raw?.trim();
  return v && /^GTM-[A-Z0-9]{4,12}$/.test(v) ? v : undefined;
}

/** What to load: Tag Manager if configured, else GA4, else nothing. */
export type GoogleTag = { kind: 'gtm'; id: string } | { kind: 'ga'; id: string };
export function googleTag(gtm: string | undefined = GTM_ID_RAW, ga: string | undefined = GA_ID_RAW): GoogleTag | undefined {
  const g = gtmId(gtm);
  if (g) return { kind: 'gtm', id: g };
  const a = gaId(ga);
  return a ? { kind: 'ga', id: a } : undefined;
}

export type Consent = 'granted' | 'denied';
export const CONSENT_KEY = 'dac:analytics';

export function savedConsent(): Consent | null {
  try {
    const v = localStorage.getItem(CONSENT_KEY);
    return v === 'granted' || v === 'denied' ? v : null;
  } catch {
    return null;
  }
}

type Gtag = (...args: unknown[]) => void;
const gtag = (): Gtag | undefined => (typeof window !== 'undefined' ? (window as unknown as { gtag?: Gtag }).gtag : undefined);

export function setConsent(c: Consent) {
  try { localStorage.setItem(CONSENT_KEY, c); } catch { /* not remembered */ }
  gtag()?.('consent', 'update', { analytics_storage: c });
  trackEvent('consent_updated', { status: c });
}

/**
 * Where events go. GA4 only: a gtag event. Otherwise (Tag Manager, or nothing configured): a
 * dataLayer push `{ event, ...params }`, which GTM turns into GA4 events (Custom Event trigger).
 * Without a tag the push is harmless and lets tests and the debug log see every event.
 */
setSink((name, params) => {
  const w = window as unknown as { dataLayer?: unknown[] };
  const tag = googleTag();
  if (tag?.kind === 'ga') { gtag()?.('event', name, params); return 'sent'; }
  (w.dataLayer ??= []).push({ event: name, ...params });
  return tag ? 'sent' : 'no-tag';
});

/** Kept for older call sites: same as trackEvent. */
export const track = trackEvent;

/** The inline bootstrap: consent defaults first (before any tag), then GA4 config or GTM start. */
export function bootstrapScript(tag: GoogleTag): string {
  const consent = `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}
var c=null;try{c=localStorage.getItem(${JSON.stringify(CONSENT_KEY)});}catch(e){}
gtag('consent','default',{analytics_storage:c==='granted'?'granted':'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});`;
  return tag.kind === 'gtm'
    ? `${consent}\ndataLayer.push({'gtm.start':new Date().getTime(),event:'gtm.js'});`
    : `${consent}\ngtag('js',new Date());gtag('config',${JSON.stringify(tag.id)},{send_page_view:false});`;
}

export const tagScriptUrl = (tag: GoogleTag) =>
  tag.kind === 'gtm'
    ? `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(tag.id)}`
    : `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(tag.id)}`;

/** Content-Security-Policy sources GA4 needs (used by next.config.ts). */
export const GA_CSP = {
  script: ['https://www.googletagmanager.com'],
  img: ['https://www.googletagmanager.com', 'https://*.google-analytics.com', 'https://*.analytics.google.com'],
  connect: ['https://*.google-analytics.com', 'https://*.analytics.google.com', 'https://www.googletagmanager.com'],
};
