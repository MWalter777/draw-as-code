import type { DatabaseProbe } from '../ports';

/**
 * Backend health for the studio's status indicator: 'ok' when the database answers,
 * 'degraded' when the backend answers but the database does not, 'disabled' when cloud
 * storage is not configured (guest mode only).
 */
export async function checkHealth(probe: DatabaseProbe | null): Promise<{ status: 'ok' | 'degraded' | 'disabled' }> {
  if (!probe) return { status: 'disabled' };
  return { status: (await probe.ping()) ? 'ok' : 'degraded' };
}
