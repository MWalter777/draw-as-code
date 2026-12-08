import { cloudRoute, readJson } from '@/server/cloud-api';
import { parseCreateReport } from '@/contracts/requests';
import { createReport, listReports } from '@/modules/reports/use-cases';
import { PLANS } from '@/modules/plans/entitlements';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Reports the caller owns or was invited to (metadata only). */
export const GET = cloudRoute(async (_req, { services, auth }) => listReports(services, auth));

/** Creates a report (from scratch or from a template the client filled in). */
export const POST = cloudRoute(async (req, { services, auth }) => createReport(services, auth, parseCreateReport(await readJson(req, PLANS.free.maxReportBytes + 64 * 1024))));
