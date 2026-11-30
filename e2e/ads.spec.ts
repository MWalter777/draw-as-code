import { expect, test } from '@playwright/test';

test('ads are off by default; the switch in the support dialog turns the ad space on and off', async ({ page }) => {
  const thirdParty: string[] = [];
  page.on('request', (r) => { if (!r.url().startsWith('http://localhost')) thirdParty.push(r.url()); });
  await page.goto('/app');
  await expect(page.getByTestId('playbar')).toBeVisible({ timeout: 60_000 }); // first visit may compile the route
  await expect(page.getByTestId('ad-slot')).toHaveCount(0);

  await page.getByTestId('support-btn').click();
  const toggle = page.getByTestId('ads-toggle');
  await expect(toggle).not.toBeChecked();
  await toggle.check();
  await expect(toggle).toBeChecked();
  await page.screenshot({ path: 'e2e-shots/ads-toggle.png' });
  await page.keyboard.press('Escape');

  // No network configured in tests: the space shows a placeholder and nothing external loads.
  await expect(page.getByTestId('ad-placeholder')).toBeVisible();
  await page.screenshot({ path: 'e2e-shots/ads-slot.png' });
  expect(thirdParty).toEqual([]);

  // Remembered across reloads, and "Hide ads" turns it back off.
  await page.reload();
  await expect(page.getByTestId('playbar')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId('ad-slot')).toBeVisible();
  await page.getByTestId('ad-hide').click();
  await expect(page.getByTestId('ad-slot')).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId('playbar')).toBeVisible({ timeout: 60_000 }); // first visit may compile the route
  await expect(page.getByTestId('ad-slot')).toHaveCount(0);
});

test('phones toggle ads from the ⋮ menu', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto('/app');
  await page.getByTestId('more-btn').click();
  await expect(page.getByTestId('more-ads')).toHaveAttribute('aria-checked', 'false');
  await page.getByTestId('more-ads').click();
  await page.getByTestId('more-btn').click();
  await expect(page.getByTestId('more-ads')).toHaveAttribute('aria-checked', 'true');
  await ctx.close();
});

test('the landing page has its own ad space, and the switch shows the saved choice', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId('ad-slot-page')).toHaveCount(0);

  await page.getByTestId('lp-support').click();
  await page.getByTestId('ads-toggle').check();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('ad-slot-page')).toBeVisible();
  await page.getByTestId('ad-slot-page').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'e2e-shots/ads-landing.png' });

  // After a reload the ad space is back and the switch is on (it reads the saved choice).
  await page.reload();
  await expect(page.getByTestId('ad-slot-page')).toBeVisible({ timeout: 30_000 });
  await page.getByTestId('lp-support').click();
  await expect(page.getByTestId('ads-toggle')).toBeChecked();
  await page.getByTestId('ads-toggle').uncheck();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('ad-slot-page')).toHaveCount(0);
});
