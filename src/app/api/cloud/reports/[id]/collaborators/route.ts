import { cloudRoute, query, readJson } from '@/server/cloud-api';
import { parseChangeRole, parseInvite, parseRemoveCollaborator, uuid } from '@/contracts/requests';
import {
  changeReportRole, inviteToReport, leaveReport, listReportCollaborators, removeReportCollaborator, renewReportInvitation,
} from '@/modules/reports/use-cases';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type P = { id: string };

/** Members and pending invitations (owner only). */
export const GET = cloudRoute<P>(async (_req, { services, auth }, p) => listReportCollaborators(services, auth, uuid(p.id)));

/** Invites an email as viewer or editor; returns a one-time link for the owner to send. */
export const POST = cloudRoute<P>(async (req, { services, auth }, p) => inviteToReport(services, auth, uuid(p.id), parseInvite(await readJson(req, 2048)), new URL(req.url).origin));

/** A new link for a pending invitation ({invitationId}); the previous link stops working. */
export const PUT = cloudRoute<P>(async (req, { services, auth }, p) => {
  const body = await readJson(req, 1024);
  return renewReportInvitation(services, auth, uuid(p.id), uuid(body.invitationId, 'invitationId'), new URL(req.url).origin);
});

/** Changes a member's role. */
export const PATCH = cloudRoute<P>(async (req, { services, auth }, p) => changeReportRole(services, auth, uuid(p.id), parseChangeRole(await readJson(req, 1024))));

/** Removes a member (?member=), revokes an invitation (?invitation=), or leaves the report (?leave=1). */
export const DELETE = cloudRoute<P>(async (req, { services, auth }, p) => {
  const id = uuid(p.id);
  if (query(req, 'leave') === '1') return leaveReport(services, auth, id);
  return removeReportCollaborator(services, auth, id, parseRemoveCollaborator({ member: query(req, 'member'), invitation: query(req, 'invitation') }));
});
