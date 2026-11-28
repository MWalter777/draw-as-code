import { expect, test } from '@playwright/test';

test('buttons and other clickable controls show a pointer cursor', async ({ page }) => {
  await page.goto('/app');
  await page.evaluate(() => localStorage.setItem('dac:tour-seen', '1'));
  await page.goto('/app');
  await expect(page.getByTestId('export-btn')).toBeVisible({ timeout: 30_000 });
  const cursor = (sel: string) => page.locator(sel).first().evaluate((el) => getComputedStyle(el).cursor);
  for (const sel of ['[data-testid="export-btn"]', '[data-testid="ai-btn"]', '[data-testid="play"]', '[data-testid="flow-picker"]', '.dac-icon-btn:not(:disabled)']) {
    expect(await cursor(sel), sel).toBe('pointer');
  }
  // Palette shapes are draggable, so they keep the grab hand.
  expect(await cursor('[data-testid^="shape-"]')).toBe('grab');
  // Undo is disabled on a fresh load.
  expect(await cursor('button[title^="Undo"]')).toBe('not-allowed');
});
