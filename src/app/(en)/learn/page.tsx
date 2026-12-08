import { LearnHub, learnHubMetadata } from '../../../components/learn/LearnPages';

export const dynamic = 'force-static';
export const metadata = learnHubMetadata();

export default function Page() {
  return <LearnHub />;
}
