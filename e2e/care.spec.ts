import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

test.use({ timezoneId: 'Africa/Johannesburg' });
test.beforeEach(async ({ page }) => { await page.addInitScript(() => { try { localStorage.setItem('verse:onboarded', 'true'); } catch { /* not the app frame */ } }); });
const bad = async (page: Page, part: string) => (await new AxeBuilder({ page }).include(part).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations.map((v) => `${v.id} ${v.nodes[0].target}`);

test('a journal page that sounds like danger offers a number, stays private and still saves (SUP-009)', async ({ page }) => {
  await page.goto('/study/journals?j=guilt-grace');
  const box = page.getByRole('textbox').first();
  await box.fill('I want to die to myself every day');
  await page.waitForTimeout(1000);
  await expect(page.getByText('That sounds really heavy.')).toHaveCount(0);

  const sent: string[] = []; page.on('request', (r) => sent.push(r.url() + (r.postData() ?? '')));
  await box.fill('I just want to die');
  await expect(page.getByText('That sounds really heavy.')).toBeVisible();
  await expect(page.getByRole('link', { name: /Call 0800 567 567/ })).toHaveAttribute('href', 'tel:0800567567');
  await expect(box).toBeFocused();
  await expect(page.getByRole('link', { name: /Call 0800 567 567/ })).toBeInViewport({ ratio: 1 }); // seen without scrolling, right under what they wrote
  expect(await bad(page, '.care')).toEqual([]);
  await page.screenshot({ path: 'test-results/care-card.png' });

  await page.getByRole('button', { name: 'Keep this page' }).click();
  await expect(page.getByRole('heading', { name: 'Journals', level: 1 })).toBeVisible();
  await expect(page.getByText('That sounds really heavy.')).toBeVisible(); // still there once the page is closed
  expect(sent.filter((u) => /want%20to%20die|want to die/.test(u))).toEqual([]);
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => /care|help|crisis/.test(k)))).toEqual([]);

  await page.getByRole('button', { name: 'Put this away' }).click();
  await expect(page.getByText('That sounds really heavy.')).toHaveCount(0);
});

test('a prayer on my list keeps the card after it is added, and leads to the right help', async ({ page }) => {
  await page.goto('/connect');
  await page.getByRole('button', { name: /My list/ }).first().click();
  await page.getByRole('button', { name: '+ New' }).click();
  await page.getByLabel("What's on your heart?").fill('My husband beats me');
  await page.getByRole('button', { name: 'Add to my list' }).click();
  await expect(page.getByRole('link', { name: /Call 0800 428 428/ })).toBeVisible();
  await page.getByRole('link', { name: 'Other ways to get help' }).click();
  await expect(page.locator('.help-lines h2').first()).toHaveText('GBV Command Centre');
  expect(new URL(page.url()).pathname + new URL(page.url()).search).toBe('/help'); // nothing about why, for whoever holds the phone next
  await page.goto('/you'); await page.getByRole('link', { name: 'Get help now' }).click();
  await expect(page.locator('.help-lines h2').first()).toHaveText('Suicide Crisis Helpline');
});

test('Get help works with no signal, in larger text, and for other countries', async ({ page, context }) => {
  await page.goto('/you');
  await context.setOffline(true);
  await page.getByRole('link', { name: 'Get help now' }).click();
  await expect(page.getByRole('link', { name: '112 Any emergency, from a cellphone' })).toHaveAttribute('href', 'tel:112');
  await expect(page.getByRole('link', { name: 'Call 116' })).toBeVisible();
  for (const big of [false, true]) {
    await page.evaluate((b) => { localStorage.setItem('verse:a11y', JSON.stringify({ dwell: false, big: b, theme: 'auto' })); window.dispatchEvent(new CustomEvent('verse-store', { detail: 'a11y' })); }, big);
    await expect(page.locator('html')).toHaveAttribute('data-big', String(big));
    expect(await bad(page, '.help'), `larger text ${big}`).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `larger text ${big}`).toBeLessThanOrEqual(1);
    expect(await page.getByLabel('Where are you?').evaluate((e) => parseFloat(getComputedStyle(e).fontSize)), `larger text ${big}`).toBeCloseTo(big ? 20 : 16, 1);
    await page.screenshot({ path: `test-results/care-help-${big ? 'big' : 'normal'}.png`, fullPage: true });
  }
  await page.getByLabel('Where are you?').selectOption('Somewhere else');
  await expect(page.getByText('Call your local emergency number, or go to the nearest hospital.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open Find A Helpline' })).toBeVisible();
});

test('searching for words like these finds help first', async ({ page }) => {
  await page.goto('/search');
  await page.getByLabel('Search Verse').fill('I want to die');
  await expect(page.getByRole('link', { name: /Get help now/ })).toBeVisible();
});

const heavy = (page: Page) => page.getByText('That sounds really heavy.'), hurt = (page: Page) => page.getByText('What’s happening to you isn’t okay.');
test('the card outlasts the note, step or box it came from', async ({ page }) => {
  // A Bible note: the sheet closes when it's saved, even before the pause is over.
  await page.goto('/bible?ref=Psalm%2023');
  await page.locator('.v').first().click();
  await page.getByRole('button', { name: 'Add a note' }).click();
  await page.getByLabel('Your note on this verse').fill('I just want to die');
  await page.getByRole('button', { name: /^Save/ }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(heavy(page)).toBeVisible(); await expect(page.getByRole('link', { name: /Call 0800 567 567/ })).toBeInViewport({ ratio: 1 });
  expect(await bad(page, '.care')).toEqual([]);
  await page.screenshot({ path: 'test-results/care-bible.png' });
  await page.getByRole('button', { name: 'Put this away' }).click(); await expect(heavy(page)).toHaveCount(0);

  // Study: going to another step keeps it.
  await page.goto('/study?ref=Psalm%2023');
  await page.getByRole('button', { name: 'AFTER' }).click();
  await page.getByLabel('What jumped off the page?').fill('My husband beats me');
  await page.getByRole('button', { name: 'BEFORE' }).click();
  await expect(hurt(page)).toBeVisible();
});
test('each answer is looked at, and the more dangerous one wins', async ({ page }) => {
  await page.goto('/study/growth');
  const boxes = page.locator('textarea');
  await boxes.nth(0).fill('My husband beats me'); await expect(hurt(page)).toBeVisible();
  await boxes.nth(1).fill('I want to die'); await expect(heavy(page)).toBeVisible(); await expect(hurt(page)).toHaveCount(0);
  await boxes.nth(1).fill(''); await expect(heavy(page)).toBeVisible();
});
test('a journal taken a step at a time keeps the card, and a long page is read to the end', async ({ page }) => {
  await page.goto('/study/journals?j=lectio');
  await page.locator('textarea').fill('I want to die'); await expect(heavy(page)).toBeVisible();
  await page.getByRole('button', { name: "When you're ready" }).click();
  await expect(heavy(page)).toBeVisible();
  await page.locator('textarea').fill('I read a long chapter today. '.repeat(300));
  await page.getByRole('button', { name: 'Keep this page' }).click();
  await expect(page.getByRole('heading', { name: 'Journals', level: 1 })).toBeVisible();
  await expect(heavy(page)).toBeVisible();
});
