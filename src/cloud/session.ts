'use client';
/**
 * Sign-in state for the website pages (home, templates, workspace, reports). Lighter than the
 * studio's controller: no sync engine, and the Supabase library is loaded only for visitors
 * who have a session cookie (or when they choose to sign in).
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { cloudEnabled, SUPABASE_KEY, SUPABASE_URL } from './config';

let client: Promise<SupabaseClient> | null = null;

export function siteClient(): Promise<SupabaseClient> {
  client ??= import('@supabase/ssr').then((m) => m.createBrowserClient(SUPABASE_URL, SUPABASE_KEY));
  return client;
}

/** True when this browser holds a Supabase session cookie (it may still be expired). */
export function hasSessionCookie(): boolean {
  return typeof document !== 'undefined' && /(?:^|;\s*)sb-[^=;]+-auth-token(?:\.0)?=/.test(document.cookie);
}

export interface SiteUser { id: string; email: string | null; name: string | null }

/** The signed-in user, verified with Supabase; null for visitors (without loading Supabase). */
export async function currentUser(): Promise<SiteUser | null> {
  if (!cloudEnabled() || !hasSessionCookie()) return null;
  try {
    const { data } = await (await siteClient()).auth.getUser();
    const u = data.user;
    if (!u) return null;
    const meta = (u.user_metadata ?? {}) as Record<string, unknown>;
    const name = typeof meta.full_name === 'string' ? meta.full_name : typeof meta.name === 'string' ? meta.name : null;
    return { id: u.id, email: u.email ?? null, name };
  } catch {
    return null;
  }
}

export async function siteSignIn(next: string) {
  const { error } = await (await siteClient()).auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error) throw error;
}

export async function siteSignOut() {
  await (await siteClient()).auth.signOut().catch(() => {});
}
