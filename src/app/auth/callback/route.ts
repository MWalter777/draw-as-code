import { NextResponse } from 'next/server';
import { cloudEnabled } from '@/cloud/config';
import { safeNext } from '@/cloud/redirect';
import { supabaseServer } from '@/server/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * OAuth return address (Google, GitHub): exchanges the one-time code for a session (PKCE:
 * the code only works with the verifier this browser stored when the sign-in started) and
 * sets the session cookies. Errors go back to the studio with a flag, never with details.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const next = safeNext(url.searchParams.get('next'));
  const back = (path: string) => NextResponse.redirect(new URL(path, url.origin), { status: 303 });
  if (!cloudEnabled()) return back('/app');
  const code = url.searchParams.get('code');
  if (!code || url.searchParams.get('error')) return back(`${next}${next.includes('?') ? '&' : '?'}auth_error=1`);
  const sb = await supabaseServer();
  const { error } = await sb.auth.exchangeCodeForSession(code);
  if (error) return back(`${next}${next.includes('?') ? '&' : '?'}auth_error=1`);
  return back(next);
}
