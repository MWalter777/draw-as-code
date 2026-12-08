import { fail } from './errors';

/**
 * Who is calling, as verified by the transport adapter (Next.js today: the Supabase session
 * cookie; a NestJS guard later: the same JWT in a header). Use cases never read cookies,
 * headers or SDK session objects, and never trust a user id sent by the client.
 */
export interface AuthContext {
  userId: string;
  email: string;
  authenticated: boolean;
}

export const ANONYMOUS: AuthContext = Object.freeze({ userId: '', email: '', authenticated: false });

/** Builds a context from verified JWT claims (`sub`, `email`). Anything else is anonymous. */
export function authFromClaims(claims: { sub?: unknown; email?: unknown } | null | undefined): AuthContext {
  const sub = typeof claims?.sub === 'string' ? claims.sub : '';
  if (!sub) return ANONYMOUS;
  return { userId: sub, email: typeof claims?.email === 'string' ? claims.email : '', authenticated: true };
}

/** The signed-in user's id, or an `unauthenticated` error. */
export function requireUser(auth: AuthContext): string {
  if (!auth.authenticated || !auth.userId) throw fail('unauthenticated');
  return auth.userId;
}
