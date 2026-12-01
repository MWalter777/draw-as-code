'use client';
import './globals.css';
import { RouteErrorView } from '../components/errors/RouteErrorView';

/**
 * Last resort: an error in a root layout itself. It replaces the whole document, so it brings
 * its own <html> and <body>.
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const es = typeof location !== 'undefined' && /^\/es(\/|$)/.test(location.pathname);
  return (
    <html lang={es ? 'es' : 'en'}>
      <body>
        <RouteErrorView error={error} reset={reset} locale={es ? 'es' : 'en'} />
      </body>
    </html>
  );
}
