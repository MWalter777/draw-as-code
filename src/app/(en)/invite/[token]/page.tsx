import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cloudEnabled } from '@/cloud/config';
import { InviteClient } from '@/components/cloud/InviteClient';

export const metadata: Metadata = { title: 'Invitation', robots: { index: false, follow: false }, referrer: 'no-referrer' };

/** Landing page of an invitation link. The secret stays in the URL path; it is never logged or sent to analytics. */
export default async function InvitePage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ kind?: string }> }) {
  const { token } = await params;
  const { kind } = await searchParams;
  if (!cloudEnabled() || !/^[A-Za-z0-9_-]{20,100}$/.test(token)) notFound();
  return <InviteClient token={token} kind={kind === 'report' ? 'report' : 'project'} />;
}
