import { LearnHub, learnHubMetadata } from '../../../components/learn/LearnPages';

export const dynamic = 'force-static';
export const metadata = learnHubMetadata('en');

export default function Page() {
  return <LearnHub l="en" />;
}
