import { cloudRoute, query, readJson } from '@/server/cloud-api';
import { parseChangeRole, parseInvite, parseRemoveCollaborator, uuid } from '@/contracts/requests';
import { changeCollaboratorRole, inviteCollaborator, listCollaborators, removeCollaborator, renewInvitationLink } from '@/modules/memberships/use-cases';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type P = { id: string };

/** Members and pending invitations (owner only). */
export const GET = cloudRoute<P>(async (_req, { services, auth }, p) => listCollaborators(services, auth, uuid(p.id)));

/** Invites someone by email; returns a one-time link for the owner to send. */
export const POST = cloudRoute<P>(async (req, { services, auth }, p) => {
  const id = uuid(p.id);
  return inviteCollaborator(services, auth, id, parseInvite(await readJson(req, 2048)), new URL(req.url).origin);
});

/** A new link for a pending invitation ({invitationId}); the previous link stops working. */
export const PUT = cloudRoute<P>(async (req, { services, auth }, p) => {
  const id = uuid(p.id);
  const body = await readJson(req, 1024);
  return renewInvitationLink(services, auth, id, uuid(body.invitationId, 'invitationId'), new URL(req.url).origin);
});

/** Changes a member's role. */
export const PATCH = cloudRoute<P>(async (req, { services, auth }, p) => {
  const id = uuid(p.id);
  return changeCollaboratorRole(services, auth, id, parseChangeRole(await readJson(req, 1024)));
});

/** Removes a member (?member=<user id>) or revokes a pending invitation (?invitation=<id>). */
export const DELETE = cloudRoute<P>(async (req, { services, auth }, p) => {
  const id = uuid(p.id);
  return removeCollaborator(services, auth, id, parseRemoveCollaborator({ member: query(req, 'member'), invitation: query(req, 'invitation') }));
});
