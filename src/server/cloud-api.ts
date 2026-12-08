import 'server-only';
/**
 * Next.js adapter for the cloud API (presentation layer). Everything HTTP lives here: the
 * same-origin and JSON checks, body size limits, building the AuthContext from the session
 * cookie, wiring the Supabase services, and turning AppError into `{ error }` responses.
 * Route handlers only parse the request with the shared contract and call one use case.
 * A NestJS backend would replace exactly this file (see docs/architecture/future-nestjs-migration.md).
 */
import { cloudEnabled, TERMS_VERSION } from '../cloud/config';
import { MAX_DIAGRAM_BYTES } from '../cloud/limits';
import type { CloudServices } from '../modules/ports';
import { AppError, HTTP_STATUS, fail } from '../modules/shared/errors';
import type { AuthContext } from '../modules/shared/auth';
import { fromDb, type PgError } from '../infrastructure/supabase/errors';
import { createSupabaseServices, supabaseAuthContext } from '../infrastructure/supabase/services';
import { SITE_URL } from '../seo/site';
import { supabaseServer, supabaseService } from './supabase';

export { fail };

/** Browsers send Origin on cross-site writes; only our own site may change data. */
function sameOrigin(req: Request): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return true;
  const own = new URL(req.url).origin;
  return origin === own || origin === SITE_URL;
}

export interface RouteCtx {
  auth: AuthContext;
  services: CloudServices;
  /** Ends the session in this browser (clears the auth cookies). */
  signOutHere(): Promise<void>;
}

type Handler<P> = (req: Request, ctx: RouteCtx, params: P) => Promise<unknown>;

/**
 * Wraps a cloud API handler: cloud configured, same-origin JSON writes, a signed-in user
 * (unless `auth: false`), errors mapped to `{ error }` with the contract's status, never cached.
 */
export function cloudRoute<P = Record<string, string>>(handler: Handler<P>, opts: { auth?: boolean } = {}) {
  return async (req: Request, route: { params: Promise<P> }): Promise<Response> => {
    const headers = { 'Cache-Control': 'no-store' };
    try {
      if (!cloudEnabled()) throw fail('not_configured');
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        if (!sameOrigin(req)) throw fail('forbidden');
        const type = req.headers.get('content-type') ?? '';
        if (req.method !== 'DELETE' && !type.startsWith('application/json')) throw fail('invalid');
      }
      const sb = await supabaseServer();
      const auth = await supabaseAuthContext(sb);
      if (!auth.authenticated && opts.auth !== false) throw fail('unauthenticated');
      const services = createSupabaseServices(sb, { service: supabaseService(), termsVersion: TERMS_VERSION });
      const signOutHere = async () => { await sb.auth.signOut({ scope: 'local' }).catch(() => {}); };
      const out = await handler(req, { auth, services, signOutHere }, await route.params);
      return Response.json(out ?? { ok: true }, { headers });
    } catch (e) {
      const err = e instanceof AppError ? e : fromDb(e as PgError);
      return Response.json({ error: err.code, ...err.extra }, { status: HTTP_STATUS[err.code], headers });
    }
  };
}

/** Reads a JSON object body of at most `max` bytes (checked before parsing). */
export async function readJson(req: Request, max: number): Promise<Record<string, unknown>> {
  if (Number(req.headers.get('content-length') ?? 0) > max) throw fail('too_large', { limit: MAX_DIAGRAM_BYTES });
  const text = await req.text();
  if (new TextEncoder().encode(text).length > max) throw fail('too_large', { limit: MAX_DIAGRAM_BYTES });
  try {
    const v = JSON.parse(text);
    if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error();
    return v as Record<string, unknown>;
  } catch {
    throw fail('invalid');
  }
}

/** Room for the diagram plus the request's other fields. */
export const DIAGRAM_BODY_MAX = MAX_DIAGRAM_BYTES + 64 * 1024;

export const query = (req: Request, name: string) => new URL(req.url).searchParams.get(name);
