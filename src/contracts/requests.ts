/**
 * API request contract: every request body/parameter the backend accepts, with its validator.
 * Validators take plain parsed JSON (no Request objects), so the Next.js routes, a future
 * NestJS controller (as a pipe) and tests all use the same rules. They throw AppError('invalid').
 */
import type { Visibility } from './dto';
import { fail } from '../modules/shared/errors';

export type Json = Record<string, unknown>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TOKEN = /^[A-Za-z0-9_-]{20,100}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function uuid(v: unknown, field = 'id'): string {
  if (typeof v !== 'string' || !UUID.test(v)) throw fail('invalid', { field });
  return v.toLowerCase();
}

export function text(v: unknown, max: number, field = 'text'): string {
  if (typeof v !== 'string') throw fail('invalid', { field });
  const s = v.trim();
  if (!s || s.length > max) throw fail('invalid', { field });
  return s;
}

export function visibility(v: unknown): Visibility {
  if (v !== 'public' && v !== 'private') throw fail('invalid', { field: 'visibility' });
  return v;
}

export function collaboratorRole(v: unknown): 'viewer' | 'editor' {
  if (v !== 'viewer' && v !== 'editor') throw fail('invalid', { field: 'role' });
  return v;
}

// ---- requests ---------------------------------------------------------------------------------

/** POST /api/cloud/terms */
export interface AcceptTermsRequest { version: string }
export const parseAcceptTerms = (b: Json): AcceptTermsRequest => ({ version: typeof b.version === 'string' ? b.version : '' });

/** POST /api/cloud/projects */
export interface CreateProjectRequest { name: string; visibility: Visibility }
export const parseCreateProject = (b: Json): CreateProjectRequest => ({ name: text(b.name, 80, 'name'), visibility: visibility(b.visibility) });

/** PATCH /api/cloud/projects/:id (at least one field) */
export interface UpdateProjectRequest { name?: string; visibility?: Visibility }
export function parseUpdateProject(b: Json): UpdateProjectRequest {
  const out: UpdateProjectRequest = {};
  if (b.name !== undefined) out.name = text(b.name, 80, 'name');
  if (b.visibility !== undefined) out.visibility = visibility(b.visibility);
  if (!Object.keys(out).length) throw fail('invalid');
  return out;
}

/** POST /api/cloud/diagrams. `id` is chosen by the client so retries are idempotent. `content` is validated by the diagrams module. */
export interface CreateDiagramRequest { id: string; projectId: string; name: string; content: unknown; sourceLocalId: string | null }
export const parseCreateDiagram = (b: Json): CreateDiagramRequest => ({
  id: uuid(b.id),
  projectId: uuid(b.projectId, 'projectId'),
  name: text(b.name, 200, 'name'),
  content: b.content,
  sourceLocalId: b.sourceLocalId === undefined || b.sourceLocalId === null ? null : text(b.sourceLocalId, 64, 'sourceLocalId'),
});

/** PUT /api/cloud/diagrams/:id: optimistic concurrency (baseVersion) and idempotency (mutationId). */
export interface SaveDiagramRequest { baseVersion: number; mutationId: string; name: string; content: unknown }
export function parseSaveDiagram(b: Json): SaveDiagramRequest {
  const base = Number(b.baseVersion);
  if (!Number.isInteger(base) || base < 1) throw fail('invalid', { field: 'baseVersion' });
  return { baseVersion: base, mutationId: uuid(b.mutationId, 'mutationId'), name: text(b.name, 200, 'name'), content: b.content };
}

/** POST /api/cloud/projects/:id/collaborators */
export interface InviteRequest { email: string; role: 'viewer' | 'editor' }
export function parseInvite(b: Json): InviteRequest {
  const email = typeof b.email === 'string' ? b.email.trim().toLowerCase() : '';
  if (!EMAIL.test(email) || email.length > 320) throw fail('invalid', { field: 'email' });
  return { email, role: collaboratorRole(b.role) };
}

/** PATCH /api/cloud/projects/:id/collaborators */
export interface ChangeRoleRequest { userId: string; role: 'viewer' | 'editor' }
export const parseChangeRole = (b: Json): ChangeRoleRequest => ({ userId: uuid(b.userId, 'userId'), role: collaboratorRole(b.role) });

/** DELETE /api/cloud/projects/:id/collaborators?member=… | ?invitation=… */
export type RemoveCollaboratorRequest = { member: string } | { invitation: string };
export function parseRemoveCollaborator(q: { member?: string | null; invitation?: string | null }): RemoveCollaboratorRequest {
  if (q.member) return { member: uuid(q.member, 'member') };
  if (q.invitation) return { invitation: uuid(q.invitation, 'invitation') };
  throw fail('invalid');
}

/** POST /api/cloud/reports. `id` is chosen by the client so retries are idempotent; `content` is validated by the reports module. */
export interface CreateReportRequest { id: string; title: string; visibility: Visibility; content: unknown }
export const parseCreateReport = (b: Json): CreateReportRequest => ({
  id: uuid(b.id), title: text(b.title, 200, 'title'), visibility: visibility(b.visibility ?? 'private'), content: b.content,
});

/** PUT /api/cloud/reports/:id */
export interface SaveReportRequest { baseVersion: number; mutationId: string; title: string; content: unknown }
export function parseSaveReport(b: Json): SaveReportRequest {
  const base = Number(b.baseVersion);
  if (!Number.isInteger(base) || base < 1) throw fail('invalid', { field: 'baseVersion' });
  return { baseVersion: base, mutationId: uuid(b.mutationId, 'mutationId'), title: text(b.title, 200, 'title'), content: b.content };
}

/** PATCH /api/cloud/reports/:id (owner) */
export interface UpdateReportRequest { visibility: Visibility }
export const parseUpdateReport = (b: Json): UpdateReportRequest => ({ visibility: visibility(b.visibility) });

/** POST /api/cloud/invitations/accept */
export interface AcceptInvitationRequest { token: string }
export function parseAcceptInvitation(b: Json): AcceptInvitationRequest {
  const token = typeof b.token === 'string' ? b.token : '';
  if (!TOKEN.test(token)) throw fail('invitation_invalid');
  return { token };
}
export const isInvitationToken = (t: string) => TOKEN.test(t);
