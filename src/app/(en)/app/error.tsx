'use client';
import { RouteErrorView } from '../../../components/errors/RouteErrorView';
import { isLocale } from '../../../i18n';

/** Error boundary for the studio: offers a blank diagram in case a saved one causes the crash. */
export default function StudioError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  let saved: string | null = null;
  try { saved = typeof window === 'undefined' ? null : new URLSearchParams(location.search).get('lang') ?? localStorage.getItem('dac:lang'); } catch { /* storage blocked */ }
  return <RouteErrorView error={error} reset={reset} locale={isLocale(saved) ? saved : 'en'} studio />;
}
