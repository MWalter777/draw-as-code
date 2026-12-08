import { cloudRoute, readJson } from '@/server/cloud-api';
import { parseSaveReport, parseUpdateReport, uuid } from '@/contracts/requests';
import { deleteReport, getReport, saveReport, updateReport } from '@/modules/reports/use-cases';
import { PLANS } from '@/modules/plans/entitlements';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type P = { id: string };

/** A report: anyone for public ones, the team for private ones. */
export const GET = cloudRoute<P>(async (_req, { services, auth }, p) => getReport(services, auth, uuid(p.id)), { auth: false });

/** Saves a new version (owner or editor); a stale baseVersion answers 409 conflict. */
export const PUT = cloudRoute<P>(async (req, { services, auth }, p) => saveReport(services, auth, uuid(p.id), parseSaveReport(await readJson(req, PLANS.free.maxReportBytes + 64 * 1024))));

/** Changes who can see it (owner). */
export const PATCH = cloudRoute<P>(async (req, { services, auth }, p) => updateReport(services, auth, uuid(p.id), parseUpdateReport(await readJson(req, 1024))));

/** Deletes it (owner). */
export const DELETE = cloudRoute<P>(async (_req, { services, auth }, p) => deleteReport(services, auth, uuid(p.id)));
