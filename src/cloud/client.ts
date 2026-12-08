/** Browser-side calls to /api/cloud. Every failure becomes a CloudError with a kind the UI can act on. */
import type { CloudDiagram, CloudErrorCode, CloudProject, CloudReport, Collaborator, InvitationCheck, ReportContent, ReportInvitationCheck, ReportMeta, Visibility, Workspace } from './types';
import type { Diagram } from '../model/types';

/**
 * network:   no response (browser offline, backend down, timeout)
 * degraded:  the backend answered but its database or a service failed (5xx)
 * conflict:  someone saved a newer version
 * permanent: needs the user (quota, size, permission, sign-in, terms, invalid)
 */
export type FailureKind = 'network' | 'degraded' | 'conflict' | 'permanent';

export class CloudError extends Error {
  constructor(public kind: FailureKind, public code: CloudErrorCode | 'network', public status = 0, public body: Record<string, unknown> = {}) {
    super(code);
  }
}

export function classify(status: number, code: string): FailureKind {
  if (code === 'conflict') return 'conflict';
  if (status === 0) return 'network';
  if (status >= 500 || status === 429 || status === 408) return 'degraded';
  return 'permanent';
}

const TIMEOUT_MS = 20_000;

export async function call<T>(method: string, path: string, body?: unknown, fetchImpl: typeof fetch = fetch): Promise<T> {
  let res: Response;
  try {
    res = await fetchImpl(path, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'same-origin',
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new CloudError('network', 'network');
  }
  let json: Record<string, unknown> = {};
  try { json = await res.json(); } catch { /* empty or HTML error page */ }
  if (!res.ok) {
    const code = (typeof json.error === 'string' ? json.error : res.status >= 500 ? 'server_error' : 'invalid') as CloudErrorCode;
    throw new CloudError(classify(res.status, code), code, res.status, json);
  }
  return json as T;
}

export const cloudApi = {
  workspace: () => call<Workspace>('GET', '/api/cloud/workspace'),
  acceptTerms: (version: string) => call<{ ok: true }>('POST', '/api/cloud/terms', { version }),
  createProject: (name: string, visibility: Visibility) => call<{ project: CloudProject }>('POST', '/api/cloud/projects', { name, visibility }),
  updateProject: (id: string, patch: { name?: string; visibility?: Visibility }) => call<{ project: CloudProject }>('PATCH', `/api/cloud/projects/${id}`, patch),
  deleteProject: (id: string, confirm: string) => call<{ ok: true }>('DELETE', `/api/cloud/projects/${id}?confirm=${encodeURIComponent(confirm)}`),
  collaborators: (id: string) => call<{ collaborators: Collaborator[] }>('GET', `/api/cloud/projects/${id}/collaborators`),
  invite: (id: string, email: string, role: 'viewer' | 'editor') => call<{ inviteUrl: string }>('POST', `/api/cloud/projects/${id}/collaborators`, { email, role }),
  setRole: (id: string, userId: string, role: 'viewer' | 'editor') => call<{ ok: true }>('PATCH', `/api/cloud/projects/${id}/collaborators`, { userId, role }),
  removeMember: (id: string, userId: string) => call<{ ok: true }>('DELETE', `/api/cloud/projects/${id}/collaborators?member=${userId}`),
  renewInvitation: (id: string, invitationId: string) => call<{ inviteUrl: string; email: string }>('PUT', `/api/cloud/projects/${id}/collaborators`, { invitationId }),
  revokeInvitation: (id: string, invitationId: string) => call<{ ok: true }>('DELETE', `/api/cloud/projects/${id}/collaborators?invitation=${invitationId}`),
  acceptInvitation: (token: string) => call<{ projectId: string }>('POST', '/api/cloud/invitations/accept', { token }),
  checkInvitation: (token: string) => call<InvitationCheck>('POST', '/api/cloud/invitations/check', { token }),
  getDiagram: (id: string) => call<{ diagram: CloudDiagram & { role: string; lastMutationId: string | null } }>('GET', `/api/cloud/diagrams/${id}`),
  createDiagram: (req: { id: string; projectId: string; name: string; content: Diagram; sourceLocalId?: string }) =>
    call<{ id: string; projectId: string; version: number; created: boolean; updatedAt: string; sizeBytes: number }>('POST', '/api/cloud/diagrams', req),
  saveDiagram: (req: { id: string; baseVersion: number; mutationId: string; name: string; content: Diagram }) =>
    call<{ status: 'saved' | 'duplicate'; version: number; updatedAt: string; sizeBytes: number }>('PUT', `/api/cloud/diagrams/${req.id}`, req),
  deleteDiagram: (id: string) => call<{ ok: true }>('DELETE', `/api/cloud/diagrams/${id}`),
  deleteAccount: () => call<{ ok: true }>('DELETE', '/api/cloud/account?confirm=DELETE'),
};

const R = '/api/cloud/reports';
export const reportApi = {
  list: () => call<{ reports: ReportMeta[] }>('GET', R),
  get: (id: string) => call<{ report: CloudReport }>('GET', `${R}/${id}`),
  create: (req: { id: string; title: string; visibility: Visibility; content: ReportContent }) => call<{ report: CloudReport }>('POST', R, req),
  save: (id: string, req: { baseVersion: number; mutationId: string; title: string; content: ReportContent }) =>
    call<{ status: 'saved' | 'duplicate'; version: number; updatedAt: string; sizeBytes: number }>('PUT', `${R}/${id}`, req),
  setVisibility: (id: string, visibility: Visibility) => call<{ ok: true }>('PATCH', `${R}/${id}`, { visibility }),
  remove: (id: string) => call<{ ok: true }>('DELETE', `${R}/${id}`),
  collaborators: (id: string) => call<{ collaborators: Collaborator[] }>('GET', `${R}/${id}/collaborators`),
  invite: (id: string, email: string, role: 'viewer' | 'editor') => call<{ inviteUrl: string }>('POST', `${R}/${id}/collaborators`, { email, role }),
  setRole: (id: string, userId: string, role: 'viewer' | 'editor') => call<{ ok: true }>('PATCH', `${R}/${id}/collaborators`, { userId, role }),
  removeMember: (id: string, userId: string) => call<{ ok: true }>('DELETE', `${R}/${id}/collaborators?member=${userId}`),
  leave: (id: string) => call<{ ok: true }>('DELETE', `${R}/${id}/collaborators?leave=1`),
  renewInvitation: (id: string, invitationId: string) => call<{ inviteUrl: string; email: string }>('PUT', `${R}/${id}/collaborators`, { invitationId }),
  revokeInvitation: (id: string, invitationId: string) => call<{ ok: true }>('DELETE', `${R}/${id}/collaborators?invitation=${invitationId}`),
  checkInvitation: (token: string) => call<ReportInvitationCheck>('POST', '/api/cloud/report-invitations/check', { token }),
  acceptInvitation: (token: string) => call<{ reportId: string }>('POST', '/api/cloud/report-invitations/accept', { token }),
};
export type CloudApi = typeof cloudApi;
