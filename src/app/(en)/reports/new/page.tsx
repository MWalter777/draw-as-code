import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cloudEnabled } from '@/cloud/config';
import { SitePage } from '@/components/site/SiteChrome';
import { NewReportPage } from '@/components/reports/NewReportPage';

export const metadata: Metadata = { title: 'New report', robots: { index: false, follow: false } };

/** Create a report from a template or a blank page. */
export default function Page() {
  if (!cloudEnabled()) notFound();
  return <SitePage current="reports"><NewReportPage /></SitePage>;
}
