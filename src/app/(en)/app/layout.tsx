import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Studio · draw-as-code' };

export default function StudioLayout({ children }: { children: React.ReactNode }) {
  return children;
}
