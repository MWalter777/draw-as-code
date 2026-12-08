import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAdmin } from '@/server/admin';
import { supabaseService } from '@/server/supabase';
import { formatBytes } from '@/cloud/limits';
import { CopyInviteButton, PreviewButton, RemoveButton } from './AdminControls';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Admin', robots: { index: false, follow: false } };

const PER_PAGE = 25;
const TABS = ['overview', 'users', 'projects', 'teams', 'diagrams', 'reports'] as const;
type Tab = (typeof TABS)[number];

const fmt = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' });
const when = (v?: string | null) => (v ? `${fmt.format(new Date(v))} UTC` : '—');

/**
 * Operator dashboard. Only the account whose verified email equals ADMIN_EMAIL gets past the
 * server check below (everyone else gets a 404, so the page's existence is not revealed).
 * Reads use the service role on the server; no secret or token is ever sent to the page,
 * and diagram contents are not shown, only their names and sizes.
 */
export default async function AdminPage({ searchParams }: { searchParams: Promise<{ tab?: string; page?: string }> }) {
  const admin = await requireAdmin();
  if (!admin) notFound();
  const sb = supabaseService();
  if (!sb) return <Frame tab="overview" email={admin.email ?? ''}><p className="text-rose-700">SUPABASE_SERVICE_ROLE_KEY is not set on the server.</p></Frame>;
  const q = await searchParams;
  const tab: Tab = (TABS as readonly string[]).includes(q.tab ?? '') ? (q.tab as Tab) : 'overview';
  const page = Math.max(1, Math.min(10_000, Number.parseInt(q.page ?? '1', 10) || 1));

  let body: React.ReactNode;
  if (tab === 'overview') {
    const [stats, recent] = await Promise.all([sb.rpc('admin_overview'), sb.auth.admin.listUsers({ page: 1, perPage: 50 })]);
    const o = (stats.data ?? {}) as Record<string, number>;
    const latest = [...(recent.data?.users ?? [])].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 10);
    body = (
      <>
        {stats.error && <p className="mb-4 text-rose-700">Could not read statistics.</p>}
        <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            ['Registered users', o.users], ['Projects', o.projects], ['Public projects', o.public_projects],
            ['Private projects', o.private_projects], ['Diagrams', o.diagrams], ['Diagram storage', formatBytes(Number(o.storage_bytes ?? 0))],
            ['Removed users', o.removed_users], ['Removed diagrams', o.removed_diagrams],
          ].map(([label, value]) => (
            <div key={String(label)} className="rounded-xl border border-slate-200 bg-white p-4" data-testid="admin-stat">
              <div className="text-[12px] uppercase tracking-wider text-slate-500">{label}</div>
              <div className="mt-1 text-2xl font-semibold tabular-nums">{value ?? '—'}</div>
            </div>
          ))}
        </div>
        <h2 className="mb-2 text-lg font-semibold">Recent registrations</h2>
        <Table head={['Email', 'Providers', 'Created', 'Last sign-in']} rows={latest.map((u) => [u.email ?? '—', providers(u), when(u.created_at), when(u.last_sign_in_at)])} />
      </>
    );
  } else if (tab === 'users') {
    const { data, error } = await sb.auth.admin.listUsers({ page, perPage: PER_PAGE });
    const users = data?.users ?? [];
    const counts = users.length ? await sb.rpc('admin_user_counts', { p_ids: users.map((u) => u.id) }) : { data: [] };
    const byId = new Map(((counts.data ?? []) as { user_id: string; first_name: string | null; last_name: string | null; projects: number; diagrams: number; deleted_at: string | null }[]).map((c) => [c.user_id, c]));
    body = (
      <>
        {error && <p className="mb-4 text-rose-700">Could not list users.</p>}
        <Table
          head={['User ID', 'Email', 'First name', 'Last name', 'Providers', 'Created', 'Last sign-in', 'Status', 'Projects', 'Diagrams', '']}
          removed={users.map((u) => !!byId.get(u.id)?.deleted_at)}
          rows={users.map((u) => {
            const c = byId.get(u.id);
            const removed = !!c?.deleted_at;
            const status = removed ? `removed ${when(c?.deleted_at)}` : u.banned_until && new Date(u.banned_until) > new Date() ? 'banned' : u.email_confirmed_at ? 'active' : 'email not verified';
            return [<code key="id" className="text-[11px]">{u.id}</code>, u.email ?? '—', c?.first_name ?? '—', c?.last_name ?? '—', providers(u), when(u.created_at), when(u.last_sign_in_at), status, String(c?.projects ?? 0), String(c?.diagrams ?? 0),
              <RemoveButton key="rm" target={{ kind: 'user', id: u.id }} removed={removed} label="Remove user"
                confirmText="Remove this user, their projects, diagrams and team memberships, and block their sign-in?"
                disabledReason={u.id === admin.id ? 'This is your admin account.' : undefined} />];
          })}
        />
        <Pager tab={tab} page={page} hasNext={users.length === PER_PAGE} />
      </>
    );
  } else {
    const fn = tab === 'projects' ? 'admin_projects' : tab === 'teams' ? 'admin_teams' : tab === 'reports' ? 'admin_reports' : 'admin_diagrams';
    const { data, error } = await sb.rpc(fn, { p_limit: PER_PAGE, p_offset: (page - 1) * PER_PAGE });
    const rows = (data ?? []) as Record<string, string | number | boolean | null>[];
    const total = Number(rows[0]?.total ?? 0);
    body = (
      <>
        {error && <p className="mb-4 text-rose-700">Could not read {tab}.</p>}
        {tab === 'projects' ? (
          <Table head={['Project', 'Owner', 'Visibility', 'Diagrams', 'Collaborators', 'Created', 'Updated', 'Status', '']}
            removed={rows.map((r) => !!r.deleted_at)}
            rows={rows.map((r) => [`${r.name}${r.is_default ? ' (Default)' : ''}`, String(r.owner_email ?? '—'), String(r.visibility), String(r.diagrams), String(r.collaborators), when(r.created_at as string), when(r.updated_at as string),
              r.deleted_at ? `removed ${when(r.deleted_at as string)}` : 'active',
              <RemoveButton key="rm" target={{ kind: 'project', id: String(r.id) }} removed={!!r.deleted_at} label="Remove project"
                confirmText="Remove this project with its diagrams and team?"
                disabledReason={r.is_default && !r.deleted_at ? 'A Default project is removed together with its user (Users tab).' : undefined} />])} />
        ) : tab === 'teams' ? (
          <Table head={['Project', 'Owner', 'Collaborator', 'Role', 'Type', 'Status', 'Since', 'Invitation expires', '']}
            removed={rows.map((r) => r.status === 'removed' || r.status === 'revoked')}
            rows={rows.map((r) => [String(r.project_name), String(r.owner_email ?? '—'), String(r.email ?? '—'), String(r.role), String(r.kind), String(r.status), when(r.created_at as string), r.kind === 'invitation' ? when(r.expires_at as string) : '—',
              r.kind === 'member'
                ? <RemoveButton key="rm" target={{ kind: 'member', projectId: String(r.project_id), userId: String(r.member_id) }} removed={r.status === 'removed'} label="Remove from team" confirmText="Take this person out of the project?" />
                : r.status === 'pending'
                  ? <span key="rm" className="inline-flex flex-wrap items-start gap-1.5"><CopyInviteButton id={String(r.invitation_id)} /><RemoveButton target={{ kind: 'invitation', id: String(r.invitation_id) }} removed={false} label="Revoke" confirmText="Revoke this invitation?" /></span>
                  : <RemoveButton key="rm" target={{ kind: 'invitation', id: String(r.invitation_id) }} removed={false} label="Revoke" confirmText="Revoke this invitation?" disabledReason="Only pending invitations can be revoked." />])} />
        ) : tab === 'reports' ? (
          <Table head={['Report', 'Owner', 'Visibility', 'JSON size', 'Team', 'Created', 'Updated', 'Status', '', '']}
            removed={rows.map((r) => !!r.deleted_at)}
            rows={rows.map((r) => [String(r.title), String(r.owner_email ?? '—'), String(r.visibility), formatBytes(Number(r.size_bytes)), String(r.members), when(r.created_at as string), when(r.updated_at as string),
              r.deleted_at ? `removed ${when(r.deleted_at as string)}` : 'active',
              <a key="open" className="text-indigo-700 underline" href={`/admin/reports/${r.id}`} target="_blank" rel="noopener">Read</a>,
              <RemoveButton key="rm" target={{ kind: 'report', id: String(r.id) }} removed={!!r.deleted_at} label="Remove report" confirmText="Remove this report for its owner and team?" />])} />
        ) : (
          <Table head={['Diagram', 'Project', 'Project owner', 'Visibility (from project)', 'JSON size', 'Created', 'Updated', 'Status', '', '']}
            removed={rows.map((r) => !!r.deleted_at)}
            rows={rows.map((r) => [String(r.name), String(r.project_name), String(r.owner_email ?? '—'), String(r.visibility), formatBytes(Number(r.size_bytes)), when(r.created_at as string), when(r.updated_at as string),
              r.deleted_at ? `removed ${when(r.deleted_at as string)}` : 'active',
              <PreviewButton key="pv" id={String(r.id)} name={String(r.name)} />,
              <RemoveButton key="rm" target={{ kind: 'diagram', id: String(r.id) }} removed={!!r.deleted_at} label="Remove diagram" confirmText="Remove this diagram?" />])} />
        )}
        <Pager tab={tab} page={page} hasNext={page * PER_PAGE < total} total={total} />
      </>
    );
  }
  return <Frame tab={tab} email={admin.email ?? ''}>{body}</Frame>;
}

function providers(u: { app_metadata?: { providers?: string[]; provider?: string }; identities?: { provider: string }[] | null }): string {
  const list = u.app_metadata?.providers ?? u.identities?.map((i) => i.provider) ?? (u.app_metadata?.provider ? [u.app_metadata.provider] : []);
  return [...new Set(list)].join(', ') || '—';
}

function Frame({ tab, email, children }: { tab: Tab; email: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-4 px-4 py-3">
          <Link href="/home" className="font-bold">draw-as-code <span className="text-slate-500">admin</span></Link>
          <nav className="flex gap-1" aria-label="Admin sections">
            {TABS.map((t) => (
              <Link key={t} href={`/admin?tab=${t}`} className={`rounded-lg px-3 py-1.5 text-[14px] capitalize ${t === tab ? 'bg-indigo-50 font-semibold text-indigo-700' : 'text-slate-600 hover:bg-slate-100'}`} aria-current={t === tab ? 'page' : undefined}>{t}</Link>
            ))}
          </nav>
          <span className="ml-auto text-[12.5px] text-slate-500">{email}</span>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6" data-testid="admin-dashboard">
        <h1 className="mb-4 text-2xl font-semibold capitalize">{tab}</h1>
        {children}
      </main>
    </div>
  );
}

function Table({ head, rows, removed }: { head: string[]; rows: React.ReactNode[][]; removed?: boolean[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
      <table className="w-full text-left text-[13px]">
        <thead className="bg-slate-50 text-[12px] uppercase tracking-wider text-slate-500">
          <tr>{head.map((h, i) => <th key={i} scope="col" className="whitespace-nowrap px-3 py-2 font-medium">{h || <span className="sr-only">Actions</span>}</th>)}</tr>
        </thead>
        <tbody>
          {rows.length === 0 && <tr><td className="px-3 py-4 text-slate-500" colSpan={head.length}>Nothing here yet.</td></tr>}
          {rows.map((r, i) => <tr key={i} className={`border-t border-slate-100 ${removed?.[i] ? 'bg-slate-50 text-slate-500 line-through decoration-slate-300' : ''}`} data-removed={removed?.[i] || undefined}>{r.map((c, j) => <td key={j} className="whitespace-nowrap px-3 py-2">{c}</td>)}</tr>)}
        </tbody>
      </table>
    </div>
  );
}

function Pager({ tab, page, hasNext, total }: { tab: Tab; page: number; hasNext: boolean; total?: number }) {
  return (
    <div className="mt-3 flex items-center gap-3 text-[13px]">
      {page > 1 ? <Link className="rounded-lg border border-slate-200 bg-white px-3 py-1.5" href={`/admin?tab=${tab}&page=${page - 1}`}>← Previous</Link> : <span />}
      <span className="text-slate-500">Page {page}{total !== undefined ? ` · ${total} total` : ''}</span>
      {hasNext && <Link className="rounded-lg border border-slate-200 bg-white px-3 py-1.5" href={`/admin?tab=${tab}&page=${page + 1}`}>Next →</Link>}
    </div>
  );
}
