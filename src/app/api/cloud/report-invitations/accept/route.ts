import { cloudRoute, readJson } from '@/server/cloud-api';
import { parseAcceptInvitation } from '@/contracts/requests';
import { acceptReportInvitation } from '@/modules/reports/use-cases';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Joins a report with the invited role. */
export const POST = cloudRoute(async (req, { services, auth }) => acceptReportInvitation(services, auth, parseAcceptInvitation(await readJson(req, 1024))));
