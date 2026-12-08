import { cloudRoute, DIAGRAM_BODY_MAX, readJson } from '@/server/cloud-api';
import { parseCreateDiagram } from '@/contracts/requests';
import { createDiagram } from '@/modules/diagrams/use-cases';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Creates a diagram in a project. Idempotent: the client chooses the id (and `sourceLocalId`
 * for diagrams migrated from the browser), so a retry returns the first result.
 */
export const POST = cloudRoute(async (req, { services, auth }) => createDiagram(services, auth, parseCreateDiagram(await readJson(req, DIAGRAM_BODY_MAX))));
