import { LegalPage, legalMetadata } from '../../../../components/landing/LegalPage';

export const metadata = legalMetadata('terms', 'es');
export const dynamic = 'force-static';

export default function Page() {
  return <LegalPage kind="terms" locale="es" />;
}
