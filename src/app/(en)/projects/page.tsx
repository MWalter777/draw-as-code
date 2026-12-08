import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cloudEnabled } from '@/cloud/config';
import { SitePage } from '@/components/site/SiteChrome';
import { MyProjectsPage } from '@/components/cloud/MyProjectsPage';

export const metadata: Metadata = { title: 'My workspace', robots: { index: false, follow: false } };

/** Signed-in overview: projects, diagrams, reports and teams. Not indexed; 404 without cloud storage. */
export default function ProjectsPage() {
  if (!cloudEnabled()) notFound();
  return <SitePage current="workspace"><MyProjectsPage /></SitePage>;
}
