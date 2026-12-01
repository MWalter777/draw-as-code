import type { NextConfig } from 'next';
import { ADS_CSP, cspProvider } from './src/ads/config';
import { GA_CSP, googleTag } from './src/analytics/ga';

const isDev = process.env.NODE_ENV !== 'production';

/**
 * Content Security Policy. The browser only talks to this app's own origin (plus an ad network,
 * only if one is configured and the visitor opts in):
 * AI providers and GitHub are called from the server routes, never from the page.
 * 'unsafe-inline' is needed by Next.js' inline bootstrap scripts and styled SVG;
 * 'unsafe-eval' only in development (React Refresh).
 */
// Opt-in ads: only the configured network's domains are allowed (none when no network is set).
// The scripts themselves load only after a visitor turns ads on.
const ads = cspProvider();
const ga = googleTag();
const adSrc = (k: 'script' | 'img' | 'connect' | 'frame') =>
  (ads ? ' ' + ADS_CSP[ads][k].join(' ') : '') + (ga && k !== 'frame' ? ' ' + GA_CSP[k].join(' ') : '');

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}${adSrc('script')}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob:${adSrc('img')}`,
  "font-src 'self' data:",
  `connect-src 'self' data: blob:${isDev ? ' ws: wss:' : ''}${adSrc('connect')}`,
  ...(ads && ADS_CSP[ads].frame.length ? [`frame-src${adSrc('frame')}`] : []),
  "media-src 'self' blob: data:",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ['upgrade-insecure-requests']),
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  ...(isDev ? [] : [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' }]),
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  devIndicators: false,
  poweredByHeader: false,
  // A 404 page for addresses outside both root layouts (app/global-not-found.tsx).
  experimental: { globalNotFound: true },
  // Lets the e2e server run alongside your own `npm run dev` without sharing .next/.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
  // The project's default vercel.app alias serves the same pages as drawascode.com; send it to the
  // real domain so search engines see one site. (Preview deployments use other hostnames.)
  async redirects() {
    return [{ source: '/:path*', has: [{ type: 'host', value: 'draw-as-code.vercel.app' }], destination: 'https://drawascode.com/:path*', permanent: true }];
  },
};

export default nextConfig;
