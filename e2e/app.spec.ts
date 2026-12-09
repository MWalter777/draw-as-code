import { test, expect, type Page } from '@playwright/test';
import { SUPPORT_ENABLED } from '../src/support/config';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

async function fresh(page: Page) {
  await page.goto('/app');
  await page.evaluate(() => { indexedDB.deleteDatabase('keyval-store'); localStorage.setItem('dac:code', '1'); localStorage.setItem('dac:tour-seen', '1'); });
  await page.goto('/app');
  await expect(page.getByTestId('node-gw')).toBeVisible({ timeout: 30_000 });
}

/** Opens the top bar's ⋮ menu and clicks an item in it. */
async function menu(page: Page, id: string) {
  await page.getByTestId('more-btn').click();
  await page.getByTestId(id).click();
}

const codeText = (page: Page) => page.locator('.cm-content').innerText();

/** Decode an image/video file in the page and return the number of distinct colours in a sampled frame. */
async function distinctColours(page: Page, file: string, mime: string, seek = 2): Promise<number> {
  const b64 = readFileSync(file).toString('base64');
  return page.evaluate(async ({ b64, mime, seek }) => {
    const src = `data:${mime};base64,${b64}`;
    const c = document.createElement('canvas');
    const ctx = c.getContext('2d')!;
    if (mime.startsWith('video')) {
      const v = document.createElement('video');
      v.muted = true; v.src = src;
      await new Promise((r) => (v.onloadeddata = r));
      v.currentTime = seek;
      await new Promise((r) => (v.onseeked = r));
      c.width = v.videoWidth; c.height = v.videoHeight; ctx.drawImage(v, 0, 0);
    } else {
      const i = new Image(); i.src = src; await i.decode();
      c.width = i.naturalWidth; c.height = i.naturalHeight; ctx.drawImage(i, 0, 0);
    }
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    const set = new Set<number>();
    for (let k = 0; k < d.length; k += 4 * 97) set.add((d[k] << 16) | (d[k + 1] << 8) | d[k + 2]);
    return set.size;
  }, { b64, mime, seek });
}


test('loads the default template with nodes, edges and groups', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await fresh(page);
  await expect(page.getByTestId('doc-title')).toHaveText('Microservices platform');
  await expect(page.locator('.react-flow__node-tech')).toHaveCount(14);
  await expect(page.locator('[data-testid^="edge-"]')).toHaveCount(13);
  await expect(page.getByTestId('group-k8s')).toBeVisible();
  await page.screenshot({ path: 'e2e-shots/01-default.png' });
  expect(errors).toEqual([]);
});

test('dropping a shape onto the canvas adds it to the code', async ({ page }) => {
  await fresh(page);
  const canvas = page.locator('.react-flow__pane');
  const box = (await canvas.boundingBox())!;
  const dt = await page.evaluateHandle(() => new DataTransfer());
  await page.getByTestId('shape-cache').dispatchEvent('dragstart', { dataTransfer: dt });
  await page.locator('.dac-canvas').dispatchEvent('dragover', { dataTransfer: dt, clientX: box.x + 80, clientY: box.y + box.height - 120 });
  await page.locator('.dac-canvas').dispatchEvent('drop', { dataTransfer: dt, clientX: box.x + 80, clientY: box.y + box.height - 120 });
  await expect(page.getByTestId('node-cache')).toBeVisible();
  await expect.poll(() => codeText(page)).toContain('cache cache "Cache"');
});

test('editing the code updates the canvas', async ({ page }) => {
  await fresh(page);
  await page.locator('.cm-content').click();
  await page.keyboard.press('Control+End');
  await page.keyboard.type('\nsearch es "Elasticsearch"\ncatalog -> es : index\n');
  await expect(page.getByTestId('node-es')).toBeVisible();
  await expect(page.getByTestId('edge-catalog->es')).toBeAttached();
  // A syntax error keeps the canvas on the last valid model.
  await page.keyboard.type('widget oops\n');
  await expect(page.getByTestId('code-panel')).toContainText('1 error');
  await expect(page.getByTestId('node-es')).toBeVisible();
});

test('canvas edits flow back into the code (inspector rename)', async ({ page }) => {
  await fresh(page);
  await page.getByTestId('node-orders').click();
  const label = page.getByTestId('node-label');
  await label.fill('Order Service');
  await label.press('Enter');
  await expect.poll(() => codeText(page)).toContain('service orders "Order Service"');
  await page.keyboard.press('Control+z');
  await expect.poll(() => codeText(page)).toContain('service orders "Orders"');
});

test('playing a flow moves packets across the canvas', async ({ page }) => {
  await fresh(page);
  await page.getByTestId('play').click();
  const packet = page.locator('.dac-overlay circle[r="7"]');
  await expect(packet.first()).toBeAttached();
  const p1 = await packet.first().getAttribute('cx');
  await page.waitForTimeout(400);
  const p2 = await packet.first().getAttribute('cx');
  expect(p1).not.toBe(p2);
  await page.waitForTimeout(2200);
  await page.screenshot({ path: 'e2e-shots/02-playing.png' });
  await page.getByTestId('play').click();
});

test('recording a new flow by clicking edges', async ({ page }) => {
  await fresh(page);
  await page.getByTestId('tab-flows').click();
  await page.getByTestId('add-flow').click();
  await page.getByTestId('edge-app->gw').locator('path.react-flow__edge-interaction').dispatchEvent('click');
  await page.getByTestId('edge-gw->catalog').locator('path.react-flow__edge-interaction').dispatchEvent('click');
  await expect(page.getByTestId('flow-panel').locator('.dac-step')).toHaveCount(2);
  await expect.poll(() => codeText(page)).toContain('flow "Flow 3"');
});

test('exports PNG, SVG, JSON, Mermaid and an animated GIF', async ({ page }) => {
  await fresh(page);
  const formats: [string, RegExp][] = [['png', /\.png$/], ['svg', /\.svg$/], ['json', /\.dac\.json$/], ['mermaid', /\.mmd$/], ['gif', /\.gif$/]];
  await page.getByTestId('export-btn').click();
  for (const [fmt, re] of formats) {
    await page.getByTestId(`fmt-${fmt}`).click();
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 120_000 }), page.getByTestId('do-export').click()]);
    expect(dl.suggestedFilename()).toMatch(re);
    const path = await dl.path();
    const buf = readFileSync(path!);
    expect(buf.length).toBeGreaterThan(200);
    if (fmt === 'png') expect(buf.subarray(1, 4).toString()).toBe('PNG');
    if (fmt === 'gif') {
      expect(buf.subarray(0, 6).toString()).toBe('GIF89a');
      expect(await distinctColours(page, path!, 'image/gif')).toBeGreaterThan(8);
    }
    if (fmt === 'png') expect(await distinctColours(page, path!, 'image/png')).toBeGreaterThan(8);
    if (fmt === 'svg') expect(buf.toString()).toContain('<svg');
  }
  await page.screenshot({ path: 'e2e-shots/03-export.png' });
});

test('exports an MP4 video', async ({ page }) => {
  await fresh(page);
  await page.getByTestId('export-btn').click();
  await page.getByTestId('fmt-mp4').click();
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 120_000 }), page.getByTestId('do-export').click()]);
  expect(dl.suggestedFilename()).toMatch(/\.(mp4|webm)$/);
  const file = (await dl.path())!;
  expect(readFileSync(file).length).toBeGreaterThan(5000);
  const mime = dl.suggestedFilename().endsWith('.mp4') ? 'video/mp4' : 'video/webm';
  expect(await distinctColours(page, file, mime)).toBeGreaterThan(8);
});

test('imports a draw.io file', async ({ page }) => {
  await fresh(page);
  await page.getByTestId('import-input').setInputFiles(resolve('tests/fixtures/aws.drawio'));
  await expect(page.getByTestId('doc-title')).toHaveText('aws');
  await expect(page.locator('.react-flow__node-tech')).toHaveCount(4);
  await expect(page.locator('.react-flow__node-group')).toHaveCount(1);
  await page.screenshot({ path: 'e2e-shots/04-drawio.png' });
});

test('imports Mermaid and toggles dark mode', async ({ page }) => {
  await fresh(page);
  await page.getByTestId('import-input').setInputFiles({
    name: 'shop.mmd', mimeType: 'text/plain',
    buffer: Buffer.from('flowchart LR\n user((Shopper)) --> lb{{Load Balancer}}\n lb --> api[Shop API]\n api --> db[(Postgres)]\n api -.->|publish| q>Orders queue]'),
  });
  await expect(page.getByTestId('doc-title')).toHaveText('shop');
  await expect(page.locator('.react-flow__node-tech')).toHaveCount(5);
  await menu(page, 'theme-toggle');
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.screenshot({ path: 'e2e-shots/05-mermaid-dark.png' });
});

test('template gallery loads another template', async ({ page }) => {
  await fresh(page);
  await page.getByRole('button', { name: 'Templates' }).click();
  await page.getByTestId('template-three-tier').click();
  await expect(page.getByTestId('doc-title')).toHaveText('3-tier web application');
  await expect(page.getByTestId('node-alb')).toBeVisible();
  void readFileSync;
});

test('showcase: default layout while a flow plays, and an exported GIF', async ({ page }) => {
  await page.goto('/app');
  await page.evaluate(() => { indexedDB.deleteDatabase('keyval-store'); localStorage.setItem('dac:code', '0'); localStorage.setItem('dac:tour-seen', '1'); });
  await page.goto('/app');
  await expect(page.getByTestId('node-gw')).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(600);
  await page.getByTestId('play').click();
  await page.waitForTimeout(5200);
  await page.screenshot({ path: 'e2e-shots/06-showcase.png' });
  await page.getByTestId('play').click();
  await page.getByTestId('export-btn').click();
  await page.getByTestId('fmt-gif').click();
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 120_000 }), page.getByTestId('do-export').click()]);
  await dl.saveAs('e2e-shots/flow.gif');
});

test('first visit shows an optional tour invite that can be dismissed for good', async ({ page }) => {
  await page.goto('/app');
  await page.evaluate(() => { indexedDB.deleteDatabase('keyval-store'); localStorage.clear(); });
  await page.goto('/app');
  await expect(page.getByTestId('tour-invite')).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: 'No thanks' }).click();
  await expect(page.getByTestId('tour-invite')).toBeHidden();
  await page.reload();
  await expect(page.getByTestId('node-gw')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId('tour-invite')).toBeHidden();
});

test('guided tour builds a minimal animated diagram end to end', async ({ page }) => {
  await fresh(page);
  await menu(page, 'tour-btn');
  const title = page.getByTestId('tour-title');
  await expect(title).toHaveText('Build your first animated diagram');
  await page.getByTestId('tour-primary').click();
  await expect(page.locator('.react-flow__node-tech')).toHaveCount(0);

  // Step done by the user (clicking a shape), detected automatically.
  await expect(title).toContainText('Add a Web client');
  await expect(page.locator('.dac-spotlight')).toBeVisible();
  await page.getByTestId('shape-browser').click();
  await expect(title).toContainText('Add a Microservice', { timeout: 5000 });

  // Remaining steps via "Do it for me", waiting for each auto-advance.
  const expected = ['Add a SQL database', 'Connect client → API', 'Connect API → database', 'Label a connection',
    'Create a data flow', 'Record the steps', 'Press Play', "It's also code", 'Share it'];
  await page.getByTestId('tour-auto').click();
  for (const [i, next] of expected.entries()) {
    // "It's also code" completes by itself (the code panel is already open) and can
    // advance before we look, so accept the following step too.
    if (next === "It's also code") await expect(title).toHaveText(new RegExp(`${next}|${expected[i + 1]}`), { timeout: 5000 });
    else await expect(title).toContainText(next, { timeout: 5000 });
    // Steps already satisfied (e.g. code panel open) complete on their own and hide the button.
    const auto = page.getByTestId('tour-auto');
    if (await auto.isVisible()) await auto.click().catch(() => {});
  }
  await expect(title).toContainText("You're all set", { timeout: 5000 });
  await page.screenshot({ path: 'e2e-shots/07-tour-done.png' });
  await page.getByTestId('tour-primary').click();
  await expect(page.getByTestId('tour')).toBeHidden();

  await expect(page.locator('.react-flow__node-tech')).toHaveCount(3);
  await expect(page.locator('[data-testid^="edge-"]')).toHaveCount(2);
  await expect.poll(() => codeText(page)).toContain('flow "Load items"');
  await expect.poll(() => codeText(page)).toContain(': HTTPS');
  await expect(page.getByTestId('template-three-tier')).toBeVisible();
});

test('tour spotlight mid-way', async ({ page }) => {
  await fresh(page);
  await menu(page, 'tour-btn');
  await page.getByTestId('tour-primary').click();
  for (let i = 0; i < 3; i++) { await page.getByTestId('tour-auto').click(); await page.waitForTimeout(1000); }
  await expect(page.getByTestId('tour-title')).toContainText('Connect client');
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'e2e-shots/08-tour-connect.png' });
});

test('template gallery: collapsible categories, search, and the read-replica template', async ({ page }) => {
  await fresh(page);
  await page.getByRole('button', { name: 'Templates' }).click();
  const cards = page.locator('[data-testid^="template-"]');
  // Only Architecture starts open, so the list stays short.
  await expect(cards).toHaveCount(5);
  await page.getByTestId('tcat-Algorithms').click();
  await expect(cards).toHaveCount(17);
  await expect(page.getByTestId('template-bubble-sort')).toBeVisible();
  await page.getByTestId('tcat-Architecture').click();
  await page.getByTestId('tcat-Algorithms').click();
  await expect(cards).toHaveCount(0);
  // Searching opens every category with a match.
  await page.getByPlaceholder(/Search \d+ templates/).fill('use case');
  await expect(cards).toHaveCount(3);
  await page.getByPlaceholder(/Search \d+ templates/).fill('');
  await page.getByTestId('tcat-Data').click();
  await expect(cards).toHaveCount(6);
  await page.screenshot({ path: 'e2e-shots/09-templates.png' });
  await page.getByTestId('template-read-replica').click();
  await expect(page.getByTestId('doc-title')).toHaveText('Primary + read replica database');
  await expect(page.getByTestId('node-primary')).toBeVisible();
  await page.getByTestId('play').click();
  await page.waitForTimeout(4500);
  await page.screenshot({ path: 'e2e-shots/10-read-replica.png' });
});

test('flow picker is a custom dropdown that switches flows', async ({ page }) => {
  await fresh(page);
  const picker = page.getByTestId('flow-picker');
  const first = (await picker.innerText()).trim();
  await picker.click();
  const opts = page.getByTestId('flow-picker-opt');
  expect(await opts.count()).toBeGreaterThan(1);
  await expect(opts.first()).toContainText('steps');
  await page.screenshot({ path: 'e2e-shots/11-flow-picker.png' });
  await opts.nth(1).click();
  await expect(opts).toHaveCount(0);
  await expect(picker).not.toHaveText(first);
});

test('cryptography and design-pattern templates', async ({ page }) => {
  await fresh(page);
  await page.getByRole('button', { name: 'Templates' }).click();
  await page.getByTestId('tcat-Cryptography').click();
  await expect(page.locator('[data-testid^="template-"]')).toHaveCount(10);
  await page.getByTestId('template-tls-handshake').click();
  await expect(page.getByTestId('node-ca')).toBeVisible();
  await page.getByTestId('play').click();
  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'e2e-shots/12-tls.png' });
  await page.getByTestId('tcat-Design patterns').click();
  await expect(page.locator('[data-testid^="template-"]')).toHaveCount(17);
  await page.getByTestId('template-observer').click();
  await expect(page.getByTestId('node-observer')).toBeVisible();
  await page.screenshot({ path: 'e2e-shots/13-observer.png' });
});

test('Ask AI generates a diagram and opens it', async ({ page }) => {
  await fresh(page);
  let sent: Record<string, unknown> = {};
  await page.route('**/api/ai/status', (r) => r.fulfill({ json: { serverClaudeKey: false } }));
  await page.route('**/api/ai/generate', async (r) => {
    sent = r.request().postDataJSON();
    await r.fulfill({ json: { dsl: `title "AI shop"
browser web "Web"
service api "API"
database db "DB"
web -> api
api -> db
flow "Buy" {
  web -> api "POST"
  api -> db "INSERT"
}`, rounds: 1, warnings: [] } });
  });
  await page.getByTestId('ai-btn').click();
  await expect(page.getByTestId('ai-dialog')).toBeVisible();
  await page.getByText('New diagram').click();
  await page.getByTestId('ai-prompt').fill('A tiny shop');
  await page.getByTestId('ai-run').click();
  await expect(page.getByTestId('ai-error')).toContainText('API key');
  await page.getByTestId('ai-key').fill('sk-ant-test');
  await page.getByTestId('ai-run').click();
  await expect(page.getByTestId('ai-preview')).toBeVisible();
  expect(sent).toMatchObject({ provider: 'anthropic', model: 'claude-opus-5-5', apiKey: 'sk-ant-test', instruction: 'A tiny shop' });
  await page.screenshot({ path: 'e2e-shots/14-ai-dialog.png' });
  await page.getByTestId('ai-apply').click();
  await expect(page.getByTestId('ai-dialog')).toHaveCount(0);
  await expect(page.getByTestId('doc-title')).toHaveText('AI shop');
  await expect(page.locator('.react-flow__node-tech')).toHaveCount(3);
});

test('From GitHub: quick scan works without an AI key', async ({ page }) => {
  await fresh(page);
  let sent: Record<string, unknown> = {};
  await page.route('**/api/ai/status', (r) => r.fulfill({ json: { serverClaudeKey: false } }));
  await page.route('**/api/ai/repo', async (r) => {
    sent = r.request().postDataJSON();
    await r.fulfill({ json: { dsl: `user u "Users"
service web "web"
u -> web
flow "f" {
  u -> web
}`, source: 'heuristic', files: ['docker-compose.yml'], branch: 'main', rounds: 0, warnings: [] } });
  });
  await menu(page, 'repo-btn');
  await expect(page.getByTestId('repo-dialog')).toBeVisible();
  await page.getByTestId('repo-url').fill('https://github.com/acme/shop');
  await page.getByTestId('repo-run').click();
  await expect(page.getByTestId('ai-preview')).toBeVisible();
  expect(sent).toEqual({ repo: 'https://github.com/acme/shop', mode: 'heuristic' });
  await expect(page.getByTestId('repo-dialog')).toContainText('no AI');
  await page.getByTestId('repo-mode-ai').click();
  await page.getByTestId('repo-run').click();
  await expect(page.getByTestId('ai-error')).toContainText('API key');
  await page.screenshot({ path: 'e2e-shots/15-repo-dialog.png' });
  await page.getByTestId('repo-mode-quick').click();
  await page.getByTestId('repo-run').click();
  await page.getByTestId('ai-apply').click();
  await expect(page.locator('.react-flow__node-tech')).toHaveCount(2);
});

test('AI dialog fits a short window and its buttons stay reachable', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await fresh(page);
  await page.route('**/api/ai/status', (r) => r.fulfill({ json: { serverClaudeKey: false } }));
  await page.getByTestId('ai-btn').click();
  await page.getByTestId('ai-settings-toggle').click();
  await page.getByTestId('ai-run').click();
  const box = (await page.getByTestId('ai-dialog').boundingBox())!;
  expect(box.y + box.height).toBeLessThanOrEqual(600);
  await expect(page.getByTestId('ai-run')).toBeInViewport();
  await page.getByTestId('ai-key').scrollIntoViewIfNeeded();
  await expect(page.getByTestId('ai-key')).toBeInViewport();
  await page.screenshot({ path: 'e2e-shots/16-ai-short-window.png' });
});

test('share link opens the same diagram in a fresh browser', async ({ page, context, browser }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await fresh(page);
  await page.getByRole('button', { name: 'Templates' }).click();
  await page.getByTestId('tcat-Security').click();
  await page.getByTestId('template-oauth').click();
  await expect(page.getByTestId('doc-title')).not.toHaveText('Microservices platform');
  const title = await page.getByTestId('doc-title').innerText();
  await menu(page, 'share-btn');
  const url = await page.evaluate(() => navigator.clipboard.readText());
  expect(url).toMatch(/#share=[A-Za-z0-9_-]+$/);

  const other = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const p2 = await other.newPage();
  await p2.goto(url);
  await expect(p2.getByTestId('doc-title')).toHaveText(title, { timeout: 30_000 });
  await expect(p2.getByText('Opened shared diagram')).toBeVisible();
  expect(p2.url()).not.toContain('#share=');
  await p2.screenshot({ path: 'e2e-shots/17-shared.png' });
  await other.close();
});

test('step captions narrate the flow while it plays', async ({ page }) => {
  await fresh(page);
  await page.getByRole('button', { name: 'Templates' }).click();
  await page.getByTestId('template-serverless').click();
  await expect(page.getByTestId('caption')).toHaveCount(0);
  await page.getByTestId('play').click();
  await expect(page.getByTestId('caption')).toContainText('First the browser asks DNS');
  await expect(page.getByTestId('caption')).toContainText('Step 1/');
  await expect(page.getByTestId('caption')).toContainText('CDN', { timeout: 6000 });
  await page.screenshot({ path: 'e2e-shots/18-caption.png' });
  await page.getByTestId('play').click();
  await page.getByTestId('tab-flows').click();
  await expect(page.getByPlaceholder('caption: explain this step in plain words').first()).toHaveValue('First the browser asks DNS which server answers for shop.com');
});

test('follow the flow zooms in and moves with the data', async ({ page }) => {
  await fresh(page);
  const viewport = () => page.locator('.react-flow__viewport').evaluate((el) => new DOMMatrix(getComputedStyle(el).transform));
  const before = await viewport();
  await page.getByTestId('follow-btn').click();
  await expect(page.getByTestId('follow-btn')).toHaveAttribute('aria-pressed', 'true');
  await page.waitForTimeout(1500);
  const a = await viewport();
  expect(a.a).toBeGreaterThan(before.a * 1.2); // zoomed in
  await page.screenshot({ path: 'e2e-shots/19-follow-a.png' });
  await page.waitForTimeout(3500);
  const b = await viewport();
  expect(Math.hypot(b.e - a.e, b.f - a.f)).toBeGreaterThan(30); // camera moved along the flow
  await page.screenshot({ path: 'e2e-shots/20-follow-b.png' });

  // Scrolling the canvas hands the camera back to the user.
  await page.mouse.move(700, 400);
  await page.mouse.wheel(0, 200);
  await expect(page.getByTestId('follow-btn')).toHaveAttribute('aria-pressed', 'false');
  // Remembered off after reload.
  expect(await page.evaluate(() => localStorage.getItem('dac:follow'))).toBe('0');
});

test('algorithm templates open and play in the studio', async ({ page }) => {
  await fresh(page);
  await page.getByRole('button', { name: 'Templates' }).click();
  await page.getByTestId('tcat-Algorithms').click();
  await page.getByTestId('template-bubble-sort').click();
  await expect(page.getByTestId('doc-title')).toHaveText('Bubble sort');
  await expect(page.getByTestId('node-cmp')).toBeVisible();
  await page.getByTestId('play').click();
  await page.waitForTimeout(5000);
  await page.screenshot({ path: 'e2e-shots/algo-bubble-sort.png' });
});

test('New starts a blank diagram and keeps the previous one in Mine', async ({ page }) => {
  await fresh(page);
  await page.getByTestId('new-btn').click();
  await expect(page.getByTestId('doc-title')).toHaveText('Untitled diagram');
  await expect(page.getByTestId('node-gw')).toHaveCount(0);
  await page.getByRole('button', { name: 'Mine' }).click();
  await expect(page.getByText('Microservices platform').first()).toBeVisible();
});

test('feedback dialog sends a message', async ({ page }) => {
  let sent: Record<string, unknown> | undefined;
  await page.route('**/api/feedback', async (route) => {
    sent = route.request().postDataJSON();
    await route.fulfill({ json: { ok: true } });
  });
  await fresh(page);
  await page.getByTestId('feedback-btn').click();
  await expect(page.getByTestId('feedback-dialog')).toBeVisible();
  await page.getByTestId('fb-kind-bug').click();
  await page.getByTestId('fb-send').click();
  await expect(page.getByTestId('fb-error')).toBeVisible(); // empty message
  await page.getByTestId('fb-message').fill('The export button is hard to find on mobile');
  await page.getByTestId('fb-email').fill('me@example.com');
  // Playwright has no screen-share picker: a canvas stream stands in for the shared tab.
  await page.evaluate(() => {
    navigator.mediaDevices.getDisplayMedia = async () => {
      const c = document.createElement('canvas'); c.width = 640; c.height = 360;
      const g = c.getContext('2d')!; g.fillStyle = '#6366f1'; g.fillRect(0, 0, 640, 360);
      const stream = c.captureStream(10);
      setInterval(() => { g.fillRect(0, 0, 640, 360); }, 50);
      return stream;
    };
  });
  await expect(page.getByTestId('fb-attach')).toHaveCount(0); // no file uploads
  await page.getByTestId('fb-shot').click();
  await expect(page.getByTestId('fb-preview')).toBeVisible();
  await page.screenshot({ path: 'e2e-shots/feedback-image.png' });
  await page.waitForTimeout(2600); // the form rejects instant (bot-like) submissions
  await page.getByTestId('fb-send').click();
  await expect(page.getByTestId('feedback-sent')).toBeVisible();
  expect(sent).toMatchObject({ kind: 'bug', email: 'me@example.com', source: 'web', page: '/app' });
  expect(String(sent?.image)).toMatch(/^data:image\/jpeg;base64,\/9j\//);
  await page.screenshot({ path: 'e2e-shots/feedback-sent.png' });
});

test('the top bar keeps only the essentials; the rest is in the ⋮ menu', async ({ page }) => {
  await fresh(page);
  for (const id of ['new-btn', 'toggle-code', 'ai-btn', 'export-btn', 'feedback-btn', 'more-btn']) await expect(page.getByTestId(id)).toBeVisible();
  await expect(page.getByTestId('support-btn')).toHaveCount(SUPPORT_ENABLED ? 1 : 0);
  for (const id of ['tour-btn', 'repo-btn', 'share-btn', 'import-btn', 'theme-toggle']) await expect(page.getByTestId(id)).toHaveCount(0);
  await page.getByTestId('more-btn').click();
  for (const id of ['tour-btn', 'repo-btn', 'share-btn', 'import-btn', 'theme-toggle', 'more-lang-es']) await expect(page.getByTestId(id)).toBeVisible();
  await expect(page.getByTestId('more-support')).toBeHidden(); // in the bar on wide screens, or hidden
  await page.screenshot({ path: 'e2e-shots/topbar-menu.png' });
});

test('Mine: select several diagrams (or all) and delete them after confirming', async ({ page }) => {
  await fresh(page);
  await page.getByRole('button', { name: 'Templates' }).click();
  await page.getByTestId('tcat-Security').click();
  await page.getByTestId('tcat-Algorithms').click();
  for (const id of ['three-tier', 'oauth', 'bubble-sort']) { await page.getByTestId(`template-${id}`).click(); await page.waitForTimeout(1300); }
  await page.getByRole('button', { name: 'Mine' }).click();
  const items = page.getByTestId('mine-item');
  await expect(items).toHaveCount(4);
  // No sideways scrolling: every card fits in the panel and its buttons are reachable.
  const fits = await page.evaluate(() => {
    const panel = document.querySelector('[data-testid="library-panel"]')!.getBoundingClientRect();
    return [...document.querySelectorAll('[data-testid="mine-item"]')].every((el) => el.getBoundingClientRect().right <= panel.right + 0.5);
  });
  expect(fits).toBe(true);
  await expect(page.getByTestId('mine-delete').first()).toBeInViewport();

  // Single delete asks first; Cancel keeps it.
  await page.getByTestId('mine-delete').last().click();
  await expect(page.getByTestId('mine-confirm')).toContainText('1 diagram');
  await page.getByTestId('mine-confirm-no').click();
  await expect(items).toHaveCount(4);

  // Pick two, delete them.
  await page.getByTestId('mine-select').click();
  await page.getByTestId('mine-check').nth(1).check();
  await page.getByTestId('mine-check').nth(2).check();
  await expect(page.getByTestId('mine-picked')).toHaveText('2 selected');
  await page.screenshot({ path: 'e2e-shots/mine-select.png' });
  await page.getByTestId('mine-delete-selected').click();
  await page.getByTestId('mine-confirm-yes').click();
  await expect(items).toHaveCount(2);

  // Select all deletes everything, including the open diagram, which becomes a blank one.
  await page.getByTestId('mine-select').click();
  await page.getByTestId('mine-select-all').check();
  await page.getByTestId('mine-delete-selected').click();
  await page.getByTestId('mine-confirm-yes').click();
  await expect(page.getByTestId('doc-title')).toHaveText('Untitled diagram');
  await page.reload();
  await page.getByRole('button', { name: 'Mine' }).click();
  // Only the new blank diagram may remain (autosave), never the deleted ones.
  await expect(page.getByTestId('mine-list')).not.toContainText('3-tier');
  await expect(page.getByTestId('mine-list')).not.toContainText('Bubble sort');
});

test('use case templates: actors, use cases and a system boundary that play', async ({ page }) => {
  await fresh(page);
  await page.getByRole('button', { name: 'Templates' }).click();
  await page.getByTestId('tcat-UML').click();
  await expect(page.locator('[data-testid^="template-usecase-"]')).toHaveCount(3);
  await page.getByTestId('template-usecase-atm').click();
  await expect(page.getByTestId('doc-title')).toHaveText('ATM: use cases');
  await expect(page.getByTestId('node-withdraw').locator('ellipse')).toHaveCount(1);
  await expect(page.getByTestId('node-customer').locator('circle')).toHaveCount(1);
  await expect(page.getByTestId('group-atm')).toBeVisible();
  await page.getByTestId('play').click();
  await expect(page.getByTestId('caption')).toBeVisible({ timeout: 10_000 });
  await page.screenshot({ path: 'e2e-shots/usecase-atm.png' });
});

test('business and database templates: lanes, BPMN symbols and entity fields', async ({ page }) => {
  await fresh(page);
  await page.getByRole('button', { name: 'Templates' }).click();
  await page.getByTestId('tcat-Business').click();
  await page.getByTestId('template-bpmn-order').click();
  await expect(page.getByTestId('doc-title')).toHaveText('Order fulfilment (BPMN)');
  await expect(page.getByTestId('group-sales')).toBeVisible();
  await expect(page.getByTestId('group-shop')).toBeVisible();
  await expect(page.getByTestId('node-paid').locator('path').first()).toBeVisible();
  // lanes are stacked bands: Sales is above Warehouse, with the same left edge
  await page.waitForTimeout(800); // let fit-view finish zooming before measuring
  const a = (await page.getByTestId('group-sales').boundingBox())!;
  const b = (await page.getByTestId('group-warehouse').boundingBox())!;
  expect(a.y + a.height).toBeLessThanOrEqual(b.y + 2);
  expect(Math.abs(a.x - b.x)).toBeLessThan(2);
  await page.getByTestId('play').click();
  await expect(page.getByTestId('caption')).toBeVisible({ timeout: 10_000 });
  await page.screenshot({ path: 'e2e-shots/bpmn-order.png' });

  await page.getByRole('button', { name: 'Templates' }).click();
  await page.getByTestId('tcat-Databases & ERD').click();
  await page.getByTestId('template-schema-blog').click();
  await expect(page.getByTestId('node-posts')).toContainText('author_id');
  await expect(page.getByTestId('node-posts')).toContainText('FK');
  await page.screenshot({ path: 'e2e-shots/schema-blog.png' });
});

test('shape palette: categories collapse, open ones are remembered, search opens matches', async ({ page }) => {
  await fresh(page);
  await expect(page.getByTestId('shape-cache')).toBeVisible();
  await expect(page.getByTestId('shape-usecase')).toHaveCount(0); // its category starts closed
  await page.getByTestId('lib-sec-usecase').click();
  await expect(page.getByTestId('shape-usecase')).toBeVisible();
  await page.getByTestId('lib-sec-data').click();
  await expect(page.getByTestId('shape-cache')).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId('shape-usecase')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId('shape-cache')).toHaveCount(0);
  await page.getByPlaceholder(/Search shapes/).fill('redis');
  await expect(page.getByTestId('shape-cache')).toBeVisible();
});
