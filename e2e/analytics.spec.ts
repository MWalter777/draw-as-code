import { test, expect, type Page } from '@playwright/test';

/**
 * Product analytics, checked through the dataLayer (no tag is configured in tests, so every
 * event is pushed there and nothing leaves the browser).
 */
type Ev = { event: string; [k: string]: unknown };
const events = (page: Page) => page.evaluate(() => ((window as unknown as { dataLayer?: unknown[] }).dataLayer ?? []).filter((e): e is Ev => typeof e === 'object' && e !== null && 'event' in e && !String((e as Ev).event).startsWith('gtm.')) as Ev[]);
const named = async (page: Page, name: string) => (await events(page)).filter((e) => e.event === name);

test('landing: one page_view, tracked CTA, FAQ opening, then the editor', async ({ page }) => {
  // A new browser context: an empty tab session, so this is the visit's landing page.
  await page.goto('/home?utm_source=test&utm_medium=e2e');
  await expect.poll(async () => (await named(page, 'page_view')).length).toBe(1);
  await page.waitForTimeout(300);
  const views = await named(page, 'page_view');
  expect(views).toHaveLength(1); // no duplicate page_view (Strict Mode, re-renders)
  expect(views[0]).toMatchObject({ page_type: 'landing', page_path: '/home' });
  expect(String(views[0].page_location)).not.toContain('utm_'); // query strings are dropped
  expect(await named(page, 'landing_page_view')).toEqual([expect.objectContaining({ utm_source: 'test', utm_medium: 'e2e', landing_page: '/home' })]);

  // FAQ: opening counts, closing does not.
  const q = page.locator('#faq summary').first();
  await q.scrollIntoViewIfNeeded();
  await q.click();
  await q.click();
  await expect.poll(async () => (await named(page, 'faq_opened')).length).toBe(1);
  expect((await named(page, 'faq_opened'))[0]).toMatchObject({ element_id: 'faq_1', section: 'faq' });

  // Primary CTA, then the editor's own events after the client-side navigation.
  await page.evaluate(() => { localStorage.setItem('dac:tour-seen', '1'); });
  await page.getByTestId('lp-hero-cta').click();
  await expect(page).toHaveURL(/\/app/);
  await expect.poll(async () => (await named(page, 'primary_cta_clicked')).length).toBe(1);
  expect((await named(page, 'primary_cta_clicked'))[0]).toMatchObject({ element_id: 'hero_start_drawing', section: 'hero', destination: '/app' });
  await expect.poll(async () => (await named(page, 'page_view')).map((e) => e.page_type)).toEqual(['landing', 'editor']);
  await expect.poll(async () => (await named(page, 'editor_opened')).length).toBe(1);
});

test('studio: template, export and share events carry no diagram content', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/app');
  await page.evaluate(() => { indexedDB.deleteDatabase('keyval-store'); localStorage.setItem('dac:tour-seen', '1'); sessionStorage.clear(); });
  await page.goto('/app?template=saga');
  await expect(page.locator('.react-flow__node').first()).toBeVisible({ timeout: 30_000 });
  await expect.poll(async () => (await named(page, 'editor_opened'))[0]).toMatchObject({ source: 'template_link', template_id: 'saga' });
  expect(await named(page, 'diagram_template_selected')).toEqual([expect.objectContaining({ template_id: 'saga', section: 'website' })]);

  await page.getByTestId('export-btn').click();
  await expect(page.getByTestId('export-dialog')).toBeVisible();
  await page.getByTestId('fmt-svg').click();
  const download = page.waitForEvent('download');
  await page.getByTestId('do-export').click();
  await download;
  await expect.poll(async () => (await events(page)).map((e) => e.event).filter((n) => n.startsWith('export_'))).toEqual(['export_dialog_opened', 'export_started', 'export_completed']);
  expect((await named(page, 'export_completed'))[0]).toMatchObject({ format: 'svg' });
  await page.getByTestId('export-close').click();

  await page.getByTestId('more-btn').click();
  await page.getByTestId('share-btn').click();
  await expect.poll(async () => (await events(page)).map((e) => e.event).filter((n) => n.startsWith('share_'))).toEqual(['share_button_clicked', 'share_link_created', 'share_link_copied']);

  // Nothing that identifies the diagram's contents or the share link leaves the page.
  const all = JSON.stringify(await events(page));
  expect(all).not.toContain('#share=');
  expect(all).not.toMatch(/Orders|Payments|Inventory|Saga/); // node labels and the diagram name
  for (const e of await events(page)) for (const v of Object.values(e)) if (typeof v === 'string') expect(v.length).toBeLessThanOrEqual(100);
});
