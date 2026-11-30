/**
 * Google Analytics 4, with Google's Consent Mode v2 (Google's recommended setup).
 *
 *   NEXT_PUBLIC_GA_ID=G-XXXXXXXXXX       (Admin → Data streams → your web stream → Measurement ID)
 *
 * Nothing loads while it is unset. When set, gtag.js loads with every storage type DENIED, so
 * Google only receives cookieless pings (used for its modelling) and no cookie is written. If the
 * visitor clicks "Allow cookies" on the banner, analytics_storage is granted: full reports, return
 * visits. Ad-related consent is never granted from here.
 *
 * Vercel Web Analytics (cookieless, no banner) runs alongside it; see components/Analytics.tsx.
 */

export const GA_ID_RAW = process.env.NEXT_PUBLIC_GA_ID;

/** Only real GA4 measurement IDs pass, since the value ends up in a script URL. */
export function gaId(raw: string | undefined = GA_ID_RAW): string | undefined {
  const v = raw?.trim();
  return v && /^G-[A-Z0-9]{4,16}$/.test(v) ? v : undefined;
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
}

/** Sends a GA event; a no-op when analytics isn't configured. Never pass personal data. */
export function track(name: string, params: Record<string, string | number | boolean> = {}) {
  gtag()?.('event', name, params);
}

/** The inline bootstrap: consent defaults first, then config. `granted` comes from a saved choice. */
export function bootstrapScript(id: string): string {
  return `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}
var c=null;try{c=localStorage.getItem(${JSON.stringify(CONSENT_KEY)});}catch(e){}
gtag('consent','default',{analytics_storage:c==='granted'?'granted':'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
gtag('js',new Date());gtag('config',${JSON.stringify(id)});`;
}

/** Content-Security-Policy sources GA4 needs (used by next.config.ts). */
export const GA_CSP = {
  script: ['https://www.googletagmanager.com'],
  img: ['https://www.googletagmanager.com', 'https://*.google-analytics.com', 'https://*.analytics.google.com'],
  connect: ['https://*.google-analytics.com', 'https://*.analytics.google.com', 'https://www.googletagmanager.com'],
};
