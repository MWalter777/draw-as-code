import type { Workspace } from '../../contracts/dto';
import type { AcceptTermsRequest } from '../../contracts/requests';
import type { CloudServices } from '../ports';
import { requireUser, type AuthContext } from '../shared/auth';
import { fail } from '../shared/errors';
import { listProjects } from '../projects/use-cases';

/** Writes need the current terms accepted (recorded with version and time). */
export async function ensureTermsAccepted(s: CloudServices, userId: string): Promise<void> {
  if (!(await s.accounts.hasAcceptedTerms(userId, s.termsVersion))) throw fail('terms_required', { termsVersion: s.termsVersion });
}

/** The signed-in user, their terms status, plan entitlements and every project they can work in. */
export async function getWorkspace(s: CloudServices, auth: AuthContext): Promise<Workspace> {
  const userId = requireUser(auth);
  const [identity, profile, termsAccepted, projects] = await Promise.all([
    s.accounts.identity(),
    s.accounts.profile(userId),
    s.accounts.latestTermsVersion(userId),
    listProjects(s, auth),
  ]);
  if (!identity || identity.id !== userId) throw fail('unauthenticated');
  return {
    user: { id: identity.id, email: identity.email, firstName: profile?.firstName ?? null, lastName: profile?.lastName ?? null, providers: identity.providers },
    termsVersion: s.termsVersion,
    termsAccepted,
    projects,
    entitlements: s.entitlements(userId),
  };
}

export async function acceptTerms(s: CloudServices, auth: AuthContext, req: AcceptTermsRequest): Promise<{ ok: true; termsVersion: string }> {
  const userId = requireUser(auth);
  // Only the current version can be accepted: the user must have been shown that text.
  if (req.version !== s.termsVersion) throw fail('invalid', { termsVersion: s.termsVersion });
  await s.accounts.acceptTerms(userId, s.termsVersion);
  return { ok: true, termsVersion: s.termsVersion };
}

/**
 * Deletes the account; the database cascades remove profile, projects, diagrams, memberships
 * and invitations (diagrams created in other people's projects stay there). Irreversible, so
 * it needs the typed confirmation and a fresh check of the identity with the provider.
 */
export async function deleteAccount(s: CloudServices, auth: AuthContext, confirm: string): Promise<{ ok: true }> {
  const userId = requireUser(auth);
  if (confirm !== 'DELETE') throw fail('invalid', { field: 'confirm' });
  if (!s.accountAdmin) throw fail('not_configured');
  const identity = await s.accounts.identity();
  if (!identity || identity.id !== userId) throw fail('unauthenticated');
  await s.accountAdmin.deleteUser(userId);
  return { ok: true };
}
