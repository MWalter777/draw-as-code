import { cloudRoute, readJson } from '@/server/cloud-api';
import { parseAcceptInvitation } from '@/contracts/requests';
import { acceptInvitation } from '@/modules/memberships/use-cases';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Accepts an invitation link for the signed-in user (their verified email must match). */
export const POST = cloudRoute(async (req, { services, auth }) => acceptInvitation(services, auth, parseAcceptInvitation(await readJson(req, 1024))));
