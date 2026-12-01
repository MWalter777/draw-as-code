import 'server-only';
import type { FeedbackInput } from './validate';

/**
 * Server side of the feedback button: rate limits and delivery by email.
 * No database: each message is emailed to the owner (via Resend's HTTP API) and not stored.
 *
 * Environment (set in Vercel › Settings › Environment Variables):
 *   RESEND_API_KEY   API key from resend.com (free tier: 3,000 emails a month, 100 a day)
 *   FEEDBACK_TO      where messages go, e.g. you@gmail.com
 *   FEEDBACK_FROM    optional sender; defaults to Resend's test sender, which can only
 *                    send to the Resend account's own address (fine for this purpose)
 */

export function feedbackConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.RESEND_API_KEY?.trim() && env.FEEDBACK_TO?.trim());
}

/* ---------- rate limiting ---------- */

export interface Limits { perWindow: number; windowMs: number; perDay: number; globalPerDay: number }
export const DEFAULT_LIMITS: Limits = { perWindow: 3, windowMs: 10 * 60_000, perDay: 10, globalPerDay: 200 };
const DAY = 24 * 60 * 60_000;

/**
 * Per-IP and overall limits, kept in the server's memory. On Vercel each instance has its own
 * memory, so these are a speed bump against floods rather than an exact count; Resend's own
 * daily cap and Vercel's firewall sit behind them.
 */
export class FeedbackLimiter {
  private hits = new Map<string, number[]>();
  private global: number[] = [];
  constructor(private limits: Limits = DEFAULT_LIMITS) {}

  /** Records the attempt and returns null when allowed, or a reason when it is over a limit. */
  check(ip: string, now = Date.now()): null | 'ip' | 'global' {
    const L = this.limits;
    this.global = this.global.filter((t) => now - t < DAY);
    if (this.global.length >= L.globalPerDay) return 'global';
    const mine = (this.hits.get(ip) ?? []).filter((t) => now - t < DAY);
    if (mine.length >= L.perDay || mine.filter((t) => now - t < L.windowMs).length >= L.perWindow) {
      this.hits.set(ip, mine);
      return 'ip';
    }
    mine.push(now);
    this.hits.set(ip, mine);
    this.global.push(now);
    if (this.hits.size > 10_000) this.hits.clear();
    return null;
  }
}

export function clientIp(req: Request): string {
  return req.headers.get('x-forwarded-for')?.split(',')[0].trim() || req.headers.get('x-real-ip') || 'local';
}

/* ---------- email ---------- */

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const KIND_LABEL: Record<FeedbackInput['kind'], string> = { idea: 'Idea', bug: 'Bug', other: 'Feedback' };

export function feedbackEmail(f: FeedbackInput, now = new Date()) {
  const first = f.message.split('\n')[0].slice(0, 60);
  const subject = `[draw-as-code] ${KIND_LABEL[f.kind]}: ${first}${f.message.length > first.length ? '…' : ''}`;
  const meta: [string, string | undefined][] = [
    ['Type', KIND_LABEL[f.kind]],
    ['From', f.email ?? '(no email given)'],
    ['Sent from', `${f.source === 'app' ? 'Mobile app' : 'Website'}${f.page ? ` · ${f.page}` : ''}`],
    ['Language', f.locale],
    ['Screenshot', f.image ? 'attached' : undefined],
    ['Time', now.toISOString()],
  ];
  const text = `${f.message}\n\n---\n${meta.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join('\n')}\n`;
  const html = `<div style="font-family:system-ui,sans-serif;font-size:14px;line-height:1.5">`
    + `<p style="white-space:pre-wrap">${esc(f.message)}</p><hr style="border:0;border-top:1px solid #e2e8f0">`
    + `<table style="font-size:12.5px;color:#475569">${meta.filter(([, v]) => v).map(([k, v]) => `<tr><td style="padding-right:12px">${k}</td><td>${esc(v!)}</td></tr>`).join('')}</table></div>`;
  return { subject, text, html };
}

/** Turns a data URL into a Resend attachment (base64 content plus a file name). */
export function imageAttachment(dataUrl: string) {
  const [, type, content] = /^data:image\/(png|jpeg|webp);base64,(.*)$/.exec(dataUrl)!;
  return { filename: `screenshot.${type === 'jpeg' ? 'jpg' : type}`, content };
}

export async function sendFeedback(f: FeedbackInput, env: NodeJS.ProcessEnv = process.env, fetchImpl: typeof fetch = fetch): Promise<void> {
  const { subject, text, html } = feedbackEmail(f);
  const res = await fetchImpl('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: env.FEEDBACK_FROM?.trim() || 'draw-as-code feedback <onboarding@resend.dev>',
      to: env.FEEDBACK_TO!.split(',').map((s) => s.trim()).filter(Boolean),
      subject,
      text,
      html,
      ...(f.email ? { reply_to: f.email } : {}),
      ...(f.image ? { attachments: [imageAttachment(f.image)] } : {}),
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Email service answered ${res.status}`);
}
