import { expect, test } from '@playwright/test';
import { SUPPORT_ENABLED } from '../src/support/config';

test('landing page explains the product and leads into the studio', async ({ page }) => {
  await page.goto('/home');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Watch the data flow');
  // The hero diagram is animated: captions change as the flow plays.
  const caption = page.locator('.lp-live-caption').first();
  await expect(caption).toContainText('Step 1/');
  await expect(caption).toContainText('Step 3/', { timeout: 8000 });
  await expect(page.locator('[data-testid="live-diagram"]:visible .dac-bubble').first()).toBeVisible({ timeout: 8000 });
  await page.screenshot({ path: 'e2e-shots/lp-1-hero.png' });
  await page.screenshot({ path: 'e2e-shots/lp-2-full.png', fullPage: true });

  // A template card opens that template in the studio.
  await page.getByTestId('lp-template-tls-handshake').click();
  await expect(page).toHaveURL(/\/app$/, { timeout: 60_000 }); // first visit may compile the route
  await expect(page.getByTestId('doc-title')).toHaveText(/TLS/, { timeout: 30_000 });
});

test('landing page on a phone has no sideways scroll', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/home');
  await expect(page.locator('.lp-live-caption:visible')).toContainText('Step', { timeout: 8000 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.locator('.lp-window').scrollIntoViewIfNeeded();
  await page.waitForTimeout(2500);
  await page.screenshot({ path: 'e2e-shots/lp-4-phone-hero.png' });
  await page.screenshot({ path: 'e2e-shots/lp-3-phone.png', fullPage: true });
});

test('old share links on / still open in the studio', async ({ page }) => {
  await page.goto('/#share=not-a-real-link');
  await expect(page).toHaveURL(/\/app/);
  // The studio reads the link (this one is deliberately broken) and explains the problem.
  await expect(page.getByText(/damaged|incomplete/)).toBeVisible({ timeout: 30_000 });
});

test('landing footer opens the feedback form', async ({ page }) => {
  await page.goto('/home');
  await page.getByTestId('lp-feedback').click();
  await expect(page.getByTestId('feedback-dialog')).toBeVisible();
  await page.getByTestId('fb-message').fill('Love it');
  await page.screenshot({ path: 'e2e-shots/feedback-landing.png' });
});

test('support is hidden on the landing page while SUPPORT_ENABLED is false', async ({ page }) => {
  test.skip(SUPPORT_ENABLED);
  await page.goto('/home');
  await expect(page.getByTestId('lp-hero-cta')).toBeVisible();
  for (const id of ['lp-support-nav', 'lp-support-band', 'lp-support']) await expect(page.getByTestId(id)).toHaveCount(0);
  await expect(page.getByText('Walter Marroquin')).toHaveCount(0);
});

test('landing shows Support in the sticky nav and in a band', async ({ page }) => {
  test.skip(!SUPPORT_ENABLED, 'support UI is hidden');
  await page.goto('/home');
  await page.getByTestId('lp-support-nav').click();
  await expect(page.getByTestId('support-dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByTestId('lp-support-band').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'e2e-shots/landing-support-band.png' });
  await page.getByTestId('lp-support-band-btn').click();
  await expect(page.getByTestId('support-dialog')).toBeVisible();
});
