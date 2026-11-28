'use client';

import dynamic from 'next/dynamic';

// The editor is entirely client-side (canvas, IndexedDB, WebCodecs), so skip SSR.
const Studio = dynamic(() => import('../../components/Studio').then((m) => m.Studio), {
  ssr: false,
  loading: () => (
    <div style={{ display: 'grid', placeItems: 'center', height: '100vh', fontFamily: 'system-ui', color: '#64748b' }}>Loading studio…</div>
  ),
});

export default function Page() {
  return <Studio />;
}
