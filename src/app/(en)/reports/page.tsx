import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cloudEnabled } from '@/cloud/config';
import { SitePage } from '@/components/site/SiteChrome';
import { ReportsHome } from '@/components/reports/ReportsHome';

export const metadata: Metadata = { title: 'Reports', robots: { index: false, follow: false } };

/** The signed-in person's reports and the report templates. Not indexed; 404 without cloud storage. */
export default function Page() {
  if (!cloudEnabled()) notFound();
  return <SitePage current="reports"><ReportsHome /></SitePage>;
}
