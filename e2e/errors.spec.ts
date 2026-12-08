import { expect, test } from '@playwright/test';

test('unknown addresses get a real 404 page with ways back', async ({ page }) => {
  const res = await page.goto('/this-page-does-not-exist');
  expect(res?.status()).toBe(404);
  await expect(page.getByTestId('error-title')).toHaveText('This page took a wrong turn');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  expect((await page.locator('meta[name="robots"]').evaluateAll((m) => m.map((e) => e.getAttribute('content')))).join(' ')).toContain('noindex');
  await page.screenshot({ path: 'e2e-shots/404.png', fullPage: true });
  await page.getByTestId('nf-studio').click();
  await expect(page).toHaveURL(/\/app$/);
});

test('an unknown template is a 404 inside the English site', async ({ page }) => {
  const res = await page.goto('/templates/no-such-template');
  expect(res?.status()).toBe(404);
  await expect(page.getByTestId('error-title')).toHaveText('This page took a wrong turn');
  await expect(page.getByTestId('nf-home')).toHaveAttribute('href', '/home');
});

test('Spanish visitors can get back to the Spanish home page', async ({ page }) => {
  const res = await page.goto('/es/no-existe');
  expect(res?.status()).toBe(404);
  await page.getByTestId('nf-es').click();
  await expect(page).toHaveURL(/\/es\/home$/);
  await expect(page.locator('h1')).toContainText('Dibuja tu sistema');
});
