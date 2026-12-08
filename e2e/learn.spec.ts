import { test, expect, type Page } from '@playwright/test';

/** The learning hub: hub search, article player controls, editor hand-off and analytics. */
type Ev = { event: string; [k: string]: unknown };
const named = (page: Page, name: string) => page.evaluate((n) => ((window as unknown as { dataLayer?: Ev[] }).dataLayer ?? []).filter((e) => e && e.event === n), name);

test('hub: guides, topics and client-side search', async ({ page }) => {
  // Compile the article route first: in `next dev` a first compile can reload the page mid-click.
  await page.request.get('/learn/kafka-explained');
  await page.goto('/learn');
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.getByTestId('learn-card-kafka-explained')).toBeVisible();
  await expect.poll(async () => (await named(page, 'learn_hub_viewed')).length).toBe(1);

  await page.getByTestId('learn-search').fill('consumer groups');
  const results = page.getByTestId('learn-search-results');
  await expect(results.getByRole('link')).toHaveCount(1);
  await expect(results).toContainText('Apache Kafka explained');
  // Only a bucket of the result count is sent, never the query.
  await expect.poll(async () => (await named(page, 'article_search_used')).length).toBeGreaterThan(0);
  const s = (await named(page, 'article_search_used'))[0];
  expect(s).toMatchObject({ count: '1-5', status: 'results' });
  expect(JSON.stringify(s)).not.toContain('consumer');

  await results.getByRole('link').first().click();
  // The first visit to an article compiles the route in `next dev`, which can take several seconds.
  await expect(page).toHaveURL(/\/learn\/kafka-explained$/, { timeout: 30_000 });
  await expect.poll(async () => (await named(page, 'related_article_clicked')).length).toBe(1);
});

test('article: diagrams play, step and open in the editor', async ({ page }) => {
  // Compile the studio route first so the hand-off click below isn't racing `next dev`.
  await page.request.get('/app');
  await page.goto('/learn/kafka-explained');
  await expect(page.locator('h1')).toHaveCount(1);
  await expect.poll(async () => (await named(page, 'article_viewed')).length).toBe(1);
  expect((await named(page, 'article_viewed'))[0]).toMatchObject({ article_slug: 'kafka-explained', category: 'message-brokers' });

  // Static picture and its text explanation are in the server HTML.
  const fig = page.locator('figure[data-diagram="kafka-partitions"]');
  await expect(fig.locator('figcaption')).toContainText('customer-7');

  const player = page.getByTestId('article-diagram-kafka-partitions');
  await player.scrollIntoViewIfNeeded();
  await expect(player.getByTestId('dg-play')).toHaveAttribute('aria-pressed', 'true'); // autoplay in view
  await player.getByTestId('dg-play').click();
  await expect(player.getByTestId('dg-play')).toHaveAttribute('aria-pressed', 'false');
  await player.getByTestId('dg-replay').click();
  await player.getByTestId('dg-next').click();
  await expect(player).toContainText(/Step \d\/3/);
  await expect.poll(async () => (await named(page, 'article_diagram_interacted')).map((e) => e.interaction_type)).toEqual(expect.arrayContaining(['pause', 'replay', 'step_next']));
  expect((await named(page, 'article_diagram_interacted'))[0]).toMatchObject({ article_slug: 'kafka-explained', diagram_type: 'kafka-partitions' });

  // Table of contents.
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.locator('aside [data-toc="replication"]').click();
  await expect(page).toHaveURL(/#replication$/);
  await expect.poll(async () => (await named(page, 'article_toc_clicked')).length).toBe(1);
  expect((await named(page, 'article_toc_clicked'))[0]).toMatchObject({ article_slug: 'kafka-explained', content_section: 'replication' });

  // Scrolling reports depth milestones.
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect.poll(async () => (await named(page, 'article_scroll_depth')).map((e) => e.percent_scrolled)).toEqual(expect.arrayContaining([25, 50]));

  // "Edit this diagram" carries the diagram to the studio through a share link.
  await page.evaluate(() => { localStorage.setItem('dac:tour-seen', '1'); });
  await page.getByTestId('open-kafka-partitions').click();
  // The studio reads #share= and then removes it from the address bar.
  await expect(page).toHaveURL(/\/app(#share=.*)?$/, { timeout: 30_000 });
  await expect(page.locator('.react-flow__node-tech')).toHaveCount(4, { timeout: 30_000 });
  const opened = await named(page, 'article_diagram_opened_in_editor');
  expect(opened[0]).toMatchObject({ article_slug: 'kafka-explained', diagram_type: 'kafka-partitions', cta_location: 'diagram_toolbar' });
  expect(JSON.stringify(opened)).not.toContain('#share=');
});

test('article on a phone: no horizontal scroll, mobile table of contents', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/learn/event-driven-architecture-explained');
  await expect(page.locator('.lr-toc-mobile')).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test('spanish: hub search, localized player and editor hand-off', async ({ page }) => {
  await page.goto('/es/learn');
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(page.locator('h1')).toContainText('Aprende cómo funcionan');
  // Accent-insensitive search over the Spanish index; results stay in /es.
  await page.getByTestId('learn-search').fill('grupos de consumidores');
  const results = page.getByTestId('learn-search-results');
  await expect(results.getByRole('link')).toHaveCount(1);
  await results.getByRole('link').first().click();
  await expect(page).toHaveURL(/\/es\/learn\/kafka-explained$/);

  const fig = page.locator('figure[data-diagram="kafka-partitions"]');
  await expect(fig.locator('figcaption')).toContainText('Qué muestra');
  const player = page.getByTestId('article-diagram-kafka-partitions');
  await player.scrollIntoViewIfNeeded();
  await player.getByTestId('dg-play').click();
  await player.getByTestId('dg-next').click();
  await expect(player).toContainText(/Paso \d+\/\d+/);
  await expect(player.getByTestId('dg-next')).toHaveAttribute('aria-label', 'Paso siguiente');

  await page.getByTestId('open-kafka-partitions').click();
  await expect(page).toHaveURL(/\/app\?lang=es(#share=.*)?$/);
  await expect(page.locator('.react-flow__node-tech')).toHaveCount(4);
});
