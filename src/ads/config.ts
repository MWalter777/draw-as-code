/**
 * Opt-in ads. Nothing loads unless the visitor turns on "Show ads to support the project"
 * (off by default). Pick ONE network in `.env.local` / your host's environment:
 *
 *   NEXT_PUBLIC_ADS_PROVIDER=ethicalads          # privacy-friendly, no cookies, dev audience
 *   NEXT_PUBLIC_ETHICALADS_PUBLISHER=your-publisher-id
 *
 *   NEXT_PUBLIC_ADS_PROVIDER=carbon              # Carbon Ads (BuySellAds), dev/design audience
 *   NEXT_PUBLIC_CARBON_SERVE=CXXXXXXX
 *   NEXT_PUBLIC_CARBON_PLACEMENT=yoursitecom
 *
 *   NEXT_PUBLIC_ADS_PROVIDER=adsense             # Google AdSense (uses cookies)
 *   NEXT_PUBLIC_ADSENSE_CLIENT=ca-pub-0000000000000000
 *   NEXT_PUBLIC_ADSENSE_SLOT=0000000000
 *
 * Until a network is configured, turning ads on shows a placeholder box. The Content Security
 * Policy (next.config.ts) only allows the configured network's domains.
 */

export type AdsProvider = 'ethicalads' | 'carbon' | 'adsense';

export type AdsConfig =
  | { provider: 'ethicalads'; publisher: string }
  | { provider: 'carbon'; serve: string; placement: string }
  | { provider: 'adsense'; client: string; slot: string };

export interface AdsEnv {
  provider?: string;
  ethicaladsPublisher?: string;
  carbonServe?: string;
  carbonPlacement?: string;
  adsenseClient?: string;
  adsenseSlot?: string;
}

// Next.js only inlines NEXT_PUBLIC_* variables written out literally like this.
export const ADS_ENV: AdsEnv = {
  provider: process.env.NEXT_PUBLIC_ADS_PROVIDER,
  ethicaladsPublisher: process.env.NEXT_PUBLIC_ETHICALADS_PUBLISHER,
  carbonServe: process.env.NEXT_PUBLIC_CARBON_SERVE,
  carbonPlacement: process.env.NEXT_PUBLIC_CARBON_PLACEMENT,
  adsenseClient: process.env.NEXT_PUBLIC_ADSENSE_CLIENT,
  adsenseSlot: process.env.NEXT_PUBLIC_ADSENSE_SLOT,
};

// IDs end up in script URLs and attributes, so only the shapes each network really uses pass.
const ok = (v: string | undefined, re: RegExp) => (v && re.test(v.trim()) ? v.trim() : undefined);

/** The configured network, or undefined (placeholder) when it is missing or malformed. */
export function adsConfig(env: AdsEnv = ADS_ENV): AdsConfig | undefined {
  switch (env.provider?.trim().toLowerCase()) {
    case 'ethicalads': {
      const publisher = ok(env.ethicaladsPublisher, /^[a-z0-9][a-z0-9-]{1,63}$/i);
      return publisher ? { provider: 'ethicalads', publisher } : undefined;
    }
    case 'carbon': {
      const serve = ok(env.carbonServe, /^[A-Z0-9]{4,20}$/i);
      const placement = ok(env.carbonPlacement, /^[a-z0-9_.-]{2,64}$/i);
      return serve && placement ? { provider: 'carbon', serve, placement } : undefined;
    }
    case 'adsense': {
      const client = adsenseClient(env);
      const slot = ok(env.adsenseSlot, /^\d{5,20}$/);
      return client && slot ? { provider: 'adsense', client, slot } : undefined;
    }
    default:
      return undefined;
  }
}

/**
 * The AdSense publisher ID on its own (no slot needed). Site verification (meta tag + ads.txt)
 * must work before approval, and the ad slot only exists after approval.
 */
export function adsenseClient(env: AdsEnv = ADS_ENV): string | undefined {
  if (env.provider?.trim().toLowerCase() !== 'adsense') return undefined;
  return ok(env.adsenseClient, /^ca-pub-\d{10,20}$/);
}

/** Extra Content-Security-Policy sources each network needs (used by next.config.ts). */
export const ADS_CSP: Record<AdsProvider, { script: string[]; img: string[]; connect: string[]; frame: string[] }> = {
  ethicalads: {
    script: ['https://media.ethicalads.io'],
    img: ['https://media.ethicalads.io', 'https://server.ethicalads.io'],
    connect: ['https://server.ethicalads.io'],
    frame: [],
  },
  carbon: {
    script: ['https://cdn.carbonads.com', 'https://srv.carbonads.net'],
    img: ['https://*.carbonads.net', 'https://*.carbonads.com', 'https://*.buysellads.net', 'https://*.buysellads.com'],
    connect: ['https://srv.carbonads.net'],
    frame: [],
  },
  adsense: {
    script: ['https://pagead2.googlesyndication.com', 'https://*.googlesyndication.com', 'https://*.google.com', 'https://*.gstatic.com', 'https://*.adtrafficquality.google'],
    img: ['https://*.googlesyndication.com', 'https://*.doubleclick.net', 'https://*.google.com', 'https://*.gstatic.com', 'https://*.adtrafficquality.google'],
    connect: ['https://*.googlesyndication.com', 'https://*.doubleclick.net', 'https://*.google.com', 'https://*.adtrafficquality.google'],
    frame: ['https://*.googlesyndication.com', 'https://*.doubleclick.net', 'https://*.google.com'],
  },
};

/** The provider whose domains the CSP should allow (only when fully configured). */
export const cspProvider = (env: AdsEnv = ADS_ENV): AdsProvider | undefined => adsConfig(env)?.provider;
