/**
 * Feedback messages: one shape and one validator for the website, the mobile app and the
 * server route. Platform-neutral (no DOM, no Node APIs) so the app can share it.
 */

export type FeedbackKind = 'idea' | 'bug' | 'other';
export const FEEDBACK_KINDS: FeedbackKind[] = ['idea', 'bug', 'other'];
export type FeedbackSource = 'web' | 'app';

export interface FeedbackInput {
  kind: FeedbackKind;
  message: string;
  /** Optional, only so the owner can reply. */
  email?: string;
  /** Where it was sent from, e.g. "/app" or "Settings". */
  page?: string;
  locale?: string;
  source: FeedbackSource;
  /** Honeypot: a hidden field people never fill in; bots do. */
  website?: string;
  /** Milliseconds the form was open before sending; very fast submissions are bots. */
  elapsed?: number;
  /** Optional screenshot, as a JPEG data URL captured and shrunk by the browser. */
  image?: string;
}

export const FEEDBACK_LIMITS = { minMessage: 5, maxMessage: 2000, maxEmail: 200, maxPage: 200, maxImageChars: 1_400_000 } as const;
/** Anything sent faster than this after opening the form is treated as a bot. */
export const MIN_FILL_MS = 2500;

export type FeedbackError = 'message-short' | 'message-long' | 'email' | 'image' | 'invalid';

const IMAGE_RE = /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/;

/** True for an acceptable screenshot: a base64 JPEG data URL (starting with the JPEG magic bytes), about 1 MB at most. */
export function isImageDataUrl(s: string): boolean {
  return s.length <= FEEDBACK_LIMITS.maxImageChars && IMAGE_RE.test(s);
}

const EMAIL_RE = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/;

export function isEmail(s: string): boolean {
  return s.length <= FEEDBACK_LIMITS.maxEmail && EMAIL_RE.test(s);
}

/** Checks and normalises a message. Returns the clean value or the first problem found. */
export function validateFeedback(raw: unknown): { ok: true; value: FeedbackInput } | { ok: false; error: FeedbackError } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, error: 'invalid' };
  const r = raw as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === 'string' ? v : '');
  const kind = FEEDBACK_KINDS.includes(r.kind as FeedbackKind) ? (r.kind as FeedbackKind) : 'other';
  const source: FeedbackSource = r.source === 'app' ? 'app' : 'web';
  // Control characters (except new lines and tabs) are dropped; they have no business in a message.
  // eslint-disable-next-line no-control-regex
  const message = str(r.message).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim();
  if (message.length < FEEDBACK_LIMITS.minMessage) return { ok: false, error: 'message-short' };
  if (message.length > FEEDBACK_LIMITS.maxMessage) return { ok: false, error: 'message-long' };
  const email = str(r.email).trim();
  if (email && !isEmail(email)) return { ok: false, error: 'email' };
  const image = str(r.image);
  if (image && !isImageDataUrl(image)) return { ok: false, error: 'image' };
  const oneLine = (s: string, max: number) => s.replace(/[\r\n\t]+/g, ' ').trim().slice(0, max) || undefined;
  return {
    ok: true,
    value: {
      kind,
      message,
      email: email || undefined,
      page: oneLine(str(r.page), FEEDBACK_LIMITS.maxPage),
      locale: oneLine(str(r.locale), 10),
      source,
      website: str(r.website) || undefined,
      elapsed: typeof r.elapsed === 'number' && Number.isFinite(r.elapsed) ? r.elapsed : undefined,
      image: image || undefined,
    },
  };
}

/** True for submissions that look automated (honeypot filled, or sent impossibly fast). */
export function looksLikeBot(f: FeedbackInput): boolean {
  return Boolean(f.website) || (f.elapsed !== undefined && f.elapsed < MIN_FILL_MS);
}
