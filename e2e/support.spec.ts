import { expect, test } from '@playwright/test';
import { SUPPORT_ENABLED } from '../src/support/config';

// Support is hidden for now; these run again once SUPPORT_ENABLED is true.
test.skip(!SUPPORT_ENABLED, 'support UI is hidden');

test('the heart button opens the support dialog with placeholder links', async ({ page }) => {
  await page.goto('/app');
  await expect(page.getByTestId('playbar')).toBeVisible({ timeout: 60_000 }); // first visit may compile the route
  await page.getByTestId('support-btn').click();
  const dialog = page.getByTestId('support-dialog');
  await expect(dialog).toContainText('Support draw-as-code');
  // No links configured in the test environment: the three main platforms are disabled placeholders.
  for (const id of ['kofi', 'bmc', 'paypal']) {
    await expect(page.getByTestId(`support-${id}`)).toHaveAttribute('aria-disabled', 'true');
  }
  await expect(page.getByTestId('support-kofi')).toContainText('NEXT_PUBLIC_SUPPORT_KOFI');
  await page.screenshot({ path: 'e2e-shots/support-dialog.png' });
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('a reminder appears after three exports, and "Not now" hides it', async ({ page }) => {
  await page.goto('/app');
  await expect(page.getByTestId('playbar')).toBeVisible({ timeout: 60_000 }); // first visit may compile the route
  for (let i = 0; i < 3; i++) {
    if (!(await page.getByTestId('export-dialog').isVisible())) await page.getByTestId('export-btn').click();
    await page.getByTestId('fmt-svg').click();
    await Promise.all([page.waitForEvent('download'), page.getByTestId('do-export').click()]);
    // Never shown on top of the open export dialog.
    await expect(page.getByTestId('support-nudge')).toBeHidden();
  }
  await page.getByTestId('export-close').click();
  const nudge = page.getByTestId('support-nudge');
  await expect(nudge).toBeVisible();
  await page.screenshot({ path: 'e2e-shots/support-nudge.png' });
  await page.getByTestId('support-nudge-later').click();
  await expect(nudge).toBeHidden();
  // Snoozed: another export does not bring it back.
  await page.getByTestId('export-btn').click();
  await page.getByTestId('fmt-svg').click();
  await Promise.all([page.waitForEvent('download'), page.getByTestId('do-export').click()]);
  await page.getByTestId('export-close').click();
  await expect(nudge).toBeHidden();
});

test('Spanish studio, phone menu and landing footer open the dialog too', async ({ browser }) => {
  const ctx = await browser.newContext({ locale: 'es-ES', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto('/app?lang=es');
  await page.getByTestId('more-btn').click();
  await page.getByTestId('more-support').click();
  await expect(page.getByTestId('support-dialog')).toContainText('Apoya draw-as-code');
  await page.screenshot({ path: 'e2e-shots/support-phone-es.png' });
  await page.getByTestId('support-already').click();
  await expect(page.getByTestId('support-dialog')).toBeHidden();

  await page.goto('/es/home?lang=es');
  await page.getByTestId('lp-support').scrollIntoViewIfNeeded();
  await page.getByTestId('lp-support').click();
  await expect(page.getByTestId('support-dialog')).toContainText('Apoya draw-as-code');
  await ctx.close();
});
