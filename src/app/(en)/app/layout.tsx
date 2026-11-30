import type { Metadata } from 'next';
import { absoluteUrl } from '../../../seo/site';

// The studio is a client-only editor with no readable content in its HTML, and its
// ?template= / ?new= variants would be near-duplicates. Search engines get the landing page
// and the /templates pages instead; links from here are still followed.
export const metadata: Metadata = {
  title: 'Studio',
  description: 'The draw-as-code editor: draw architecture diagrams on a canvas or as code and animate their data flows.',
  alternates: { canonical: absoluteUrl('/app') },
  robots: { index: false, follow: true },
};

export default function StudioLayout({ children }: { children: React.ReactNode }) {
  return children;
}
