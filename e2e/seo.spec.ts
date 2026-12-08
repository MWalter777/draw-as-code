import { expect, test } from '@playwright/test';

test('template pages: index → detail → open in the studio', async ({ page }) => {
  await page.goto('/home');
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
  const es = await (await request.get('/es/home', { timeout: 60_000 })).text();
  expect(es).toContain('<html lang="es"');
  expect(es).toContain('<link rel="canonical" href="https://drawascode.com/es/home"/>');
  expect(es).toContain('hrefLang="x-default" href="https://drawascode.com/home"');
  // The base URL is not a page of its own: guests are redirected to the landing page.
  const root = await request.get('/', { maxRedirects: 0 });
  expect(root.status()).toBe(307);
  expect(root.headers()['location']).toBe('/home');
  const en = await (await request.get('/home')).text();
  expect(en).toContain('<html lang="en"');
  const studio = await (await request.get('/app', { timeout: 60_000 })).text();
  expect(studio).toContain('<meta name="robots" content="noindex, follow"/>');
});

test('diagram-as-code guide: live example, syntax table, opens in the studio', async ({ page }) => {
  await page.goto('/diagram-as-code', { timeout: 60_000 });
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Diagram as code that you can watch run');
  await expect(page.getByTestId('dac-code')).toContainText('flow "Create account"');
  await expect(page.getByTestId('dac-syntax').locator('tbody tr')).toHaveCount(17);
  await expect(page.locator('.lp-live svg').first()).toBeVisible();
  // Reachable from the home page.
  expect(await page.request.get('/').then((r) => r.text())).toContain('href="/diagram-as-code"');

  await page.getByTestId('dac-example-open').click();
  await expect(page).toHaveURL(/\/app/, { timeout: 60_000 });
  await expect(page.getByTestId('doc-title')).toHaveText('Sign-up', { timeout: 30_000 });
});

test('diagram-as-code guide in Spanish fits a phone without sideways scroll', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/es/diagram-as-code', { timeout: 60_000 });
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Diagramas como código que puedes ver en acción');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('diagram type pages: BPMN page in both languages, reachable, opens its template', async ({ page }) => {
  await page.goto('/diagrams/bpmn', { timeout: 60_000 });
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Draw BPMN diagrams that walk through the process');
  await expect(page.getByTestId('dt-symbols')).toContainText('startevent');
  await expect(page.getByTestId('dt-symbols')).toContainText('lane');
  await expect(page.locator('.lp-live svg').first()).toBeVisible();
  const html = await page.request.get('/diagrams/bpmn').then((r) => r.text());
  expect(html).toContain('<link rel="canonical" href="https://drawascode.com/diagrams/bpmn"/>');
  expect(html).toContain('hrefLang="es" href="https://drawascode.com/es/diagrams/bpmn"');
  expect(html).toContain('"@type":"BreadcrumbList"');
  // Linked from the home page, the hub and the matching template page.
  expect(await page.request.get('/').then((r) => r.text())).toContain('href="/diagrams/bpmn"');
  expect(await page.request.get('/diagrams').then((r) => r.text())).toContain('href="/diagrams/er-diagram"');
  expect(await page.request.get('/templates/bpmn-order', { timeout: 60_000 }).then((r) => r.text())).toContain('href="/diagrams/bpmn"');
  expect((await page.request.get('/diagrams/not-a-type')).status()).toBe(404);

  await page.getByTestId('dt-cta').click();
  await expect(page).toHaveURL(/\/app/, { timeout: 60_000 });
  await expect(page.getByTestId('doc-title')).toHaveText('Order fulfilment (BPMN)', { timeout: 30_000 });
});

test('diagram type page in Spanish fits a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/es/diagrams/er-diagram', { timeout: 60_000 });
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Diagramas entidad-relación, escritos en unas líneas');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
