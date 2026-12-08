import type { CloudReport, Collaborator, ReportInvitationCheck, ReportMeta } from '../../contracts/dto';
import type {
  AcceptInvitationRequest, ChangeRoleRequest, CreateReportRequest, InviteRequest, RemoveCollaboratorRequest, SaveReportRequest, UpdateReportRequest,
} from '../../contracts/requests';
import type { CloudServices } from '../ports';
import { requireUser, type AuthContext } from '../shared/auth';
import { fail } from '../shared/errors';
import { ensureTermsAccepted } from '../accounts/use-cases';
import { newInvitationToken } from '../memberships/use-cases';
import { reportBytes, sanitizeReportContent } from './content';

/** Invitation links of reports: same page as projects, told apart by `kind`. */
const inviteLink = (base: string, token: string) => `${base}/invite/${token}?kind=report`;

function checkedContent(s: CloudServices, userId: string, raw: unknown) {
  const content = sanitizeReportContent(raw);
  const bytes = reportBytes(content);
  const limit = s.entitlements(userId).maxReportBytes;
  if (bytes > limit) throw fail('too_large', { bytes, limit });
  return content;
}

/** Only the owner manages the team and the audience. Others get "not found". */
async function ownerOnly(s: CloudServices, userId: string, id: string) {
  const r = await s.reports.find(id);
  if (!r || r.ownerId !== userId) throw fail('not_found');
  return r;
}

export async function listReports(s: CloudServices, auth: AuthContext): Promise<{ reports: ReportMeta[] }> {
  requireUser(auth);
  return { reports: await s.reports.listMine() };
}

/** Anyone may read a public report (signed in or not); private ones only their team. */
export async function getReport(s: CloudServices, auth: AuthContext, id: string): Promise<{ report: CloudReport }> {
  const r = await s.reports.find(id);
  if (!r) throw fail(auth.authenticated ? 'not_found' : 'unauthenticated');
  const { ownerId: _owner, content, ...meta } = r;
  return { report: { ...meta, content: sanitizeReportContent(content) } };
}

export async function createReport(s: CloudServices, auth: AuthContext, req: CreateReportRequest): Promise<{ report: CloudReport }> {
  const userId = requireUser(auth);
  await ensureTermsAccepted(s, userId);
  const content = checkedContent(s, userId, req.content);
  await s.reports.create({ id: req.id, ownerId: userId, title: req.title, visibility: req.visibility, content });
  return getReport(s, auth, req.id);
}

export async function saveReport(s: CloudServices, auth: AuthContext, id: string, req: SaveReportRequest): Promise<{ status: 'saved' | 'duplicate'; version: number; updatedAt: string; sizeBytes: number }> {
  const userId = requireUser(auth);
  await ensureTermsAccepted(s, userId);
  const content = checkedContent(s, userId, req.content);
  const r = await s.reports.save({ id, baseVersion: req.baseVersion, mutationId: req.mutationId, title: req.title, content });
  if (r.status === 'not_found') throw fail('not_found');
  if (r.status === 'forbidden') throw fail('forbidden');
  if (r.status === 'conflict') throw fail('conflict', { version: r.version, updatedAt: r.updatedAt });
  return { status: r.status, version: r.version!, updatedAt: r.updatedAt!, sizeBytes: reportBytes(content) };
}

export async function updateReport(s: CloudServices, auth: AuthContext, id: string, req: UpdateReportRequest): Promise<{ ok: true }> {
  const userId = requireUser(auth);
  await ensureTermsAccepted(s, userId);
  await ownerOnly(s, userId, id);
  if (!(await s.reports.setVisibility(id, req.visibility))) throw fail('not_found');
  return { ok: true };
}

export async function deleteReport(s: CloudServices, auth: AuthContext, id: string): Promise<{ ok: true }> {
  const userId = requireUser(auth);
  await ownerOnly(s, userId, id);
  if (!(await s.reports.remove(id))) throw fail('not_found');
  return { ok: true };
}

// ---- team --------------------------------------------------------------------------------------

export async function listReportCollaborators(s: CloudServices, auth: AuthContext, id: string): Promise<{ collaborators: Collaborator[] }> {
  await ownerOnly(s, requireUser(auth), id);
  return { collaborators: await s.reports.collaborators(id) };
}

/** Invites an email as viewer or editor; returns a one-time link for the owner to send (no email is sent). */
export async function inviteToReport(s: CloudServices, auth: AuthContext, id: string, req: InviteRequest, linkBase: string): Promise<{ inviteUrl: string }> {
  const userId = requireUser(auth);
  await ownerOnly(s, userId, id);
  await ensureTermsAccepted(s, userId);
  const { token, hash } = await newInvitationToken();
  const r = await s.reports.createInvitation({ reportId: id, email: req.email, role: req.role, tokenHash: hash, invitedBy: userId });
  if (r === 'already_invited') throw fail('invalid', { field: 'email', reason: 'already_invited' });
  return { inviteUrl: inviteLink(linkBase, token) };
}

export async function renewReportInvitation(s: CloudServices, auth: AuthContext, id: string, invitationId: string, linkBase: string): Promise<{ inviteUrl: string; email: string }> {
  await ownerOnly(s, requireUser(auth), id);
  const { token, hash } = await newInvitationToken();
  const email = await s.reports.renewInvitation(id, invitationId, hash);
  if (!email) throw fail('not_found');
  return { inviteUrl: inviteLink(linkBase, token), email };
}

export async function changeReportRole(s: CloudServices, auth: AuthContext, id: string, req: ChangeRoleRequest): Promise<{ ok: true }> {
  await ownerOnly(s, requireUser(auth), id);
  if (!(await s.reports.changeRole(id, req.userId, req.role))) throw fail('not_found');
  return { ok: true };
}

export async function removeReportCollaborator(s: CloudServices, auth: AuthContext, id: string, req: RemoveCollaboratorRequest, now: Date = new Date()): Promise<{ ok: true }> {
  await ownerOnly(s, requireUser(auth), id);
  const done = 'member' in req ? await s.reports.removeMember(id, req.member) : await s.reports.revokeInvitation(id, req.invitation, now);
  if (!done) throw fail('not_found');
  return { ok: true };
}

/** A member leaves a report shared with them. */
export async function leaveReport(s: CloudServices, auth: AuthContext, id: string): Promise<{ ok: true }> {
  const userId = requireUser(auth);
  if (!(await s.reports.removeMember(id, userId))) throw fail('not_found');
  return { ok: true };
}

export async function checkReportInvitation(s: CloudServices, auth: AuthContext, req: AcceptInvitationRequest): Promise<ReportInvitationCheck> {
  requireUser(auth);
  return s.reports.check(req.token);
}

export async function acceptReportInvitation(s: CloudServices, auth: AuthContext, req: AcceptInvitationRequest): Promise<{ reportId: string }> {
  const userId = requireUser(auth);
  await ensureTermsAccepted(s, userId);
  return { reportId: await s.reports.accept(req.token) };
}
