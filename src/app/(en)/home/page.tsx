import { LandingPage, landingMetadata } from '../../../components/landing/LandingPage';

export const metadata = landingMetadata('en');
export const dynamic = 'force-static';

export default function Page() {
  return <LandingPage locale="en" />;
}
