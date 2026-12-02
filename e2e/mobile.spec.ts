import { expect, test, type Page } from '@playwright/test';

async function fresh(page: Page) {
  await page.goto('/app');
  await page.evaluate(() => { indexedDB.deleteDatabase('keyval-store'); localStorage.removeItem('dac:code'); localStorage.setItem('dac:tour-seen', '1'); });
  await page.goto('/app');
  await expect(page.getByTestId('node-gw')).toBeVisible({ timeout: 30_000 });
}

test.describe('phone layout', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('panels are drawers and nothing overflows the screen', async ({ page }) => {
    await fresh(page);
    // No horizontal overflow on a phone.
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await expect(page.getByTestId('library-panel')).toHaveCount(0);
    await expect(page.getByTestId('details-panel')).toHaveCount(0);
    for (const id of ['toggle-library', 'toggle-details', 'more-btn', 'export-btn', 'ai-btn', 'play']) {
      const box = await page.getByTestId(id).boundingBox();
      expect(box, id).not.toBeNull();
      expect(box!.x + box!.width, id).toBeLessThanOrEqual(390);
    }
    await page.screenshot({ path: 'e2e-shots/m1-home.png' });

    // Library drawer: pick a template, the drawer closes and the template loads.
    await page.getByTestId('toggle-library').click();
    await expect(page.getByTestId('library-panel')).toBeVisible();
    await page.getByTestId('library-panel').getByRole('button', { name: 'Templates', exact: true }).click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: 'e2e-shots/m2-library.png' });
    await page.getByTestId('tcat-Code & classes').click();
    await page.getByTestId('template-request-in-code').click();
    await expect(page.getByTestId('library-panel')).toHaveCount(0);
    await expect(page.getByTestId('node-controller')).toBeVisible();

    // Play: captions and node comment bubbles show up.
    await page.getByTestId('play').click();
    await expect(page.getByTestId('caption')).toBeVisible();
    await expect(page.locator('.dac-bubble').first()).toBeVisible({ timeout: 8000 });
    // Follow is on by default on phones: the camera zooms in on the running step.
    await expect(page.getByTestId('follow-btn')).toHaveAttribute('aria-pressed', 'true');
    await page.waitForTimeout(1200);
    await page.screenshot({ path: 'e2e-shots/m3-playing.png' });
    await page.getByTestId('play').click();

    // Tap a node: the chip opens the details drawer with the explanation and the comment.
    await page.getByTestId('node-repo').click();
    await page.getByTestId('selection-chip').click();
    await expect(page.getByTestId('details-panel')).toBeVisible();
    await expect(page.getByTestId('node-about')).toContainText('A contract');
    await expect(page.getByTestId('node-comment')).toHaveValue(/database details stay hidden/);
    await page.waitForTimeout(300); // drawer slide-in
    expect(await page.evaluate(() => document.querySelector('[data-testid=details-panel]')!.getBoundingClientRect().right)).toBeLessThanOrEqual(390);
    await page.screenshot({ path: 'e2e-shots/m4-details.png' });
    await page.getByTestId('close-details').click();
    await expect(page.getByTestId('details-panel')).toHaveCount(0);
    // Tapping the dimmed canvas next to a drawer closes it too.
    await page.getByTestId('toggle-library').click();
    await page.getByTestId('drawer-backdrop').click({ position: { x: 370, y: 300 } });
    await expect(page.getByTestId('library-panel')).toHaveCount(0);

    // Secondary actions live in the More menu.
    await page.getByTestId('more-btn').click();
    await expect(page.getByTestId('more-menu')).toBeVisible();
    await page.screenshot({ path: 'e2e-shots/m5-more.png' });
    await page.keyboard.press('Escape');
  });

  test('export dialog fits a phone', async ({ page }) => {
    await fresh(page);
    await page.getByTestId('export-btn').click();
    const box = await page.getByTestId('export-dialog').boundingBox();
    expect(box!.width).toBeLessThanOrEqual(390);
    await page.screenshot({ path: 'e2e-shots/m6-export.png' });
  });
});

test('node comments: edit in the inspector, shown while the flow plays', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await fresh(page);
  await page.getByTestId('node-orders').click();
  await expect(page.getByTestId('node-about')).toContainText('What it is');
  await page.getByTestId('node-comment').fill('Checks stock and saves the order');
  await page.getByTestId('node-comment').blur();
  await expect(page.getByTestId('node-comment-orders')).toBeVisible();
  await page.getByTestId('toggle-code').click();
  await expect(page.locator('.cm-content')).toContainText('comment="Checks stock and saves the order"');
  await page.locator('.react-flow__pane').click({ position: { x: 20, y: 20 } });
  await page.getByTestId('play').click();
  await expect(page.locator('.dac-bubble[data-node="orders"]')).toBeVisible({ timeout: 10_000 });
  await expect(page.locator('.dac-bubble[data-node="orders"]')).toContainText('Checks stock');
  await page.screenshot({ path: 'e2e-shots/21-comment-bubble.png' });
  // The comments toggle hides bubbles.
  await page.getByTestId('comments-btn').click();
  await expect(page.locator('.dac-bubble')).toHaveCount(0);
});
