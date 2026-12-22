import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// Compare (BIB-021 to BIB-023) and the Study lenses (STU-014, STU-045), on a phone. Needs the network: texts come from the Free Use Bible API.
const serious = async (page: Page, scope: string) => (await new AxeBuilder({ page }).include(scope).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze())
  .violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes[0].failureSummary}`);

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('verse:onboarded', 'true');
    localStorage.setItem('verse:highlights', JSON.stringify({ 'John 1:2': 'rose' }));
  });
});

test('chapter compare keeps markers and lines the columns up by verse', async ({ page }) => {
  await page.goto('/bible?ref=John%201');
  await page.getByRole('button', { name: 'Compare versions', exact: true }).click();
  await expect(page.locator('.v-alt').first()).toContainText('In the beginning');
  await expect(page.locator('#v2')).toHaveAttribute('data-hue', 'rose');
  await expect(page.locator('#v2')).toHaveAccessibleName(/highlighted/);
  expect(await serious(page, '.cmp-tools')).toEqual([]);
  expect(await serious(page, '.stacked')).toEqual([]);
  // On a phone, chapter by chapter is one whole chapter with the other versions a tap away, and it keeps your place.
  await page.getByText('Chapter by chapter', { exact: true }).click();
  await expect(page.locator('.cmp-grid')).toHaveCount(0);
  await page.locator('.ver-tabs').getByRole('button', { name: 'World English Bible', exact: true }).click();
  await expect(page.locator('#v3')).toContainText('All things were made through him');
  await expect(page.locator('#v2')).toHaveAttribute('data-hue', 'rose');
  await expect(page.locator('.ver-tabs button')).toHaveCount(3);
  await page.locator('.ver-tabs').getByRole('button', { name: 'King James Version', exact: true }).click();
  // BIB-023: with room to spare the chapters sit next to each other, one row per verse.
  await page.setViewportSize({ width: 1280, height: 900 });
  const row = page.locator('.cmp-grid li.cmp-row').nth(2).locator('> *');
  await expect(row).toHaveCount(3);
  const [a, b] = [await row.nth(0).boundingBox(), await row.nth(1).boundingBox()];
  expect(Math.abs(a!.y - b!.y)).toBeLessThan(2);
  expect(b!.x).toBeGreaterThan(a!.x + a!.width - 1);
  expect(b!.x + b!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  await expect(page.locator('#v2')).toHaveAttribute('data-hue', 'rose');
  expect(await serious(page, '.cmp-scroll')).toEqual([]);
});

test('verse compare moves every version together', async ({ page }) => {
  await page.goto('/bible?ref=John%201');
  await page.locator('#v3').click();
  await page.getByRole('button', { name: 'Compare translations' }).click();
  const list = page.locator('.cmp-list li');
  await expect(list.first()).toContainText('All things were made by him');
  await page.getByRole('button', { name: 'Next verse in every version' }).click();
  await expect(list.first()).toContainText('In him was life');
  // BIB-020: choose and order, by button (drag is the pointer alternative to the same order).
  await page.getByRole('button', { name: 'Choose and order versions' }).click();
  await page.getByRole('button', { name: 'Move KJV later' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'KJV moved to 2' })).toBeAttached();
  await page.getByRole('checkbox', { name: 'WEB', exact: true }).uncheck();
  expect(await serious(page, '.cmp-order')).toEqual([]);
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(list.nth(1).locator('.ver-open b')).toHaveText('KJV');
  await expect(page.locator('.cmp-list li b', { hasText: /^WEB$/ })).toHaveCount(0);
});

test('a word shows every place it is used, and notes sort the footnotes', async ({ page }) => {
  await page.goto('/study?ref=John%201');
  await page.getByRole('tab', { name: 'LANGUAGE' }).click();
  await page.locator('.iwords button').nth(4).click();
  // STU-014: λόγος (G3056) from the shipped index, with its renderings and verse list.
  await expect(page.locator('.occ')).toContainText(/times in \d+ verses/);
  await expect(page.locator('.occ')).toContainText('Translated as');
  await expect(page.locator('.occ-list .link-row')).toHaveCount(10);
  await page.getByRole('button', { name: 'Show 10 more' }).click();
  await expect(page.locator('.occ-list .link-row')).toHaveCount(20);
  expect(await serious(page, '.occ')).toEqual([]);
});

test('Matthew 1:23 sorts its notes and labels the Isaiah link', async ({ page }) => {
  await page.goto('/study?ref=Matthew%201');
  const next = page.getByRole('button', { name: 'Next verse', exact: true });
  for (let i = 0; i < 22; i++) await next.click();
  await expect(page.getByText('Verse 23 of 25')).toBeVisible();
  await page.getByRole('tab', { name: 'LANGUAGE' }).click();
  // STU-042: the BSB translators' own footnotes, split and sorted.
  await expect(page.locator('.vnote-list li').first()).toContainText('Translation choice');
  await expect(page.locator('.vnote-list')).toContainText('Quotation');
  expect(await serious(page, '.vnotes')).toEqual([]);
  // STU-045: Matthew 1:22 says "to fulfill", so the Isaiah 7:14 quotation is labelled a fulfilment.
  await page.getByRole('tab', { name: 'CONNECTIONS' }).click();
  await expect(page.getByRole('button', { name: /^Isaiah 7:14, Fulfilment/ })).toBeVisible();
  expect(await serious(page, '.link-web')).toEqual([]);
  await page.getByRole('tab', { name: 'List' }).click();
  await expect(page.locator('.link-row').first()).toContainText('Fulfilment');
});

test('study lenses show words and connections for the chosen verse', async ({ page }) => {
  await page.goto('/study?ref=John%201');
  await page.getByRole('tab', { name: 'LANGUAGE' }).click();
  await expect(page.locator('.iwords button')).toHaveCount(17);
  expect(await serious(page, '.iwords')).toEqual([]);
  await page.locator('.iwords button').nth(4).click();
  await expect(page.locator('.definition')).toContainText('λόγος');
  await page.keyboard.press('Escape');
  await page.getByRole('tab', { name: 'CONNECTIONS' }).click();
  await expect(page.getByRole('button', { name: /^Genesis 1:1/ })).toBeVisible();
  expect(await serious(page, '.link-web')).toEqual([]);
  await page.getByRole('tab', { name: 'List' }).click();
  await expect(page.locator('.link-row').first()).toContainText('Genesis 1:1');
  expect(await serious(page, '.links-list')).toEqual([]);
  // John 1:2 has no cross references in the dataset: the lens says so, then 1:3 has its own.
  const next = page.getByRole('button', { name: 'Next verse', exact: true });
  await next.click();
  await expect(page.getByText(/No one has linked verse 2/)).toBeVisible();
  await next.click();
  await expect(page.locator('.link-row').first()).toContainText('Colossians 1:16');
});
