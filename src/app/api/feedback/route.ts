import { looksLikeBot, validateFeedback } from '@/feedback/validate';
import { clientIp, FeedbackLimiter, feedbackConfigured, sendFeedback } from '@/feedback/server';
import { SITE_URL } from '@/seo/site';

export const runtime = 'nodejs';

const limiter = new FeedbackLimiter();
/** Room for a ~1 MB screenshot; Vercel's own limit is 4.5 MB. */
const MAX_BYTES = 1_500_000;

/** Browsers send an Origin header; only our own site may post. The mobile app sends none. */
function originAllowed(req: Request): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return true;
  const own = new URL(req.url).origin;
  return origin === own || origin === SITE_URL || (process.env.NODE_ENV !== 'production' && /^http:\/\/localhost(:\d+)?$/.test(origin));
}

const fail = (error: string, status: number) => Response.json({ ok: false, error }, { status });

export async function POST(req: Request) {
  if (!originAllowed(req)) return fail('forbidden', 403);
  if (Number(req.headers.get('content-length') ?? 0) > MAX_BYTES) return fail('too-large', 413);
  const text = await req.text();
  if (text.length > MAX_BYTES) return fail('too-large', 413);
  let body: unknown;
  try { body = JSON.parse(text); } catch { return fail('invalid', 400); }

  const v = validateFeedback(body);
  if (!v.ok) return fail(v.error, 400);
  // Bots get a normal-looking answer so they don't learn to adapt; nothing is sent.
  if (looksLikeBot(v.value)) return Response.json({ ok: true });

  const limited = limiter.check(clientIp(req));
  if (limited) return fail('rate-limited', 429);

  if (!feedbackConfigured()) {
    if (process.env.NODE_ENV !== 'production') {
      console.info('[feedback] (not emailed: RESEND_API_KEY / FEEDBACK_TO not set)', v.value);
      return Response.json({ ok: true, dev: true });
    }
    return fail('not-configured', 503);
  }
  try {
    await sendFeedback(v.value);
    return Response.json({ ok: true });
  } catch (e) {
    console.error('[feedback] send failed', (e as Error).message);
    return fail('send-failed', 502);
  }
}
