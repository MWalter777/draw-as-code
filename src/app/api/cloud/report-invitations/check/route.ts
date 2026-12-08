import { cloudRoute, readJson } from '@/server/cloud-api';
import { parseAcceptInvitation } from '@/contracts/requests';
import { checkReportInvitation } from '@/modules/reports/use-cases';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Before accepting: is this report invitation pending, and is it for the signed-in account? */
export const POST = cloudRoute(async (req, { services, auth }) => checkReportInvitation(services, auth, parseAcceptInvitation(await readJson(req, 1024))));
