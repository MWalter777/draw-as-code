'use server';
/**
 * Admin dashboard actions: remove (soft delete) and restore users, projects, team members
 * and diagrams, and revoke invitations. Every call checks the admin again on the server, so
 * calling the action directly without being the ADMIN_EMAIL account does nothing.
 */
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { newInvitationToken } from '@/modules/memberships/use-cases';
import { SITE_URL } from '@/seo/site';
import { requireAdmin } from '@/server/admin';
import { supabaseService } from '@/server/supabase';

export type AdminTarget =
  | { kind: 'user'; id: string }
  | { kind: 'project'; id: string }
  | { kind: 'diagram'; id: string }
  | { kind: 'report'; id: string }
  | { kind: 'member'; projectId: string; userId: string }
  | { kind: 'invitation'; id: string };

export type AdminResult = { ok: true } | { ok: false; error: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** About 100 years: Supabase Auth has no "forever"; 'none' lifts it. */
const BAN = '876000h';

const MESSAGES: Record<string, string> = {
  DQ001: 'The owner already has 3 projects. Remove one first.',
  DQ002: 'That project is full. Remove a diagram there first.',
  DQ003: 'That project already has 3 collaborators.',
  DQ004: 'A Default project is removed only together with its user.',
  DQ008: 'Restore the project or the user it belongs to first.',
  DQ009: 'The owner already has 5 reports. Remove one first.',
  P0002: 'Not found.',
};

/**
 * A new link for a pending invitation. Only the link's hash is stored, so the old link cannot
 * be shown again: it stops working and the new one gets 14 fresh days.
 */
export async function renewInvitationLink(id: string): Promise<{ ok: true; url: string; email: string } | { ok: false; error: string }> {
  if (!(await requireAdmin())) return { ok: false, error: 'Not allowed.' };
  const sb = supabaseService();
  if (!sb) return { ok: false, error: 'SUPABASE_SERVICE_ROLE_KEY is not set on the server.' };
  if (typeof id !== 'string' || !UUID.test(id)) return { ok: false, error: 'Invalid id.' };
  const { token, hash } = await newInvitationToken();
  const { data, error } = await sb.rpc('admin_renew_invitation', { p_id: id, p_token_hash: hash });
  if (error) return { ok: false, error: 'The database refused the change.' };
  if (!data) return { ok: false, error: 'Only pending invitations of live projects get a new link.' };
  // The link points at the site the dashboard is open on (localhost while developing).
  const origin = (await headers()).get('origin');
  const base = origin && /^https?:\/\/[^/\s]+$/.test(origin) ? origin : SITE_URL;
  revalidatePath('/admin');
  return { ok: true, url: `${base}/invite/${token}`, email: data as string };
}

export async function setRemoved(target: AdminTarget, removed: boolean): Promise<AdminResult> {
  const admin = await requireAdmin();
  if (!admin) return { ok: false, error: 'Not allowed.' };
  const sb = supabaseService();
  if (!sb) return { ok: false, error: 'SUPABASE_SERVICE_ROLE_KEY is not set on the server.' };
  const ids = target.kind === 'member' ? [target.projectId, target.userId] : [target.id];
  if (!ids.every((v) => typeof v === 'string' && UUID.test(v))) return { ok: false, error: 'Invalid id.' };
  if (typeof removed !== 'boolean') return { ok: false, error: 'Invalid request.' };

  let error: { code?: string; message: string } | null = null;
  switch (target.kind) {
    case 'user': {
      if (target.id === admin.id) return { ok: false, error: 'You cannot remove your own admin account.' };
      if (!removed) {
        const unban = await sb.auth.admin.updateUserById(target.id, { ban_duration: 'none' });
        if (unban.error) return { ok: false, error: `Could not unblock sign-in: ${unban.error.message}` };
      }
      ({ error } = await sb.rpc('admin_set_user_deleted', { p_user: target.id, p_deleted: removed }));
      if (!error && removed) {
        // Blocks sign-in and refreshing a session. A session already open ends within the hour
        // (access token lifetime); meanwhile RLS already hides everything the user owned.
        const ban = await sb.auth.admin.updateUserById(target.id, { ban_duration: BAN });
        if (ban.error) return { ok: false, error: `Data removed, but sign-in could not be blocked: ${ban.error.message}` };
      }
      break;
    }
    case 'project':
      ({ error } = await sb.rpc('admin_set_project_deleted', { p_id: target.id, p_deleted: removed }));
      break;
    case 'diagram':
      ({ error } = await sb.rpc('admin_set_diagram_deleted', { p_id: target.id, p_deleted: removed }));
      break;
    case 'report':
      ({ error } = await sb.rpc('admin_set_report_deleted', { p_id: target.id, p_deleted: removed }));
      break;
    case 'member':
      ({ error } = await sb.rpc('admin_set_member_deleted', { p_project: target.projectId, p_user: target.userId, p_deleted: removed }));
      break;
    case 'invitation':
      if (!removed) return { ok: false, error: 'A revoked invitation cannot be restored; send a new one.' };
      ({ error } = await sb.rpc('admin_revoke_invitation', { p_id: target.id }));
      break;
    default:
      return { ok: false, error: 'Invalid request.' };
  }
  if (error) return { ok: false, error: MESSAGES[error.code ?? ''] ?? 'The database refused the change.' };
  revalidatePath('/admin');
  return { ok: true };
}
