import { cloudRoute, readJson } from '@/server/cloud-api';
import { parseAcceptTerms } from '@/contracts/requests';
import { acceptTerms } from '@/modules/accounts/use-cases';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Records that the user accepted the current terms and privacy policy (the time is set by the database). */
export const POST = cloudRoute(async (req, { services, auth }) => acceptTerms(services, auth, parseAcceptTerms(await readJson(req, 1024))));
