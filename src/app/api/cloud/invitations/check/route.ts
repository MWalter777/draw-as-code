import { cloudRoute, readJson } from '@/server/cloud-api';
import { parseAcceptInvitation } from '@/contracts/requests';
import { checkInvitation } from '@/modules/memberships/use-cases';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Before accepting: whether the invitation link is pending and meant for the signed-in account. */
export const POST = cloudRoute(async (req, { services, auth }) => checkInvitation(services, auth, parseAcceptInvitation(await readJson(req, 1024))));
