import { expect, test } from '@playwright/test';

test('landing page scrolls to the end and the footer links to the legal pages', async ({ page }) => {
  await page.goto('/home?lang=en');
  const before = await page.evaluate(() => window.scrollY);
  await page.mouse.wheel(0, 4000);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before + 1000);
  await page.getByTestId('lp-terms').scrollIntoViewIfNeeded();
  await page.getByTestId('lp-terms').click();
  await expect(page.getByTestId('legal-terms')).toContainText('Terms of use');
  await page.goto('/privacy');
  await expect(page.getByTestId('legal-privacy')).toContainText('Accounts are optional');
});

test('Spanish landing page, and its links open the studio in Spanish', async ({ page }) => {
  await page.goto('/es/home?lang=es');
  await expect(page.locator('h1')).toContainText('Dibuja tu sistema');
  await expect(page.getByTestId('lp-template-saga')).toContainText('Saga');
  await page.getByTestId('lp-hero-cta').click();
  // A full page load: /es and /app have different root layouts (one per <html lang>).
  await expect(page).toHaveURL(/\/app/, { timeout: 60_000 });
  await expect(page.getByTestId('export-btn')).toHaveAttribute('aria-label', 'Exportar', { timeout: 30_000 });
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
});

test('English by default, even in a Spanish browser; a picked language is kept', async ({ browser }) => {
  const ctx = await browser.newContext({ locale: 'es-ES' });
  const page = await ctx.newPage();
  await page.goto('/');
  // The base URL sends guests to the landing page.
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.locator('h1')).toContainText('Watch the data flow');
  await page.goto('/app');
  await expect(page.getByTestId('export-btn')).toHaveAttribute('aria-label', 'Export', { timeout: 60_000 });
  // Opening the Spanish page is a choice, and it is remembered.
  await page.goto('/es');
  await expect(page).toHaveURL(/\/es\/home$/);
  await expect(page.locator('h1')).toContainText('Mira fluir los datos');
  await page.goto('/home', { waitUntil: 'commit' }).catch(() => {}); // redirects to /es/home while loading
  await expect(page).toHaveURL(/\/es\/home$/);
  // The language links switch back for good.
  await page.getByTestId('lp-lang-en').first().click();
  await expect(page.locator('h1')).toContainText('Watch the data flow');
  await page.goto('/home');
  await expect(page).not.toHaveURL(/\/es/);
  await ctx.close();
});

test('the studio switches language live and keeps it', async ({ page }) => {
  await page.goto('/app');
  await expect(page.getByTestId('playbar')).toBeVisible();
  await page.getByTestId('more-btn').click();
  await page.getByTestId('more-lang-es').click();
  await expect(page.getByTestId('new-btn')).toHaveAttribute('aria-label', 'Nuevo');
  await expect(page.getByRole('button', { name: 'Plantillas' })).toBeVisible();
  // Node subtitles on the canvas follow the language too.
  await expect(page.locator('.react-flow__node').filter({ hasText: 'Microservicio' }).first()).toBeVisible();
  await page.reload();
  await expect(page.getByTestId('new-btn')).toHaveAttribute('aria-label', 'Nuevo');
  await expect(page.getByTestId('studio-legal')).toContainText('Términos de uso');
  // The logo goes back to the landing page in the same language.
  await page.getByTestId('home-link').click();
  await expect(page.locator('h1')).toContainText('Dibuja tu sistema');
});

test('pages are served with security headers', async ({ request }) => {
  for (const path of ['/', '/app', '/es/terms']) {
    const res = await request.get(path);
    expect(res.status()).toBe(200);
    const h = res.headers();
    expect(h['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(h['content-security-policy']).toContain("default-src 'self'");
    expect(h['x-content-type-options']).toBe('nosniff');
    expect(h['x-frame-options']).toBe('DENY');
    expect(h['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(h['x-powered-by']).toBeUndefined();
  }
});

test('AI routes reject oversized requests', async ({ request }) => {
  const res = await request.post('/api/ai/generate', { data: { instruction: 'x'.repeat(9000) } });
  expect(res.status()).toBe(400);
  expect((await res.json()).error).toMatch(/too long/);
});

test('phones pick the language from the ⋮ menu', async ({ browser }) => {
  const ctx = await browser.newContext({ locale: 'en-US', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto('/app');
  await page.getByTestId('more-btn').click();
  await page.getByTestId('more-lang-es').click();
  await expect(page.getByTestId('export-btn')).toHaveAttribute('aria-label', 'Exportar');
  await ctx.close();
});
