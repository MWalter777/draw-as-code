import type { CloudDiagram, ProjectRole } from '../../contracts/dto';
import type { CreateDiagramRequest, SaveDiagramRequest } from '../../contracts/requests';
import type { Diagram } from '../../model/types';
import type { CloudServices } from '../ports';
import { requireUser, type AuthContext } from '../shared/auth';
import { fail } from '../shared/errors';
import { sanitizeDiagram } from '../../cloud/sanitize';
import { PLANS, type Entitlements } from '../plans/entitlements';
import { ensureTermsAccepted } from '../accounts/use-cases';

// ---- domain rules ------------------------------------------------------------------------------

/**
 * Validates a diagram and returns what will be stored, plus its size. Stored diagrams can be
 * public and rendered for other people, so only known, well-typed fields are kept. The size
 * is measured here, from the exact JSON to be stored (UTF-8 bytes), never taken from the client.
 */
export function validateDiagramContent(v: unknown, id: string, e: Entitlements = PLANS.free): { content: Diagram; bytes: number } {
  const d = v as Partial<Diagram> | null;
  const arrays = !!d && typeof d === 'object' && ['nodes', 'groups', 'edges', 'flows'].every((k) => Array.isArray((d as Record<string, unknown>)[k]));
  if (!d || typeof d !== 'object' || Array.isArray(d) || d.version !== 1 || !arrays || typeof d.name !== 'string') throw fail('invalid', { field: 'content' });
  const content = sanitizeDiagram(d, id);
  const bytes = new TextEncoder().encode(JSON.stringify(content)).length;
  if (bytes > e.maxDiagramBytes) throw fail('too_large', { bytes, limit: e.maxDiagramBytes });
  return { content, bytes };
}

// ---- use cases ---------------------------------------------------------------------------------

/** Anyone allowed to read the project (anonymous visitors for public projects; enforced by RLS). */
export async function getDiagram(s: CloudServices, auth: AuthContext, id: string): Promise<{ diagram: CloudDiagram & { role: ProjectRole | 'reader'; lastMutationId: string | null } }> {
  const row = await s.diagrams.find(id);
  if (!row) throw fail('not_found');
  const role = auth.authenticated ? await s.projects.roleOf(row.projectId) : null;
  return {
    diagram: {
      id: row.id, projectId: row.projectId, name: row.name, version: row.version, sizeBytes: row.sizeBytes, updatedAt: row.updatedAt,
      content: { ...sanitizeDiagram(row.content, row.id), name: row.name },
      role: role ?? 'reader', lastMutationId: row.lastMutationId,
    },
  };
}

/**
 * Creates a diagram (also used to migrate guest diagrams: `sourceLocalId` makes a retried or
 * repeated migration return the first copy instead of a duplicate). Per-project limits and
 * the size limit are enforced atomically by the repository (database).
 */
export async function createDiagram(s: CloudServices, auth: AuthContext, req: CreateDiagramRequest) {
  const userId = requireUser(auth);
  const { content, bytes } = validateDiagramContent(req.content, req.id, s.entitlements(userId));
  content.name = req.name;
  await ensureTermsAccepted(s, userId);
  const r = await s.diagrams.create({ id: req.id, projectId: req.projectId, name: req.name, content, sourceLocalId: req.sourceLocalId });
  return { ...r, sizeBytes: bytes };
}

/**
 * Saves a new version only if nobody saved since `baseVersion` (never overwrites newer remote
 * changes silently). A retry of a save that already went through answers `duplicate`.
 */
export async function saveDiagram(s: CloudServices, auth: AuthContext, id: string, req: SaveDiagramRequest) {
  const userId = requireUser(auth);
  const { content, bytes } = validateDiagramContent(req.content, id, s.entitlements(userId));
  content.name = req.name;
  await ensureTermsAccepted(s, userId);
  const r = await s.diagrams.save({ id, baseVersion: req.baseVersion, mutationId: req.mutationId, name: req.name, content });
  if (r.status === 'not_found') throw fail('not_found');
  if (r.status === 'conflict') throw fail('conflict', { version: r.version, updatedAt: r.updatedAt });
  if (r.status === 'forbidden') throw fail('forbidden');
  return { status: r.status, version: r.version, updatedAt: r.updatedAt, sizeBytes: bytes };
}

export async function deleteDiagram(s: CloudServices, auth: AuthContext, id: string): Promise<{ ok: true }> {
  requireUser(auth);
  if (!(await s.diagrams.remove(id))) throw fail('not_found');
  return { ok: true };
}
