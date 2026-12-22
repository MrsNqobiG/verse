import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// Content (MED-001, MED-020, MED-030) on a phone. Apple's directory is stubbed, so this needs no network and makes
// no claims about what Apple's chart holds on any day.
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze())
  .violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.length} (${v.nodes[0].target.join(' ')})`);
const CHART = { feed: { entry: [
  { id: { attributes: { 'im:id': '111' } }, 'im:name': { label: 'Test Show One' }, 'im:artist': { label: 'Publisher A' }, 'im:image': [{ label: '' }] },
  { id: { attributes: { 'im:id': '222' } }, 'im:name': { label: 'Test Show Two' }, 'im:artist': { label: 'Publisher B' } },
] } };

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem('verse:onboarded', 'true'); } catch { /* not the app frame */ } });
  await page.route('https://itunes.apple.com/**', (r) => r.request().url().includes('/search?')
    ? r.fulfill({ json: { results: [{ collectionId: 333, collectionName: 'Found Show', artistName: 'Publisher C' }] } })
    : r.fulfill({ json: CHART }));
  await page.route('https://www.youtube.com/iframe_api', (r) => r.abort());
  await page.route('https://www.youtube-nocookie.com/**', (r) => r.fulfill({ body: '<html><body>player</body></html>', contentType: 'text/html' }));
});

test('music plays inside the app, in YouTube\'s player, only after a tap', async ({ page }) => {
  await page.goto('/content');
  await page.getByRole('tab', { name: 'Music' }).click();
  await expect(page.locator('iframe[src*="youtube"]')).toHaveCount(0);
  await page.getByRole('button', { name: /Goodness of God/ }).click();
  await expect(page.locator('iframe[src*="youtube"]')).toHaveAttribute('src', /^https:\/\/www\.youtube-nocookie\.com\/embed\/9sE5kEnitqE\?autoplay=1/);
  await expect(page.getByRole('dialog').getByRole('link')).toHaveCount(0); // nothing of ours sends people out of the app
  expect(await serious(page)).toEqual([]);
  await page.getByRole('dialog').getByRole('button', { name: /Jireh/ }).click();
  await expect(page.locator('iframe[src*="youtube"]')).toHaveAttribute('src', /mC-zw0zCCtg/);
});

test('watch search narrows the films and says when nothing matches', async ({ page }) => {
  await page.goto('/content');
  await page.getByRole('tab', { name: 'WATCH' }).click();
  const search = page.getByRole('searchbox', { name: /Search videos/ });
  await search.fill('Samson');
  await expect(page.getByRole('button', { name: 'Play Samson and the Spirit of God' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Play Isaiah 61 and the Spirit of God' })).toHaveCount(0);
  await search.fill('zzzz');
  await expect(page.getByText('Nothing matches "zzzz" yet.')).toBeVisible();
  await page.getByRole('button', { name: /^Play Advent: Joy$/ }).click();
  await expect(page.locator('iframe')).toHaveAttribute('src', /^https:\/\/www\.youtube-nocookie\.com\/embed\/zE-BRp51uzQ\?autoplay=1/);
  expect(await serious(page)).toEqual([]);
});

test('podcasts list Apple\'s chart, search it, follow a show, and say where episodes are without the feeds service', async ({ page }) => {
  await page.goto('/content');
  await page.getByRole('tab', { name: 'PODCASTS' }).click();
  await expect(page.getByRole('button', { name: /Test Show One/ })).toBeVisible();
  expect(await serious(page)).toEqual([]);
  await page.getByRole('searchbox', { name: 'Search Christian podcasts' }).fill('ruth');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page.getByRole('button', { name: /Found Show/ })).toBeVisible();
  await page.getByRole('button', { name: /Found Show/ }).click();
  await expect(page.getByText(/Episodes play here once the Verse feeds service is switched on/)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Apple Podcasts' })).toHaveAttribute('href', 'https://podcasts.apple.com/podcast/id333');
  await page.getByRole('button', { name: 'Follow' }).click();
  await expect(page.getByRole('button', { name: 'Following' })).toHaveAttribute('aria-pressed', 'true');
  expect(await serious(page)).toEqual([]);
  const sideways = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(sideways).toBeLessThanOrEqual(1);
});
