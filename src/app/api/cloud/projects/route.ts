import { cloudRoute, readJson } from '@/server/cloud-api';
import { parseCreateProject } from '@/contracts/requests';
import { createProject, listProjects } from '@/modules/projects/use-cases';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = cloudRoute(async (_req, { services, auth }) => ({ projects: await listProjects(services, auth) }));

/** Creates a project. The 3-projects-per-account limit is enforced atomically by the database. */
export const POST = cloudRoute(async (req, { services, auth }) => ({ project: await createProject(services, auth, parseCreateProject(await readJson(req, 4096))) }));
