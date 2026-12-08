/**
 * Supabase settings. Both values are public by design (the publishable key only allows what
 * Row Level Security allows). Without them the site runs exactly as before: guest mode only,
 * no sign-in, no cloud. The service role key is read only in src/server/supabase.ts.
 */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';

/**
 * Sign-in providers turned on in Supabase (Authentication → Sign In / Providers). Add 'github'
 * here after configuring GitHub there: offering a provider that is off fails with
 * "Unsupported provider: provider is not enabled".
 */
export type AuthProvider = 'google' | 'github';
export const AUTH_PROVIDERS: readonly AuthProvider[] = ['google'];

export function cloudEnabled(): boolean {
  return /^https?:\/\/\S+$/.test(SUPABASE_URL) && SUPABASE_KEY.length > 20;
}

/** Bump with the legal texts: users are asked to accept again before saving to the cloud. */
export { LEGAL_VERSION as TERMS_VERSION } from '../i18n/legal';
