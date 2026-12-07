import { test, expect, type Page } from '@playwright/test';

async function fresh(page: Page) {
  await page.goto('/app');
  await page.evaluate(() => { indexedDB.deleteDatabase('keyval-store'); localStorage.setItem('dac:code', '1'); localStorage.setItem('dac:tour-seen', '1'); });
  await page.goto('/app');
  await expect(page.getByTestId('node-gw')).toBeVisible({ timeout: 30_000 });
}

const steps = (page: Page) => page.getByTestId('flow-panel').locator('.dac-step');

test('record a flow by clicking nodes with a real mouse; replies, undo, jump and done', async ({ page }) => {
  await fresh(page);
  await page.getByTestId('tab-flows').click();
  await page.getByTestId('add-flow').click();

  const bar = page.getByTestId('record-bar');
  await expect(bar).toBeVisible();
  await expect(page.getByTestId('record-hint')).toContainText('Click the node where the data starts');

  // Request out, then the reply back: no Shift needed.
  for (const id of ['app', 'gw', 'catalog', 'gw', 'app']) await page.getByTestId(`node-${id}`).click();
  await expect(steps(page)).toHaveCount(4);
  await expect(steps(page).nth(2)).toContainText('reply');
  await expect(steps(page).nth(3)).toContainText('reply');
  await expect(page.locator('.react-flow__node.dac-rec-at')).toHaveCount(1);

  await page.getByTestId('record-undo').click();
  await expect(steps(page)).toHaveCount(3);

  // A node with no arrow to the current one becomes the new starting point (no step added).
  await page.getByTestId('node-web').click();
  await expect(steps(page)).toHaveCount(3);
  await expect(page.getByTestId('record-hint')).toContainText('click the next node');

  // From the new start, the next click records a step again.
  await page.getByTestId('node-edge').click();
  await expect(steps(page)).toHaveCount(4);

  await page.getByTestId('record-done').click();
  await expect(bar).toBeHidden();
  await expect(page.locator('.react-flow__node.dac-rec-at')).toHaveCount(0);
  await expect.poll(() => page.locator('.cm-content').innerText()).toMatch(/gw <- catalog|catalog -> gw/);
});
