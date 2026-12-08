import { LearnHub, learnHubMetadata } from '../../../../components/learn/LearnPages';

export const metadata = learnHubMetadata('es');
export const dynamic = 'force-static';

export default function Page() {
  return <LearnHub l="es" />;
}
