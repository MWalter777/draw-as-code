import type { SupabaseClient } from '@supabase/supabase-js';
import type { CloudServices } from '../../modules/ports';
import { authFromClaims, type AuthContext } from '../../modules/shared/auth';
import { entitlementsFor } from '../../modules/plans/entitlements';
import {
  SupabaseAccountAdmin, SupabaseAccountRepository, SupabaseDiagramRepository, SupabaseMembershipRepository, SupabaseProjectRepository, SupabaseReportRepository,
} from './repositories';

/**
 * Composition root for one request: wires the Supabase repositories into the services the
 * use cases receive. `sb` is the caller's client (RLS applies); `service` is the optional
 * service-role client, used only for account deletion.
 */
export function createSupabaseServices(sb: SupabaseClient, opts: { service: SupabaseClient | null; termsVersion: string }): CloudServices {
  return {
    projects: new SupabaseProjectRepository(sb),
    diagrams: new SupabaseDiagramRepository(sb),
    memberships: new SupabaseMembershipRepository(sb),
    reports: new SupabaseReportRepository(sb),
    accounts: new SupabaseAccountRepository(sb),
    accountAdmin: opts.service ? new SupabaseAccountAdmin(opts.service) : null,
    termsVersion: opts.termsVersion,
    // Everyone is on the Free plan today; a subscription lookup would go here.
    entitlements: () => entitlementsFor('free'),
  };
}

/** Verifies the caller's JWT (signature and expiry) and turns its claims into an AuthContext. */
export async function supabaseAuthContext(sb: SupabaseClient): Promise<AuthContext> {
  try {
    const { data, error } = await sb.auth.getClaims();
    if (error) return authFromClaims(null);
    return authFromClaims(data?.claims as { sub?: unknown; email?: unknown } | undefined);
  } catch {
    return authFromClaims(null);
  }
}
