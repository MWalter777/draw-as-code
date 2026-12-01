import type { Metadata } from 'next';
import { NotFoundView } from '../../../components/errors/NotFoundView';

export const metadata: Metadata = { title: 'Página no encontrada', robots: { index: false, follow: true } };

/** notFound() inside this language's pages (for example an unknown /templates/<id>). */
export default function NotFound() {
  return <NotFoundView locale="es" />;
}
