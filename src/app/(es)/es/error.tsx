'use client';
import { RouteErrorView } from '../../../components/errors/RouteErrorView';

/** Error boundary for the Spanish pages: an unexpected error shows this page instead of a blank screen. */
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <RouteErrorView error={error} reset={reset} locale="es" />;
}
