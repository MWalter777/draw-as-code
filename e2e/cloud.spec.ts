import { test, expect, type Page } from '@playwright/test';

/** Puts n diagrams in this browser's storage, the way the studio saves them. */
async function seed(page: Page, n: number) {
  await page.goto('/app');
  await page.evaluate(async (n) => {
    indexedDB.deleteDatabase('keyval-store');
    localStorage.setItem('dac:code', '1');
    localStorage.setItem('dac:tour-seen', '1');
    const db: IDBDatabase = await new Promise((ok, ko) => {
      const r = indexedDB.open('keyval-store');
      r.onupgradeneeded = () => r.result.createObjectStore('keyval');
      r.onsuccess = () => ok(r.result);
      r.onerror = () => ko(r.error);
    });
    const tx = db.transaction('keyval', 'readwrite');
    const st = tx.objectStore('keyval');
    const index = [];
    for (let i = 0; i < n; i++) {
      const id = `seed-${i}`;
      st.put({ version: 1, id, name: `Seed ${i}`, direction: 'LR', nodes: [{ id: 'gw', kind: 'service', label: `S${i}`, x: 0, y: 0, w: 176, h: 64 }], groups: [], edges: [], flows: [] }, `dac:doc:${id}`);
      index.push({ id, name: `Seed ${i}`, updatedAt: Date.now() - i * 1000, nodes: 1 });
    }
    st.put(index, 'dac:index');
    st.put('seed-0', 'dac:last');
    await new Promise((ok) => (tx.oncomplete = ok));
    db.close();
  }, n);
  await page.goto('/app');
  await expect(page.getByTestId('node-gw')).toBeVisible({ timeout: 30_000 });
}

const stored = (page: Page) => page.evaluate(async () => {
  const db: IDBDatabase = await new Promise((ok) => { const r = indexedDB.open('keyval-store'); r.onsuccess = () => ok(r.result); });
  const idx = await new Promise<{ id: string }[]>((ok) => { const r = db.transaction('keyval').objectStore('keyval').get('dac:index'); r.onsuccess = () => ok(r.result ?? []); });
  db.close();
  return idx.map((m) => m.id).sort();
});

test('without cloud configuration no account UI is shown, and the browser count is', async ({ page }) => {
  await seed(page, 2);
  await expect(page.getByTestId('cloud-status')).toHaveAttribute('data-state', 'guest');
  await expect(page.getByTestId('cloud-status')).toContainText('2/5');
  await expect(page.getByTestId('signin-btn')).toHaveCount(0);
});

test('a sixth guest diagram asks which to keep; cancelling deletes nothing', async ({ page }) => {
  await seed(page, 5);
  await expect(page.getByTestId('cloud-status')).toContainText('5/5');
  // Opening a new, empty diagram is not creating one yet: nothing is asked.
  await page.getByTestId('new-btn').click();
  await expect(page.getByTestId('cloud-status')).toHaveAttribute('data-state', 'guest-full');
  await expect(page.getByTestId('guest-limit-list')).toHaveCount(0);
  // Editing it is: the dialog opens.
  await page.locator('.cm-content').click();
  await page.keyboard.press('Control+End');
  await page.keyboard.type('\nservice web "Web"\n');
  await expect(page.getByTestId('guest-limit-list')).toBeVisible();
  await expect(page.getByTestId('guest-keep')).toHaveCount(6);
  // Removing needs an explicit confirmation.
  await expect(page.getByTestId('guest-limit-apply')).toBeDisabled();
  await page.getByTestId('guest-limit-cancel').click();
  await expect(page.getByTestId('guest-limit-list')).toHaveCount(0);
  expect(await stored(page)).toEqual(['seed-0', 'seed-1', 'seed-2', 'seed-3', 'seed-4']);
});

test('choosing which 5 to keep removes only the unticked one, after confirmation', async ({ page }) => {
  await seed(page, 5);
  await page.getByTestId('new-btn').click();
  await page.locator('.cm-content').click();
  await page.keyboard.press('Control+End');
  await page.keyboard.type('\nservice web "Web"\n');
  await expect(page.getByTestId('guest-limit-list')).toBeVisible();
  await page.locator('[data-testid="guest-keep"][data-id="seed-4"]').uncheck();
  await page.getByTestId('guest-limit-confirm').check();
  await page.getByTestId('guest-limit-apply').click();
  await expect(page.getByTestId('guest-limit-done')).toBeVisible();
  const ids = await stored(page);
  expect(ids).toHaveLength(5);
  expect(ids).not.toContain('seed-4');
  expect(ids.filter((i) => i.startsWith('seed-'))).toEqual(['seed-0', 'seed-1', 'seed-2', 'seed-3']);
});

test('"Remove all" in the limit dialog deletes every saved diagram, after confirmation', async ({ page }) => {
  await seed(page, 5);
  await page.getByTestId('new-btn').click();
  await page.locator('.cm-content').click();
  await page.keyboard.press('Control+End');
  await page.keyboard.type('\nservice web "Web"\n');
  await expect(page.getByTestId('guest-limit-list')).toBeVisible();
  await page.getByTestId('guest-keep-none').click();
  await expect(page.locator('[data-testid="guest-keep"]:checked')).toHaveCount(0);
  // "Keep the first 5" puts the default choice back.
  await page.getByTestId('guest-keep-first').click();
  await expect(page.locator('[data-testid="guest-keep"]:checked')).toHaveCount(5);
  await page.getByTestId('guest-keep-none').click();
  await expect(page.getByTestId('guest-limit-apply')).toBeDisabled();
  await page.getByTestId('guest-limit-confirm').check();
  await page.getByTestId('guest-limit-apply').click();
  await expect(page.getByTestId('guest-limit-done')).toBeVisible();
  expect(await stored(page)).toEqual([]);
});

test('account pages are hidden without configuration', async ({ page }) => {
  expect((await page.goto('/projects'))?.status()).toBe(404);
  expect((await page.goto('/reports/123e4567-e89b-42d3-a456-426614174000'))?.status()).toBe(404);
  expect((await page.goto('/admin'))?.status()).toBe(404);
  expect((await page.goto('/p/123e4567-e89b-42d3-a456-426614174000'))?.status()).toBe(404);
  expect((await page.goto('/invite/abcdefghijklmnopqrstuvwxyz'))?.status()).toBe(404);
  const health = await page.request.get('/api/health');
  expect(await health.json()).toMatchObject({ status: 'disabled' });
});
