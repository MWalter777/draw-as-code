import { expect, test } from '@playwright/test';

test('template pages: index → detail → open in the studio', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('lp-all-templates').click();
  await expect(page).toHaveURL(/\/templates$/, { timeout: 60_000 }); // first visit may compile the route
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Architecture diagram templates');

  await page.getByTestId('tpl-card-saga').click();
  await expect(page).toHaveURL(/\/templates\/saga$/, { timeout: 60_000 });
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Saga pattern diagram (orchestration)');
  await expect(page.getByRole('heading', { name: /Step by step/ }).first()).toBeVisible();
  // The diagram image actually loads.
  const img = page.locator('figure img');
  await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth), { timeout: 30_000 }).toBeGreaterThan(0);

  await page.getByTestId('tpl-open').click();
  await expect(page).toHaveURL(/\/app/, { timeout: 60_000 });
  await expect(page.getByTestId('doc-title')).toHaveText(/Saga/i, { timeout: 30_000 });
});

test('each language is served with its own <html lang>, canonical and hreflang', async ({ request }) => {
  const es = await (await request.get('/es', { timeout: 60_000 })).text();
  expect(es).toContain('<html lang="es"');
  expect(es).toContain('<link rel="canonical" href="https://drawascode.com/es"/>');
  expect(es).toContain('hrefLang="x-default" href="https://drawascode.com"');
  const en = await (await request.get('/')).text();
  expect(en).toContain('<html lang="en"');
  const studio = await (await request.get('/app', { timeout: 60_000 })).text();
  expect(studio).toContain('<meta name="robots" content="noindex, follow"/>');
});
