import { LegalPage, legalMetadata } from '../../../components/landing/LegalPage';

export const metadata = legalMetadata('terms', 'en');
export const dynamic = 'force-static';

export default function Page() {
  return <LegalPage kind="terms" locale="en" />;
}
