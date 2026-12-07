import { test, expect, type Page } from '@playwright/test';

async function fresh(page: Page) {
  await page.goto('/app');
  await page.evaluate(() => { indexedDB.deleteDatabase('keyval-store'); localStorage.setItem('dac:code', '1'); localStorage.setItem('dac:tour-seen', '1'); });
  await page.goto('/app');
  await expect(page.getByTestId('node-gw')).toBeVisible({ timeout: 30_000 });
}

/** Ids written inside `cluster k8s { ... }` (top level of that block) in the code panel. */
async function clusterMembers(page: Page): Promise<string[]> {
  const code = await page.locator('.cm-content').innerText();
  const lines = code.split('\n');
  const start = lines.findIndex((l) => l.trim().startsWith('cluster k8s'));
  const out: string[] = [];
  let depth = 0;
  for (const l of lines.slice(start)) {
    if (l.includes('{')) depth++;
    if (depth === 1 && !l.includes('{')) { const m = /^\s*\w+\s+(\w+)/.exec(l); if (m) out.push(m[1]); }
    if (l.includes('}')) { depth--; if (depth === 0) break; }
  }
  return out;
}

test('a node moved a little to the side stays in its container', async ({ page }) => {
  await fresh(page);
  const members = await clusterMembers(page);
  expect(members.length).toBeGreaterThan(1);
  // The member furthest to the right: before the fix, nudging it outwards dropped it out.
  const boxes = await Promise.all(members.map(async (id) => ({ id, b: (await page.getByTestId(`node-${id}`).boundingBox())! })));
  const edge = boxes.sort((a, b) => b.b.x + b.b.width - (a.b.x + a.b.width))[0];
  const g = (await page.getByTestId('group-k8s').boundingBox())!;
  const from = { x: edge.b.x + edge.b.width / 2, y: edge.b.y + edge.b.height / 2 };
  const room = g.x + g.width - (edge.b.x + edge.b.width); // padding between the node and the container edge
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + room + edge.b.width / 3, from.y + 6, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => clusterMembers(page)).toContain(edge.id);

  // Dragged well outside, it does leave.
  const b2 = (await page.getByTestId(`node-${edge.id}`).boundingBox())!;
  await page.mouse.move(b2.x + b2.width / 2, b2.y + b2.height / 2);
  await page.mouse.down();
  await page.mouse.move(b2.x + b2.width / 2 + 600, b2.y + 400, { steps: 10 });
  await page.mouse.up();
  await expect.poll(() => clusterMembers(page)).not.toContain(edge.id);
});

test('a selected container can be resized, and undo restores it', async ({ page }) => {
  await fresh(page);
  await page.getByTestId('group-k8s').locator('.dac-group-header').click();
  await page.waitForTimeout(200); // measured while selected: the selection outline is a little larger
  const before = (await page.getByTestId('group-k8s').boundingBox())!;
  const handle = page.getByTestId('group-k8s').locator('.react-flow__resize-control.handle.bottom.right');
  await expect(handle).toBeVisible();
  const h = (await handle.boundingBox())!;
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
  await page.mouse.down();
  await page.mouse.move(h.x + 120, h.y + 80, { steps: 8 });
  await page.mouse.up();
  const after = (await page.getByTestId('group-k8s').boundingBox())!;
  expect(after.width).toBeGreaterThan(before.width + 60);
  expect(after.height).toBeGreaterThan(before.height + 40);
  expect(Math.abs(after.x - before.x)).toBeLessThan(3); // members did not move
  const rel = async () => { const a = (await page.getByTestId('node-gw').boundingBox())!, b = (await page.getByTestId('node-web').boundingBox())!; return Math.round(a.x - b.x); };
  const gwRel = await rel();

  // Shrinking can't go smaller than its members.
  const h2 = (await handle.boundingBox())!;
  await page.mouse.move(h2.x + h2.width / 2, h2.y + h2.height / 2);
  await page.mouse.down();
  await page.mouse.move(h2.x - 300, h2.y - 200, { steps: 8 });
  await page.mouse.up();
  const small = (await page.getByTestId('group-k8s').boundingBox())!;
  expect(small.width).toBeGreaterThan(before.width - 3);
  expect(await rel()).toBe(gwRel); // members did not move

  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+z');
  await expect.poll(async () => Math.round((await page.getByTestId('group-k8s').boundingBox())!.width)).toBe(Math.round(before.width));
});

test('dropping a new item into a resized container makes it fit its contents again', async ({ page }) => {
  await fresh(page);
  const group = page.getByTestId('group-k8s');
  await group.locator('.dac-group-header').click();
  await page.waitForTimeout(200);
  const fitted = (await group.boundingBox())!;
  const h = (await group.locator('.react-flow__resize-control.handle.bottom.right').boundingBox())!;
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
  await page.mouse.down();
  await page.mouse.move(h.x + 160, h.y + 120, { steps: 8 });
  await page.mouse.up();
  const grown = (await group.boundingBox())!;
  expect(grown.width).toBeGreaterThan(fitted.width + 100);

  // Drop a new shape inside the empty, enlarged part of the container.
  const at = { clientX: grown.x + grown.width - 40, clientY: grown.y + grown.height - 30 };
  const dt = await page.evaluateHandle(() => new DataTransfer());
  await page.getByTestId('shape-cache').dispatchEvent('dragstart', { dataTransfer: dt });
  await page.locator('.dac-canvas').dispatchEvent('dragover', { dataTransfer: dt, ...at });
  await page.locator('.dac-canvas').dispatchEvent('drop', { dataTransfer: dt, ...at });
  await expect(page.getByTestId('node-cache')).toBeVisible();
  await expect.poll(() => clusterMembers(page)).toContain('cache');

  // The container now hugs its members (including the new one): smaller than the resized box.
  const after = (await group.boundingBox())!;
  const node = (await page.getByTestId('node-cache').boundingBox())!;
  expect(after.x + after.width).toBeLessThan(grown.x + grown.width - 10);
  expect(after.x + after.width).toBeGreaterThan(node.x + node.width);
  expect(after.y + after.height).toBeGreaterThan(node.y + node.height);
});
