import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

test.beforeEach(async ({ page }) => { await page.addInitScript(() => { try { localStorage.setItem('verse:onboarded', 'true'); } catch { /* not the app frame */ } }); });
const bad = async (page: Page) => (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations.map((v) => `${v.id} ${v.nodes[0].target}`);
const kept = (page: Page) => page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('verse:checkins') ?? '{}')));
const seed = (page: Page, ns: number[]) => page.addInitScript((list) => {
  try { const d = (n: number) => { const x = new Date(); x.setDate(x.getDate() - n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
    if (!localStorage.getItem('verse:checkins')) localStorage.setItem('verse:checkins', JSON.stringify(Object.fromEntries(list.map((n) => [d(n), { word: 'Weary', feelings: ['Low'], sleep: 'Badly' }])))); } catch { /* not the app frame */ }
}, ns);

test('a check-in: a word, a bit more, then Your week (CHK-001 to CHK-006, CHK-011)', async ({ page }) => {
  await page.goto('/today');
  await expect(page.getByRole('radio', { name: 'Still' })).toHaveAttribute('aria-checked', 'false');
  expect(await kept(page)).toEqual([]); // looking at Today isn't checking in
  await page.getByRole('radio', { name: 'Weary' }).click();
  await page.getByRole('button', { name: 'Add a bit more' }).click();
  const sheet = page.getByRole('dialog');
  await page.waitForTimeout(600); await expect(sheet.getByText('Any of these too?')).toBeInViewport({ ratio: 1 }); await page.screenshot({ path: 'test-results/checkin-open.png' });
  await sheet.getByRole('button', { name: 'Anxious' }).click();
  await sheet.getByRole('group', { name: 'How did you sleep?' }).getByRole('button', { name: 'Badly' }).click();
  await sheet.getByRole('button', { name: 'Money' }).click();
  await expect(sheet.getByRole('button', { name: 'Anxious' })).toHaveAttribute('aria-pressed', 'true');
  await page.waitForTimeout(600); await page.screenshot({ path: 'test-results/checkin-sheet.png' });
  expect(await bad(page)).toEqual([]);
  expect(await kept(page)).toEqual([{ word: 'Weary', feelings: ['Anxious'], sleep: 'Badly', mind: ['Money'] }]);
  await sheet.getByRole('button', { name: 'Done' }).click(); await expect(sheet).toBeHidden();
  await page.evaluate(() => document.querySelector('.ci-next')!.scrollIntoView({ block: 'center' })); await page.waitForTimeout(500); await page.screenshot({ path: 'test-results/checkin-today.png' });
  await page.getByRole('button', { name: 'Your week' }).click();
  await expect(page.getByText('Weary, Anxious')).toBeVisible(); await expect(page.getByText('Slept: badly')).toBeVisible();
  await page.waitForTimeout(900); await page.screenshot({ path: 'test-results/checkin-week.png', fullPage: true });
  await page.getByRole('button', { name: 'Delete Today' }).click(); expect((await kept(page)).length).toBe(1);
  await page.getByRole('button', { name: 'Tap again to delete Today' }).click();
  await expect.poll(() => kept(page)).toEqual([]);
});

test('"What would help today?" goes somewhere real', async ({ page }) => {
  for (const [name, url] of [['Support', /\/study\/gentle/], ['Wisdom', /\/bible\?ref=Proverbs/], ['Celebrate', /journals\?j=gratitude/], ['Just my plan', /\/study\/plans/]] as const) {
    await page.goto('/today/week'); await page.getByRole('button', { name: 'Add to today' }).click();
    await page.getByRole('dialog').getByRole('button', { name }).click(); await expect(page).toHaveURL(url);
  }
});

test('two heavy weeks get one gentle word, and "Not now" is respected (CHK-012)', async ({ page }) => {
  await seed(page, [0, 2, 5, 7, 9, 12]);
  await page.goto('/today');
  const word = page.getByRole('heading', { name: 'It’s been a heavy couple of weeks' });
  await expect(word).toBeVisible(); await word.evaluate((e) => e.scrollIntoView({ block: 'center' })); await page.waitForTimeout(500); await page.screenshot({ path: 'test-results/checkin-heavy.png' });
  expect(await bad(page)).toEqual([]);
  await page.getByRole('button', { name: 'Not now' }).click(); await expect(word).toHaveCount(0);
  await page.reload(); await expect(page.getByRole('button', { name: 'Your week' })).toBeVisible(); await expect(word).toHaveCount(0);
  await page.getByRole('button', { name: 'Your week' }).click();
  await expect(page.getByRole('button', { name: 'The week after' })).toBeDisabled();
  await page.getByRole('button', { name: 'The week before' }).click(); await expect(page.locator('.my-days-list b')).toHaveCount(3);
  const file = page.waitForEvent('download'); await page.getByRole('button', { name: 'Download all of it' }).click(); expect((await file).suggestedFilename()).toMatch(/^my-check-ins-/);
  await page.getByRole('button', { name: 'Delete all of it' }).click(); await page.getByRole('button', { name: 'Tap again to delete them all' }).click();
  await expect.poll(() => kept(page)).toEqual([]);
});

test('Your week holds up in larger text', async ({ page }) => {
  await seed(page, [0, 1, 3]);
  await page.addInitScript(() => { try { localStorage.setItem('verse:a11y', JSON.stringify({ dwell: false, big: true, theme: 'auto' })); } catch { /* not the app frame */ } });
  await page.goto('/today/week'); await expect(page.getByText('Weary, Low').first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
  await page.screenshot({ path: 'test-results/checkin-large.png', fullPage: true });
});
