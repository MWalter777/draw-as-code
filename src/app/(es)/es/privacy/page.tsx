import { LegalPage, legalMetadata } from '../../../../components/landing/LegalPage';

export const metadata = legalMetadata('privacy', 'es');
export const dynamic = 'force-static';

export default function Page() {
  return <LegalPage kind="privacy" locale="es" />;
}
