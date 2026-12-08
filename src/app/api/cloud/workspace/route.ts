import { cloudRoute } from '@/server/cloud-api';
import { getWorkspace } from '@/modules/accounts/use-cases';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** The signed-in user, their terms status, plan entitlements and every project they can work in. */
export const GET = cloudRoute((_req, { services, auth }) => getWorkspace(services, auth));
