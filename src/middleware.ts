import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';

/**
 * 1. The base URL: "/" (and "/es") shows the studio to signed-in users, at that same address
 *    (a rewrite, not a redirect), and sends everyone else to the landing page ("/home",
 *    "/es/home"). The redirect is temporary (307) because the answer depends on the visitor.
 * 2. Keeps a signed-in session fresh: when the access token has expired, Supabase uses the
 *    refresh token and the new cookies are written to the response (Server Components cannot
 *    write cookies themselves).
 * Visitors without a Supabase session cookie are decided without any network call.
 */
export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const root = pathname === '/' || pathname === '/es';
  const toHome = () => NextResponse.redirect(new URL(`${pathname === '/es' ? '/es' : ''}/home${search}`, request.url), 307);

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key || !request.cookies.getAll().some((c) => c.name.startsWith('sb-'))) return root ? toHome() : NextResponse.next();

  const refreshed: { name: string; value: string; options: Parameters<NextResponse['cookies']['set']>[2] }[] = [];
  const sb = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const c of list) { request.cookies.set(c.name, c.value); refreshed.push(c); }
      },
    },
  });
  // Verifies the token (and refreshes it if needed). Must run before anything reads the session.
  let signedIn = false;
  try { signedIn = !!(await sb.auth.getClaims()).data?.claims?.sub; } catch { signedIn = false; }

  const response = !root
    ? NextResponse.next({ request })
    : signedIn
      ? NextResponse.rewrite(new URL(`/app${search}`, request.url), { request })
      : toHome();
  for (const c of refreshed) response.cookies.set(c.name, c.value, c.options);
  return response;
}

export const config = {
  matcher: ['/', '/es', '/app', '/admin/:path*', '/admin', '/api/cloud/:path*', '/invite/:path*', '/projects', '/reports', '/reports/:path*', '/p/:path*', '/auth/:path*'],
};
