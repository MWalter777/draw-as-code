import { LandingPage, landingMetadata } from '../../../../components/landing/LandingPage';

export const metadata = landingMetadata('es');
export const dynamic = 'force-static';

export default function Page() {
  return <LandingPage locale="es" />;
}
