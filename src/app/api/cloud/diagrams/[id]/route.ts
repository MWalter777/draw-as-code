import { cloudRoute, DIAGRAM_BODY_MAX, readJson } from '@/server/cloud-api';
import { parseSaveDiagram, uuid } from '@/contracts/requests';
import { deleteDiagram, getDiagram, saveDiagram } from '@/modules/diagrams/use-cases';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type P = { id: string };

/** A diagram with its content, for anyone allowed to read its project (public projects: anyone). */
export const GET = cloudRoute<P>(async (_req, { services, auth }, p) => getDiagram(services, auth, uuid(p.id)), { auth: false });

/** Saves a new version if nobody else saved since `baseVersion`; retries are idempotent (`mutationId`). */
export const PUT = cloudRoute<P>(async (req, { services, auth }, p) => {
  const id = uuid(p.id);
  return saveDiagram(services, auth, id, parseSaveDiagram(await readJson(req, DIAGRAM_BODY_MAX)));
});

/** Deletes a diagram (project owner only). */
export const DELETE = cloudRoute<P>(async (_req, { services, auth }, p) => deleteDiagram(services, auth, uuid(p.id)));
