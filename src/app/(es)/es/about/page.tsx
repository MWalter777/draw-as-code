import { LegalPage, legalMetadata } from '../../../../components/landing/LegalPage';

export const metadata = legalMetadata('about', 'es');
export const dynamic = 'force-static';

export default function Page() {
  return <LegalPage kind="about" locale="es" />;
}
