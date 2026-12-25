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
    || r.request().url().includes('/lookup?')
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

/** Two minutes of silence as a WAV, so playing, seeking and finishing are real. */
const silence = (() => {
  const n = 8000 * 120, b = Buffer.alloc(44 + n, 128);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(8000, 24); b.writeUInt32LE(8000, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write('data', 36); b.writeUInt32LE(n, 40);
  return b;
})();
const ep = (n: number) => ({ id: `e${n}`, title: `Test episode ${n}`, date: Date.UTC(2026, 11, n), audio: `https://cdn.example.org/${n}.wav`, type: 'audio/wav', seconds: 120, link: '', summary: `Notes for episode ${n}.` });
async function feeds(page: Page) {
  await page.route('https://feeds.test.workers.dev/podcast/**', (r) => r.fulfill({ headers: { 'access-control-allow-origin': '*' },
    json: { title: 'Test Show One', by: 'Publisher A', image: '', link: '', summary: '', episodes: [{ ...ep(1), chapters: [{ at: 0, title: 'Hello' }, { at: 60, title: 'Halfway' }] }, ep(2), ep(3)] } }));
  await page.route('https://cdn.example.org/**', (r) => {
    const from = Number(r.request().headers().range?.match(/bytes=(\d+)-/)?.[1] ?? 0);
    return r.fulfill({ status: 206, contentType: 'audio/wav', body: silence.subarray(from), headers: { 'accept-ranges': 'bytes', 'content-range': `bytes ${from}-${silence.length - 1}/${silence.length}` } });
  });
}
const openShow = async (page: Page) => {
  await page.goto('/content');
  await page.getByRole('tab', { name: 'Podcasts' }).click();
  await page.getByRole('button', { name: /Test Show One/ }).click();
  await expect(page.getByRole('button', { name: 'Play Test episode 1', exact: true })).toBeVisible();
};

test('podcasts list Apple\'s chart, search it, follow a show, and say so when a feed won\'t load', async ({ page }) => {
  await page.route('https://feeds.test.workers.dev/**', (r) => r.abort());
  await page.goto('/content');
  await page.getByRole('tab', { name: 'PODCASTS' }).click();
  await expect(page.getByRole('button', { name: /Test Show One/ })).toBeVisible();
  expect(await serious(page)).toEqual([]);
  await page.getByRole('searchbox', { name: 'Search Christian podcasts' }).fill('ruth');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await page.getByRole('button', { name: /Found Show/ }).click();
  await expect(page.getByText(/This show's feed didn't load/)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Apple Podcasts' })).toHaveAttribute('href', 'https://podcasts.apple.com/podcast/id333');
  await page.getByRole('button', { name: 'Follow' }).click();
  await expect(page.getByRole('button', { name: 'Following' })).toHaveAttribute('aria-pressed', 'true');
  expect(await serious(page)).toEqual([]);
  const sideways = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(sideways).toBeLessThanOrEqual(1);
});

test('an episode plays on across screens, keeps its place, and the queue follows it (MED-030)', async ({ page }) => {
  test.slow(); // real playing, on a slow machine
  await feeds(page);
  await openShow(page);
  for (const n of [2, 3]) {
    await page.getByRole('button', { name: `Test episode ${n}`, exact: false }).first().click();
    await page.getByRole('button', { name: 'Add to queue' }).click();
    await expect(page.getByRole('button', { name: 'In your queue' })).toBeVisible();
  }
  await page.getByRole('button', { name: 'Play Test episode 1', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Pause Test episode 1' })).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click();
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Today' }).click();
  const bar = page.getByRole('region', { name: 'Podcast player' });
  await expect(bar.getByRole('button', { name: 'Pause podcast' })).toBeVisible();
  expect(await serious(page)).toEqual([]);

  await bar.getByRole('button', { name: /Open the player/ }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByRole('button', { name: /^Chapters/ }).click();
  await sheet.getByRole('button', { name: /Halfway/ }).click();
  await expect(sheet.getByRole('slider')).toHaveAttribute('aria-valuetext', /^1:0\d of 2:00$/);
  await sheet.getByRole('button', { name: 'Move Test episode 3 up' }).click();
  await expect(sheet.locator('.pod-q b')).toHaveText(['Test episode 3', 'Test episode 2']);
  expect(await serious(page)).toEqual([]);
  await sheet.getByRole('button', { name: 'Skip to next' }).click();
  await expect(sheet.getByRole('heading', { name: 'Test episode 3' })).toBeVisible();
  await expect(sheet.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
  await sheet.getByRole('slider').fill('118'); // no key or finger let go of, like a screen reader's swipe. Heard to the end: the next one starts by itself
  await expect(sheet.getByRole('heading', { name: 'Test episode 2' })).toBeVisible({ timeout: 10_000 });
  await expect(sheet.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
  await sheet.getByRole('button', { name: 'Forward 30 seconds' }).click();

  // Opening the app again never starts sound by itself; it offers the place you stopped.
  await page.goto('/content');
  await expect(page.getByRole('region', { name: 'Podcast player' })).toHaveCount(0);
  await page.getByRole('button', { name: /Test episode 2.*from 0:3\d/ }).click();
  await expect(page.getByRole('region', { name: 'Podcast player' }).getByRole('button', { name: 'Pause podcast' })).toBeVisible();
  const sideways = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(sideways).toBeLessThanOrEqual(1);
});

test('the player bar is readable on light and sepia paper, and a video quietens it (MED-030)', async ({ page }) => {
  await feeds(page);
  await openShow(page);
  await page.getByRole('button', { name: 'Play Test episode 1', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click();
  const bar = page.getByRole('region', { name: 'Podcast player' });
  for (const theme of ['light', 'sepia', 'dark']) {
    await page.evaluate((t) => { localStorage.setItem('verse:a11y', JSON.stringify({ dwell: false, big: false, theme: t })); window.dispatchEvent(new CustomEvent('verse-store', { detail: 'a11y' })); }, theme);
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Bible' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme === 'dark' ? '' : theme);
    await expect(bar).toBeVisible();
    const bad = (await new AxeBuilder({ page }).include('.pod-bar').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations.map((v) => v.id);
    expect(bad, theme).toEqual([]);
  }
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Content' }).click();
  await page.getByRole('tab', { name: 'Music' }).click();
  await page.getByRole('button', { name: /Goodness of God/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click();
  await expect(bar.getByRole('button', { name: 'Play podcast' })).toBeVisible();
});

test('a shared link opens the episode at its moment and waits for a tap (MED-030)', async ({ page }) => {
  await feeds(page);
  await page.goto('/content?show=333&ep=e2&t=45');
  await expect(page.getByRole('heading', { name: 'Shared with you' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Pause/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Play Test episode 2 from 0:45' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click();
  await page.getByRole('button', { name: /Open the player/ }).click();
  await expect(page.getByRole('slider')).toHaveAttribute('aria-valuetext', /^0:4\d of 2:00$/);
  // Paused somewhere else, a new link to the same episode still goes to its moment.
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click();
  const play = page.getByRole('region', { name: 'Podcast player' }).getByRole('button', { name: 'Play podcast' });
  await page.keyboard.press('Tab'); await play.focus();
  expect(await play.evaluate((el) => getComputedStyle(el).boxShadow)).not.toBe('none');
  await page.evaluate(() => { history.pushState(null, '', '/content?show=333&ep=e2&t=90'); dispatchEvent(new PopStateEvent('popstate')); });
  await page.getByRole('button', { name: 'Play Test episode 2 from 1:30' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click();
  await page.getByRole('button', { name: /Open the player/ }).click();
  await expect(page.getByRole('slider')).toHaveAttribute('aria-valuetext', /^1:3\d of 2:00$/);
  await page.goto('/content?show=333&ep=gone');
  await expect(page.getByText(/isn't among this show's newest any more/)).toBeVisible();
});
