import type { Metadata, Viewport } from 'next';
import '@xyflow/react/dist/style.css';
import './globals.css';
import { Analytics } from '../components/Analytics';
import { adsenseClient } from '../ads/config';
import { SITE_NAME, SITE_URL } from '../seo/site';
import type { Locale } from '../i18n';

/**
 * Shared by the two root layouts: app/(en)/layout.tsx and app/(es)/es/layout.tsx.
 * Two root layouts let each language be served with its own <html lang>, which search
 * engines and screen readers read before any script runs.
 */

const adsense = adsenseClient();

export const rootMetadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_NAME, template: `%s · ${SITE_NAME}` },
  description: 'Animated technical diagrams — draw visually or as code, watch data flow, export anywhere.',
  applicationName: SITE_NAME,
  // Large previews when a link is shared; the image comes from opengraph-image.tsx.
  twitter: { card: 'summary_large_image' },
  // AdSense checks this tag to verify the site (only when AdSense is the configured network).
  ...(adsense ? { other: { 'google-adsense-account': adsense } } : {}),
};

export const rootViewport: Viewport = { themeColor: '#6366f1' };

export function RootDocument({ lang, children }: { lang: Locale; children: React.ReactNode }) {
  return (
    <html lang={lang} suppressHydrationWarning>
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
