import type { NextConfig } from 'next';
import { GA_CSP, googleTag } from './src/analytics/ga';

const isDev = process.env.NODE_ENV !== 'production';

/**
 * Content Security Policy. The browser only talks to this app's own origin (plus Google tag
 * domains when analytics is configured, and Supabase Auth when cloud storage is configured). The website shows no ads (Vercel does not allow them):
 * AI providers and GitHub are called from the server routes, never from the page.
 * 'unsafe-inline' is needed by Next.js' inline bootstrap scripts and styled SVG;
 * 'unsafe-eval' only in development (React Refresh).
 */
const ga = googleTag();
const gaSrc = (k: 'script' | 'img' | 'connect') => (ga ? ' ' + GA_CSP[k].join(' ') : '');
// Cloud storage: the browser talks to Supabase Auth to refresh the session (data goes through /api/cloud).
const supabase = (() => {
  try { return process.env.NEXT_PUBLIC_SUPABASE_URL ? ' ' + new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin : ''; } catch { return ''; }
})();

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}${gaSrc('script')}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob:${gaSrc('img')}`,
  "font-src 'self' data:",
  `connect-src 'self' data: blob:${isDev ? ' ws: wss:' : ''}${gaSrc('connect')}${supabase}`,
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
