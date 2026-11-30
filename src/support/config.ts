/**
 * "Support the project" links. Set them in `.env.local` (or your host's environment):
 *
 *   NEXT_PUBLIC_SUPPORT_KOFI=https://ko-fi.com/your-name
 *   NEXT_PUBLIC_SUPPORT_BMC=https://buymeacoffee.com/your-name
 *   NEXT_PUBLIC_SUPPORT_PAYPAL=https://paypal.me/your-name
 *   NEXT_PUBLIC_SUPPORT_STRIPE=https://buy.stripe.com/xxxx         (Stripe Payment Link: cards, Apple/Google Pay)
 *   NEXT_PUBLIC_SUPPORT_PATREON=https://patreon.com/your-name      (optional, hidden until set)
 *   NEXT_PUBLIC_SUPPORT_GITHUB=https://github.com/sponsors/you     (optional, hidden until set)
 *
 * Until a link is set it is shown as a disabled placeholder, so the button and the dialog can
 * be tried out before any account exists. Restart `npm run dev` after editing `.env.local`.
 */

export type SupportProvider = 'kofi' | 'bmc' | 'paypal' | 'stripe' | 'patreon' | 'github';

export interface SupportLink {
  id: SupportProvider;
  name: string;
  /** The configured https URL, or undefined while it is still a placeholder. */
  url?: string;
  /** Environment variable that sets it (shown to the site owner while it is missing). */
  env: string;
  /** Lets people give every month, not just once. */
  monthly: boolean;
  /** Placeholders for optional providers are not shown at all. */
  optional: boolean;
}

// Next.js only inlines NEXT_PUBLIC_* variables written out literally like this.
const RAW: Record<SupportProvider, string | undefined> = {
  kofi: process.env.NEXT_PUBLIC_SUPPORT_KOFI,
  bmc: process.env.NEXT_PUBLIC_SUPPORT_BMC,
  paypal: process.env.NEXT_PUBLIC_SUPPORT_PAYPAL,
  stripe: process.env.NEXT_PUBLIC_SUPPORT_STRIPE,
  patreon: process.env.NEXT_PUBLIC_SUPPORT_PATREON,
  github: process.env.NEXT_PUBLIC_SUPPORT_GITHUB,
};

/** Only plain https links are accepted, so a typo can't turn into a javascript: or http: link. */
export function safeUrl(v: string | undefined): string | undefined {
  if (!v) return undefined;
  try {
    const u = new URL(v.trim());
    return u.protocol === 'https:' && !u.username && !u.password ? u.toString() : undefined;
  } catch {
    return undefined;
  }
}

const META: Omit<SupportLink, 'url'>[] = [
  { id: 'kofi', name: 'Ko-fi', env: 'NEXT_PUBLIC_SUPPORT_KOFI', monthly: true, optional: false },
  { id: 'bmc', name: 'Buy Me a Coffee', env: 'NEXT_PUBLIC_SUPPORT_BMC', monthly: true, optional: false },
  { id: 'paypal', name: 'PayPal', env: 'NEXT_PUBLIC_SUPPORT_PAYPAL', monthly: false, optional: false },
  { id: 'stripe', name: 'Card · Apple Pay · Google Pay', env: 'NEXT_PUBLIC_SUPPORT_STRIPE', monthly: true, optional: false },
  { id: 'patreon', name: 'Patreon', env: 'NEXT_PUBLIC_SUPPORT_PATREON', monthly: true, optional: true },
  { id: 'github', name: 'GitHub Sponsors', env: 'NEXT_PUBLIC_SUPPORT_GITHUB', monthly: true, optional: true },
];

export function supportLinks(raw: Partial<Record<SupportProvider, string | undefined>> = RAW): SupportLink[] {
  return META.map((m) => ({ ...m, url: safeUrl(raw[m.id]) })).filter((l) => l.url || !l.optional);
}

export const hasSupportLinks = (links = supportLinks()) => links.some((l) => l.url);
