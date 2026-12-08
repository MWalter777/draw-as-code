import type { CloudProject, DiagramMeta, ProjectRole } from '../../contracts/dto';
import type { CreateProjectRequest, UpdateProjectRequest } from '../../contracts/requests';
import type { CloudServices, ProjectRecord } from '../ports';
import { requireUser, type AuthContext } from '../shared/auth';
import { fail } from '../shared/errors';
import { diagramLimitOf, type Entitlements } from '../plans/entitlements';
import { ensureTermsAccepted } from '../accounts/use-cases';

// ---- domain rules ------------------------------------------------------------------------------

/** The API shape of a project: visibility belongs to the project and its diagrams inherit it. */
export function toCloudProject(p: ProjectRecord, role: ProjectRole, diagrams: DiagramMeta[], e: Entitlements): CloudProject {
  return {
    id: p.id, name: p.name, visibility: p.visibility, isDefault: p.isDefault, role,
    diagramLimit: diagramLimitOf(e, p.isDefault), createdAt: p.createdAt, updatedAt: p.updatedAt,
    diagrams: diagrams.filter((d) => d.projectId === p.id),
  };
}

/** The Default project is always public (the database enforces it too). */
export function assertVisibilityChange(p: ProjectRecord, patch: UpdateProjectRequest): void {
  if (p.isDefault && patch.visibility === 'private') throw fail('default_project');
}

/** Only the owner deletes, never the Default project, and only after typing its exact name. */
export function assertCanDelete(p: ProjectRecord | null, userId: string, confirm: string): asserts p is ProjectRecord {
  if (!p || p.ownerId !== userId) throw fail('not_found');
  if (p.isDefault) throw fail('default_project');
  if (confirm.trim() !== p.name) throw fail('invalid', { field: 'confirm' });
}

// ---- use cases ---------------------------------------------------------------------------------

/** Projects the user owns or was invited to, with their diagrams (metadata only). */
export async function listProjects(s: CloudServices, auth: AuthContext): Promise<CloudProject[]> {
  const userId = requireUser(auth);
  const rows = await s.projects.listForUser(userId);
  if (!rows.length) return [];
  const diagrams = await s.diagrams.listMeta(rows.map((r) => r.project.id));
  const e = s.entitlements(userId);
  return rows.map(({ project, role }) => toCloudProject(project, role, diagrams, e));
}

export async function getProject(s: CloudServices, auth: AuthContext, id: string): Promise<CloudProject> {
  const userId = requireUser(auth);
  const role = await s.projects.roleOf(id);
  if (!role) throw fail('not_found');
  const [project, diagrams] = await Promise.all([s.projects.find(id), s.diagrams.listMeta([id])]);
  if (!project) throw fail('not_found');
  return toCloudProject(project, role, diagrams, s.entitlements(userId));
}

/** The per-account project limit is enforced atomically by the repository (database). */
export async function createProject(s: CloudServices, auth: AuthContext, req: CreateProjectRequest): Promise<CloudProject> {
  const userId = requireUser(auth);
  await ensureTermsAccepted(s, userId);
  const project = await s.projects.create(userId, req);
  return toCloudProject(project, 'owner', [], s.entitlements(userId));
}

/** Rename or change visibility: owner only. */
export async function updateProject(s: CloudServices, auth: AuthContext, id: string, req: UpdateProjectRequest): Promise<CloudProject> {
  const userId = requireUser(auth);
  await ensureTermsAccepted(s, userId);
  const current = await s.projects.find(id);
  if (!current || current.ownerId !== userId) throw fail('not_found');
  assertVisibilityChange(current, req);
  const updated = await s.projects.update(id, userId, req);
  if (!updated) throw fail('not_found');
  return toCloudProject(updated, 'owner', [], s.entitlements(userId));
}

export async function deleteProject(s: CloudServices, auth: AuthContext, id: string, confirm: string): Promise<{ ok: true }> {
  const userId = requireUser(auth);
  const project = await s.projects.find(id);
  assertCanDelete(project, userId, confirm);
  if (!(await s.projects.remove(id, userId))) throw fail('not_found');
  return { ok: true };
}
