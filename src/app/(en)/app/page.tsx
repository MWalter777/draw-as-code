'use client';

import dynamic from 'next/dynamic';
import { StudioLoading } from '../../../components/StudioLoading';

// The editor is entirely client-side (canvas, IndexedDB, WebCodecs), so skip SSR.
const Studio = dynamic(() => import('../../../components/Studio').then((m) => m.Studio), {
  ssr: false,
  loading: () => <StudioLoading />,
});

export default function Page() {
  return <Studio />;
}
