import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { looksLikeBot, validateFeedback } from '../src/feedback/validate';
import { FeedbackLimiter, feedbackEmail, sendFeedback } from '../src/feedback/server';

const good = { kind: 'idea', message: 'Please add sequence diagrams', source: 'web', elapsed: 9000 };

describe('feedback validation', () => {
  it('accepts a normal message and cleans it', () => {
    const v = validateFeedback({ ...good, message: '  Hi\u0000 there, nice tool  ', email: ' me@example.com ', page: '/app\n/x' });
    expect(v.ok).toBe(true);
    if (!v.ok) return;
    expect(v.value.message).toBe('Hi there, nice tool');
    expect(v.value.email).toBe('me@example.com');
    expect(v.value.page).toBe('/app /x');
  });

  it('rejects short, long, bad email and non-objects', () => {
    expect(validateFeedback({ ...good, message: 'hey' })).toEqual({ ok: false, error: 'message-short' });
    expect(validateFeedback({ ...good, message: 'x'.repeat(2001) })).toEqual({ ok: false, error: 'message-long' });
    expect(validateFeedback({ ...good, email: 'not-an-email' })).toEqual({ ok: false, error: 'email' });
    expect(validateFeedback({ ...good, email: 'a@b.co\nBcc: x@y.z' })).toEqual({ ok: false, error: 'email' });
    expect(validateFeedback('nope')).toEqual({ ok: false, error: 'invalid' });
    expect(validateFeedback([1])).toEqual({ ok: false, error: 'invalid' });
  });

  it('accepts a small screenshot and rejects anything else', () => {
    const jpg = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
    const v = validateFeedback({ ...good, image: jpg });
    expect(v.ok && v.value.image).toBe(jpg);
    // Only the browser's own JPEG capture is accepted: no PNG/SVG/HTML, and the bytes must start like a JPEG.
    expect(validateFeedback({ ...good, image: 'data:image/png;base64,iVBORw0KGgo=' })).toEqual({ ok: false, error: 'image' });
    expect(validateFeedback({ ...good, image: 'data:image/svg+xml;base64,PHN2Zz4=' })).toEqual({ ok: false, error: 'image' });
    expect(validateFeedback({ ...good, image: 'data:image/jpeg;base64,PGh0bWw+' })).toEqual({ ok: false, error: 'image' });
    expect(validateFeedback({ ...good, image: 'data:text/html;base64,PGI+' })).toEqual({ ok: false, error: 'image' });
    expect(validateFeedback({ ...good, image: 'javascript:alert(1)' })).toEqual({ ok: false, error: 'image' });
    expect(validateFeedback({ ...good, image: 'data:image/jpeg;base64,/9j/' + 'A'.repeat(1_400_001) })).toEqual({ ok: false, error: 'image' });
  });

  it('unknown kinds become "other"', () => {
    const v = validateFeedback({ ...good, kind: 'spam' });
    expect(v.ok && v.value.kind).toBe('other');
  });

  it('spots bots: honeypot filled or sent too fast', () => {
    const ok = validateFeedback(good);
    const honey = validateFeedback({ ...good, website: 'http://spam' });
    const fast = validateFeedback({ ...good, elapsed: 300 });
    expect(ok.ok && looksLikeBot(ok.value)).toBe(false);
    expect(honey.ok && looksLikeBot(honey.value)).toBe(true);
    expect(fast.ok && looksLikeBot(fast.value)).toBe(true);
  });
});

describe('feedback rate limit', () => {
  it('allows a few per IP per window, then blocks; the window slides', () => {
    const l = new FeedbackLimiter({ perWindow: 2, windowMs: 1000, perDay: 5, globalPerDay: 100 });
    expect(l.check('1.1.1.1', 0)).toBeNull();
    expect(l.check('1.1.1.1', 10)).toBeNull();
    expect(l.check('1.1.1.1', 20)).toBe('ip');
    expect(l.check('2.2.2.2', 20)).toBeNull(); // other people are not affected
    expect(l.check('1.1.1.1', 1500)).toBeNull();
  });

  it('caps per IP per day and overall per day', () => {
    const l = new FeedbackLimiter({ perWindow: 100, windowMs: 1000, perDay: 3, globalPerDay: 4 });
    for (let i = 0; i < 3; i++) expect(l.check('a', i)).toBeNull();
    expect(l.check('a', 10)).toBe('ip');
    expect(l.check('b', 10)).toBeNull();
    expect(l.check('c', 10)).toBe('global');
  });
});

describe('feedback email', () => {
  it('escapes HTML and includes the details', () => {
    const v = validateFeedback({ ...good, kind: 'bug', message: 'Broken <script>alert(1)</script>', email: 'me@example.com', page: '/app', locale: 'es' });
    if (!v.ok) throw new Error('invalid');
    const m = feedbackEmail(v.value, new Date('2026-11-30T12:00:00Z'));
    expect(m.subject).toMatch(/^\[draw-as-code\] Bug: Broken/);
    expect(m.html).not.toContain('<script>');
    expect(m.html).toContain('&lt;script&gt;');
    expect(m.text).toContain('From: me@example.com');
    expect(m.text).toContain('Sent from: Website · /app');
  });

  it('sends through Resend with reply-to', async () => {
    const v = validateFeedback({ ...good, email: 'me@example.com' });
    if (!v.ok) throw new Error('invalid');
    const fetchMock = vi.fn(async () => new Response('{}', { status: 200 }));
    await sendFeedback(v.value, { RESEND_API_KEY: 're_test', FEEDBACK_TO: 'owner@example.com' } as unknown as NodeJS.ProcessEnv, fetchMock as unknown as typeof fetch);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.resend.com/emails');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer re_test');
    const body = JSON.parse(init.body as string);
    expect(body.to).toEqual(['owner@example.com']);
    expect(body.reply_to).toBe('me@example.com');
    expect(body.attachments).toBeUndefined();
  });

  it('attaches the screenshot', async () => {
    const v = validateFeedback({ ...good, image: 'data:image/jpeg;base64,/9j/4AAQ' });
    if (!v.ok) throw new Error('invalid');
    const fetchMock = vi.fn(async () => new Response('{}', { status: 200 }));
    await sendFeedback(v.value, { RESEND_API_KEY: 'k', FEEDBACK_TO: 'o@example.com' } as unknown as NodeJS.ProcessEnv, fetchMock as unknown as typeof fetch);
    const body = JSON.parse((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(body.attachments).toEqual([{ filename: 'screenshot.jpg', content: '/9j/4AAQ' }]);
    expect(body.text).toContain('Screenshot: attached');
  });
});

describe('POST /api/feedback', () => {
  const env = { ...process.env };
  beforeEach(() => { vi.resetModules(); });
  afterEach(() => { process.env = { ...env }; vi.unstubAllGlobals(); });

  const post = (body: unknown, headers: Record<string, string> = {}) =>
    new Request('https://drawascode.com/api/feedback', { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': '9.9.9.9', ...headers }, body: JSON.stringify(body) });

  it('emails a valid message, rejects other sites and bad input, and rate limits', async () => {
    process.env.RESEND_API_KEY = 're_test';
    process.env.FEEDBACK_TO = 'owner@example.com';
    const fetchMock = vi.fn(async () => new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const { POST } = await import('../src/app/api/feedback/route');

    expect((await POST(post(good, { origin: 'https://evil.example' }))).status).toBe(403);
    expect((await POST(post({ ...good, message: 'x' }))).status).toBe(400);

    const bot = await POST(post({ ...good, website: 'spam' }));
    expect(bot.status).toBe(200);
    expect(fetchMock).not.toHaveBeenCalled();

    for (let i = 0; i < 3; i++) expect((await POST(post(good, { origin: 'https://drawascode.com' }))).status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    const limited = await POST(post(good));
    expect(limited.status).toBe(429);
    expect(await limited.json()).toEqual({ ok: false, error: 'rate-limited' });
  });

  it('says so when email is not configured in production', async () => {
    delete process.env.RESEND_API_KEY;
    vi.stubEnv('NODE_ENV', 'production');
    const { POST } = await import('../src/app/api/feedback/route');
    const res = await POST(post(good, { 'x-forwarded-for': '8.8.8.8' }));
    expect(res.status).toBe(503);
    vi.unstubAllEnvs();
  });
});
