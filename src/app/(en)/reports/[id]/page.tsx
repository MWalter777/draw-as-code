import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cloudEnabled } from '@/cloud/config';
import { SitePage } from '@/components/site/SiteChrome';
import { ReportPage } from '@/components/reports/ReportPage';

// User content: never indexed, never cached between visitors.
export const metadata: Metadata = { title: 'Report', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A report (document page with diagrams). Its content is loaded by the client with the visitor's session. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!cloudEnabled() || !UUID.test(id)) notFound();
  return <SitePage><ReportPage id={id.toLowerCase()} /></SitePage>;
}
