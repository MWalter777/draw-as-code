// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const getClaims = vi.fn();
vi.mock('@supabase/ssr', () => ({
  createServerClient: (_u: string, _k: string, opts: { cookies: { setAll: (l: { name: string; value: string; options: object }[]) => void } }) => ({
    auth: { getClaims: async () => { opts.cookies.setAll([{ name: 'sb-x-auth-token', value: 'refreshed', options: { path: '/' } }]); return getClaims(); } },
  }),
}));

const req = (path: string, cookie = false) => new NextRequest(new URL(path, 'https://drawascode.com'), { headers: cookie ? { cookie: 'sb-x-auth-token=old' } : {} });
const env = { NEXT_PUBLIC_SUPABASE_URL: 'https://x.supabase.co', NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'pk' };

describe('base URL routing', () => {
  beforeEach(() => { getClaims.mockReset(); for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v); });
  afterEach(() => vi.unstubAllEnvs());

  it('guests are sent to /home (keeping the query), without any network call', async () => {
    const { middleware } = await import('../src/middleware');
    const r = await middleware(req('/?utm_source=x'));
    expect(r.status).toBe(307);
    expect(r.headers.get('location')).toBe('https://drawascode.com/home?utm_source=x');
    expect((await middleware(req('/es'))).headers.get('location')).toBe('https://drawascode.com/es/home');
    expect(getClaims).not.toHaveBeenCalled();
  });

  it('signed-in users see the studio at "/" (rewrite, the address stays), with refreshed cookies', async () => {
    getClaims.mockResolvedValue({ data: { claims: { sub: 'u1' } }, error: null });
    const { middleware } = await import('../src/middleware');
    const r = await middleware(req('/?signed_in=1', true));
    expect(r.status).toBe(200);
    expect(r.headers.get('x-middleware-rewrite')).toBe('https://drawascode.com/app?signed_in=1');
    expect(r.headers.get('location')).toBeNull();
    expect(r.cookies.get('sb-x-auth-token')?.value).toBe('refreshed');
  });

  it('an expired or invalid session counts as a guest', async () => {
    getClaims.mockResolvedValue({ data: null, error: new Error('bad jwt') });
    const { middleware } = await import('../src/middleware');
    expect((await middleware(req('/', true))).headers.get('location')).toBe('https://drawascode.com/home');
  });

  it('without cloud configuration everyone is a guest', async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', '');
    const { middleware } = await import('../src/middleware');
    expect((await middleware(req('/', true))).headers.get('location')).toBe('https://drawascode.com/home');
    expect((await middleware(req('/app', true))).headers.get('location')).toBeNull();
  });

  it('other pages are untouched', async () => {
    const { middleware } = await import('../src/middleware');
    const r = await middleware(req('/app'));
    expect(r.headers.get('location')).toBeNull();
    expect(r.headers.get('x-middleware-rewrite')).toBeNull();
  });
});
