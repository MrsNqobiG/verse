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

test('chapter compare keeps markers and fits two columns', async ({ page }) => {
  await page.goto('/bible?ref=John%201');
  await page.getByRole('button', { name: 'Compare versions side by side' }).click();
  await expect(page.locator('.v-alt').first()).toContainText('In the beginning');
  await expect(page.locator('#v2')).toHaveAttribute('data-hue', 'rose');
  await expect(page.locator('#v2')).toHaveAccessibleName(/highlighted/);
  expect(await serious(page, '.cmp-tools')).toEqual([]);
  expect(await serious(page, '.stacked')).toEqual([]);
  await page.getByText('Side by side', { exact: true }).click();
  const cols = page.locator('.compare > section');
  await expect(cols).toHaveCount(3);
  const [a, b] = [await cols.nth(0).boundingBox(), await cols.nth(1).boundingBox()];
  expect(b!.x).toBeGreaterThan(a!.x + a!.width - 1);
  expect(b!.x + b!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  expect(await serious(page, '.compare')).toEqual([]);
});

test('verse compare moves every version together', async ({ page }) => {
  await page.goto('/bible?ref=John%201');
  await page.locator('#v3').click();
  await page.getByRole('button', { name: 'Compare translations' }).click();
  const list = page.locator('.cmp-list li');
  await expect(list.first()).toContainText('All things were made by him');
  await page.getByRole('button', { name: 'Next verse in every version' }).click();
  await expect(list.first()).toContainText('In him was life');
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
  await expect(page.locator('.link-row').first()).toContainText('Genesis 1:1');
  expect(await serious(page, '.links-list')).toEqual([]);
  // John 1:2 has no cross references in the dataset: the lens says so, then 1:3 has its own.
  const next = page.getByRole('button', { name: 'Next verse', exact: true });
  await next.click();
  await expect(page.getByText(/No one has linked verse 2/)).toBeVisible();
  await next.click();
  await expect(page.locator('.link-row').first()).toContainText('Colossians 1:16');
});
