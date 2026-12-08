import type { Collaborator, InvitationCheck } from '../../contracts/dto';
import type { AcceptInvitationRequest, ChangeRoleRequest, InviteRequest, RemoveCollaboratorRequest } from '../../contracts/requests';
import type { CloudServices } from '../ports';
import { requireUser, type AuthContext } from '../shared/auth';
import { fail } from '../shared/errors';
import { ensureTermsAccepted } from '../accounts/use-cases';

// ---- domain rules ------------------------------------------------------------------------------

/** A new invitation secret (256 bits, URL-safe) and the hash that is stored instead of it. Web Crypto: works in Node, browsers and edge runtimes. */
export async function newInvitationToken(): Promise<{ token: string; hash: string }> {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const token = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return { token, hash: await sha256Hex(token) };
}

export async function sha256Hex(s: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Only the owner manages people. Others get "not found", so they learn nothing about who is in it. */
async function ownerOnly(s: CloudServices, projectId: string): Promise<void> {
  if ((await s.projects.roleOf(projectId)) !== 'owner') throw fail('not_found');
}

// ---- use cases ---------------------------------------------------------------------------------

export async function listCollaborators(s: CloudServices, auth: AuthContext, projectId: string): Promise<{ collaborators: Collaborator[] }> {
  requireUser(auth);
  await ownerOnly(s, projectId);
  return { collaborators: await s.memberships.list(projectId) };
}

/**
 * Invites someone by email and returns a one-time link for the owner to send (no email is
 * sent). The invitation works only for that verified email. `linkBase` is the site origin.
 */
export async function inviteCollaborator(s: CloudServices, auth: AuthContext, projectId: string, req: InviteRequest, linkBase: string): Promise<{ inviteUrl: string }> {
  const userId = requireUser(auth);
  await ownerOnly(s, projectId);
  await ensureTermsAccepted(s, userId);
  const { token, hash } = await newInvitationToken();
  const r = await s.memberships.createInvitation({ projectId, email: req.email, role: req.role, tokenHash: hash, invitedBy: userId });
  if (r === 'already_invited') throw fail('invalid', { field: 'email', reason: 'already_invited' });
  return { inviteUrl: `${linkBase}/invite/${token}` };
}

/**
 * A new link for a pending invitation ("copy link" after it was sent). Only hashes are stored,
 * so the old link cannot be shown again; it stops working and the new one gets 14 fresh days.
 */
export async function renewInvitationLink(s: CloudServices, auth: AuthContext, projectId: string, invitationId: string, linkBase: string): Promise<{ inviteUrl: string; email: string }> {
  requireUser(auth);
  await ownerOnly(s, projectId);
  const { token, hash } = await newInvitationToken();
  const email = await s.memberships.renewInvitation(projectId, invitationId, hash);
  if (!email) throw fail('not_found');
  return { inviteUrl: `${linkBase}/invite/${token}`, email };
}

export async function changeCollaboratorRole(s: CloudServices, auth: AuthContext, projectId: string, req: ChangeRoleRequest): Promise<{ ok: true }> {
  requireUser(auth);
  await ownerOnly(s, projectId);
  if (!(await s.memberships.changeRole(projectId, req.userId, req.role))) throw fail('not_found');
  return { ok: true };
}

export async function removeCollaborator(s: CloudServices, auth: AuthContext, projectId: string, req: RemoveCollaboratorRequest, now: Date = new Date()): Promise<{ ok: true }> {
  requireUser(auth);
  await ownerOnly(s, projectId);
  const done = 'member' in req
    ? await s.memberships.removeMember(projectId, req.member)
    : await s.memberships.revokeInvitation(projectId, req.invitation, now);
  if (!done) throw fail('not_found');
  return { ok: true };
}

/** Before accepting: tells the invitation page whether the signed-in account is the invited one. */
export async function checkInvitation(s: CloudServices, auth: AuthContext, req: AcceptInvitationRequest): Promise<InvitationCheck> {
  requireUser(auth);
  return s.memberships.check(req.token);
}

export async function acceptInvitation(s: CloudServices, auth: AuthContext, req: AcceptInvitationRequest): Promise<{ projectId: string }> {
  const userId = requireUser(auth);
  await ensureTermsAccepted(s, userId);
  return { projectId: await s.memberships.accept(req.token) };
}
