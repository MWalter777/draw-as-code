import { cloudRoute, query, readJson } from '@/server/cloud-api';
import { parseUpdateProject, uuid } from '@/contracts/requests';
import { deleteProject, getProject, updateProject } from '@/modules/projects/use-cases';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type P = { id: string };

export const GET = cloudRoute<P>(async (_req, { services, auth }, p) => ({ project: await getProject(services, auth, uuid(p.id)) }));

/** Renames a project or changes its visibility (owner only; Default always stays public). */
export const PATCH = cloudRoute<P>(async (req, { services, auth }, p) => {
  const id = uuid(p.id);
  return { project: await updateProject(services, auth, id, parseUpdateProject(await readJson(req, 4096))) };
});

/** Deletes a project and its diagrams (owner only, not Default); ?confirm=<the project's name>. */
export const DELETE = cloudRoute<P>(async (req, { services, auth }, p) => deleteProject(services, auth, uuid(p.id), query(req, 'confirm') ?? ''));
