import type { Metadata } from 'next';
import './globals.css';
import { NotFoundView } from '../components/errors/NotFoundView';
import { rootViewport } from './root';
import { SITE_NAME, SITE_URL } from '../seo/site';

/**
 * Addresses that match no page at all. With two root layouts (one per <html lang>) Next.js
 * needs this file to render a 404 with its own <html> (experimental.globalNotFound).
 */
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: `Page not found · ${SITE_NAME}`,
  robots: { index: false, follow: true },
};
export const viewport = rootViewport;

export default function GlobalNotFound() {
  return (
    <html lang="en">
      <body>
        <NotFoundView locale="en" offerSpanish />
      </body>
    </html>
  );
}
