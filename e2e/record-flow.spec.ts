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
  await expect(steps(page).nth(2)).toContainText('reply');
  await expect(steps(page).nth(3)).toContainText('reply');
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

test('several sources: "Start from another node" and "Same time"', async ({ page }) => {
  await fresh(page);
  await page.getByTestId('tab-flows').click();
  await page.getByTestId('add-flow').click();

  // web -> edge, then app -> gw at the same time (two clients sending at once).
  await page.getByTestId('node-web').click();
  await page.getByTestId('node-edge').click();
  await page.getByTestId('record-pick').click();
  await expect(page.getByTestId('record-hint')).toContainText('Click the node the next step starts from');
  await page.getByTestId('node-app').click();
  await page.getByTestId('record-together').click();
  await page.getByTestId('node-gw').click();
  await expect(steps(page)).toHaveCount(2);
  await expect(steps(page).nth(1)).toContainText('Mobile App');
  await expect(steps(page).nth(1)).toContainText('same time as step 1');

  // Fan-out in "Same time" mode: gw calls catalog and idp at once.
  await page.getByTestId('record-together').click(); // off
  await page.getByTestId('node-catalog').click(); // gw -> catalog
  await page.getByTestId('record-together').click(); // on: next steps branch from gw
  await expect(page.getByTestId('record-hint')).toContainText('Same time as step 3');
  await page.getByTestId('node-idp').click(); // gw -> idp, same time
  await expect(steps(page)).toHaveCount(4);
  await expect(steps(page).nth(3)).toContainText('API Gateway');
  await expect(steps(page).nth(3)).toContainText('same time as step 3');
  await shot(page, 'rec-2-same-time');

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
