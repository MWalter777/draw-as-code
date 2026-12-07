import { test, expect, type Page } from '@playwright/test';

async function fresh(page: Page) {
  await page.goto('/app');
  await page.evaluate(() => { indexedDB.deleteDatabase('keyval-store'); localStorage.setItem('dac:code', '1'); localStorage.setItem('dac:tour-seen', '1'); });
  await page.goto('/app');
  await expect(page.getByTestId('node-gw')).toBeVisible({ timeout: 30_000 });
}

const steps = (page: Page) => page.getByTestId('flow-panel').locator('.dac-step');
const shot = (page: Page, name: string) => (process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }) : Promise.resolve());

test('record a flow by clicking nodes: replies, undo, jump, done', async ({ page }) => {
  await fresh(page);
  await page.getByTestId('tab-flows').click();
  await page.getByTestId('add-flow').click();

  await expect(page.getByTestId('record-bar')).toBeVisible();
  await expect(page.getByTestId('record-hint')).toContainText('Click the node where the data starts');

  // Request out, then the reply back: no modifier keys needed.
  for (const id of ['app', 'gw', 'catalog', 'gw', 'app']) await page.getByTestId(`node-${id}`).click();
  await expect(steps(page)).toHaveCount(4);
  await expect(steps(page).nth(2)).toContainText('Reply');
  await expect(steps(page).nth(3)).toContainText('Reply');
  await expect(page.locator('.react-flow__node.dac-rec-at')).toHaveCount(1);
  await shot(page, 'rec-1-recording');

  await page.getByTestId('record-undo').click();
  await expect(steps(page)).toHaveCount(3);

  // A node with no arrow to the current one becomes the new starting point (no step added).
  await page.getByTestId('node-web').click();
  await expect(steps(page)).toHaveCount(3);
  await page.getByTestId('node-edge').click();
  await expect(steps(page)).toHaveCount(4);

  await page.getByTestId('record-done').click();
  await expect(page.getByTestId('record-bar')).toBeHidden();
  await expect(page.locator('.react-flow__node.dac-rec-at')).toHaveCount(0);
});

test('moments: edit from/to, add at the same time, delay, join and split', async ({ page }) => {
  await fresh(page);
  await page.getByTestId('tab-flows').click();
  await page.getByTestId('add-flow').click();
  for (const id of ['web', 'edge', 'gw']) await page.getByTestId(`node-${id}`).click();
  await page.getByTestId('record-done').click();
  const moments = page.getByTestId('moments').locator('.dac-moment');
  await expect(moments).toHaveCount(2);

  // A second sender in moment 1: add a step there and change its source on the card.
  await page.getByTestId('also-0').click();
  await expect(moments).toHaveCount(2);
  await expect(moments.nth(0).locator('.dac-step')).toHaveCount(2);
  await page.getByTestId('step-1-from').selectOption('app');
  await page.getByTestId('step-1-to').selectOption('gw');
  await page.getByTestId('step-1-delay').selectOption('500');
  await page.getByTestId('step-1-duration').selectOption('2000');
  await expect(moments.nth(0)).toContainText('2 at the same time');
  await expect.poll(() => page.locator('.cm-content').innerText()).toContain('& app -> gw 2000ms delay=500ms');

  // Split it into its own moment, then join it back.
  await page.getByTestId('split-1').click();
  await expect(moments).toHaveCount(3);
  await page.getByTestId('join-1').click();
  await expect(moments).toHaveCount(2);

  // "Add next moment" continues from the last node; its target can be changed.
  await page.getByTestId('add-step').click();
  await expect(moments).toHaveCount(3);
  await expect(page.getByTestId('step-3-from')).toHaveValue('gw');
  await page.getByTestId('step-3-to').selectOption('catalog');
  await shot(page, 'rec-3-moments');

  const overflow = await page.getByTestId('flow-panel').evaluate((el) => [...el.querySelectorAll('.dac-step')].some((c) => c.scrollWidth > c.clientWidth + 1));
  expect(overflow).toBe(false);
});

test('removing every step while playing stops the player', async ({ page }) => {
  await fresh(page);
  await page.getByTestId('tab-flows').click();
  await page.getByTestId('play').click();
  await expect(page.locator('[data-testid=play] .lucide-pause')).toHaveCount(1);
  const n = await steps(page).count();
  for (let i = 0; i < n; i++) await steps(page).first().getByRole('button', { name: 'Remove step' }).click();
  await expect(page.locator('[data-testid=play] .lucide-pause')).toHaveCount(0);
});
