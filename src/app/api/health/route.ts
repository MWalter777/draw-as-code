import { cloudEnabled } from '@/cloud/config';
import { checkHealth } from '@/modules/health/use-cases';
import { SupabaseDatabaseProbe } from '@/infrastructure/supabase/repositories';
import { supabaseAnon } from '@/server/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Health of the backend and its database, polled by the studio's status indicator.
 *   200 { status: 'ok' }        backend and database answer
 *   503 { status: 'degraded' }  backend answers, database does not
 *   200 { status: 'disabled' }  cloud storage is not configured (guest mode only)
 * A failed request (no response at all) means the browser is offline or the backend is down.
 */
export async function GET() {
  const headers = { 'Cache-Control': 'no-store' };
  const { status } = await checkHealth(cloudEnabled() ? new SupabaseDatabaseProbe(supabaseAnon()) : null);
  if (status === 'degraded') return Response.json({ status, database: 'unavailable' }, { status: 503, headers });
  return Response.json({ status }, { headers });
}
