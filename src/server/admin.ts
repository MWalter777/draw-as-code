import 'server-only';
import type { User } from '@supabase/supabase-js';
import { supabaseServer } from './supabase';
import { cloudEnabled } from '../cloud/config';

/**
 * Whether `user` is the administrator named in ADMIN_EMAIL. Requires a verified email and
 * compares case-insensitively. No ADMIN_EMAIL (or an empty one) means nobody is admin.
 */
export function isAdmin(user: Pick<User, 'email' | 'email_confirmed_at'> | null | undefined, adminEmail: string | undefined): boolean {
  const want = (adminEmail ?? '').trim().toLowerCase();
  if (!want || !want.includes('@') || !user?.email || !user.email_confirmed_at) return false;
  return user.email.trim().toLowerCase() === want;
}

/**
 * The admin user for this request, or null. Asks Supabase Auth for the user (getUser checks
 * the session with the Auth server, so a revoked session or unverified email is caught).
 */
export async function requireAdmin(): Promise<User | null> {
  if (!cloudEnabled()) return null;
  const sb = await supabaseServer();
  const { data, error } = await sb.auth.getUser();
  if (error || !data.user) return null;
  return isAdmin(data.user, process.env.ADMIN_EMAIL) ? data.user : null;
}
