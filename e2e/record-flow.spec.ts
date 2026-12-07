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

test('edit a step on its card: change from/to, same time, add step', async ({ page }) => {
  await fresh(page);
  await page.getByTestId('tab-flows').click();
  await page.getByTestId('add-flow').click();
  for (const id of ['web', 'edge', 'gw']) await page.getByTestId(`node-${id}`).click();
  await page.getByTestId('record-done').click();
  await expect(steps(page)).toHaveCount(2);

  // Second source: change step 2 to start at the Mobile App, at the same time as step 1.
  await page.getByTestId('step-1-from').selectOption('app');
  await page.getByTestId('step-1-same-time').check();
  await expect(page.getByTestId('step-1-from')).toHaveValue('app');
  await expect(page.getByTestId('step-1-to')).toHaveValue('gw');

  // Add a step: it continues from the last node, then the target is changed on the card.
  await page.getByTestId('add-step').click();
  await expect(steps(page)).toHaveCount(3);
  await expect(page.getByTestId('step-2-from')).toHaveValue('gw');
  await page.getByTestId('step-2-to').selectOption('catalog');
  await shot(page, 'rec-2-edit-card');

  const code = await page.locator('.cm-content').innerText();
  expect(code).toMatch(/app -> gw/);
  expect(code).toMatch(/gw -> catalog/);

  // Every card fits the panel (no horizontal overflow).
  const overflow = await page.getByTestId('flow-panel').evaluate((el) => [...el.querySelectorAll('.dac-step')].some((li) => li.scrollWidth > li.clientWidth + 1));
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
