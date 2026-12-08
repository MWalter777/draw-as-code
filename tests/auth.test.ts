import { beforeEach, describe, expect, it, vi } from 'vitest';

const oauth = vi.fn();
const exchange = vi.fn();
vi.mock('@supabase/ssr', () => ({ createBrowserClient: () => ({ auth: { signInWithOAuth: oauth } }) }));
vi.mock('@/server/supabase', () => ({ supabaseServer: async () => ({ auth: { exchangeCodeForSession: exchange } }) }));
vi.mock('@/cloud/config', async (orig) => ({ ...(await orig<typeof import('../src/cloud/config')>()), cloudEnabled: () => true }));

beforeEach(() => { oauth.mockReset(); exchange.mockReset(); });

describe('starting a sign-in', () => {
  it.each(['google', 'github'] as const)('%s: PKCE redirect back to this site, then to the base URL (the studio when signed in)', async (provider) => {
    oauth.mockResolvedValue({ data: {}, error: null });
    const { signIn } = await import('../src/cloud/controller');
    await signIn(provider);
    expect(oauth).toHaveBeenCalledWith({
      provider,
      options: { redirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent('/?signed_in=1')}` },
    });
  });
  it('returns to an invitation after signing in', async () => {
    oauth.mockResolvedValue({ data: {}, error: null });
    const { signIn } = await import('../src/cloud/controller');
    await signIn('github', '/invite/abcdefghijklmnopqrstuvwxyz');
    expect(oauth.mock.calls[0][0].options.redirectTo).toContain('next=%2Finvite%2Fabcdefghijklmnopqrstuvwxyz');
  });
  it('reports a provider error instead of failing silently', async () => {
    oauth.mockResolvedValue({ data: {}, error: new Error('provider disabled') });
    const { signIn } = await import('../src/cloud/controller');
    await expect(signIn('google')).rejects.toThrow('provider disabled');
  });
});

describe('OAuth callback', () => {
  const call = async (q: string) => {
    const { GET } = await import('../src/app/auth/callback/route');
    const res = await GET(new Request(`https://drawascode.com/auth/callback${q}`));
    return { status: res.status, location: res.headers.get('location') };
  };
  it('exchanges the code for a session and goes to the requested page', async () => {
    exchange.mockResolvedValue({ error: null });
    expect(await call('?code=abc&next=%2Fapp%3Fsigned_in%3D1')).toEqual({ status: 303, location: 'https://drawascode.com/app?signed_in=1' });
    expect(exchange).toHaveBeenCalledWith('abc');
  });
  it('never redirects to another site', async () => {
    exchange.mockResolvedValue({ error: null });
    expect((await call('?code=abc&next=https%3A%2F%2Fevil.test')).location).toBe('https://drawascode.com/app');
    expect((await call('?code=abc&next=%2F%2Fevil.test')).location).toBe('https://drawascode.com/app');
  });
  it('a failed or cancelled sign-in goes back with a flag and no details', async () => {
    exchange.mockResolvedValue({ error: new Error('invalid grant: secret detail') });
    expect((await call('?code=bad&next=%2Fapp')).location).toBe('https://drawascode.com/app?auth_error=1');
    expect((await call('?error=access_denied&error_description=x')).location).toBe('https://drawascode.com/app?auth_error=1');
    expect((await call('?next=%2Fapp%3Fsigned_in%3D1')).location).toBe('https://drawascode.com/app?signed_in=1&auth_error=1');
    expect(exchange).toHaveBeenCalledTimes(1);
  });
});
