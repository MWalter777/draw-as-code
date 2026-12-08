import { cloudRoute, query } from '@/server/cloud-api';
import { deleteAccount } from '@/modules/accounts/use-cases';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Deletes the signed-in user's account and everything they own (?confirm=DELETE), then ends the session. */
export const DELETE = cloudRoute(async (req, { services, auth, signOutHere }) => {
  const r = await deleteAccount(services, auth, query(req, 'confirm') ?? '');
  await signOutHere();
  return r;
});
