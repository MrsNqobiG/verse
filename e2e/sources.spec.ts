import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// Where everything comes from (PIPE-004), opened from You, with every part unfolded and checked at phone width.
test('You leads to the sources, every part opens, and drafts are owned up to', async ({ page }) => {
  test.setTimeout(90_000); await page.setViewportSize({ width: 375, height: 812 }); await page.addInitScript(() => localStorage.setItem('verse:onboarded', 'true'));
  await page.goto('/you'); await page.getByRole('button', { name: 'Where everything comes from' }).click(); await expect(page.getByRole('heading', { name: 'Where it comes from' })).toBeVisible({ timeout: 40_000 });
  await expect(page.locator('.fold-row[aria-expanded="false"] + .reveal').first()).toHaveAttribute('inert', ''); // a shut part can't be tabbed into
  const shut = page.locator('.fold-row[aria-expanded="false"]'); for (let n = await shut.count(); n > 0; n--) { await shut.first().click(); await expect(shut).toHaveCount(n - 1); }
  await expect(page.getByRole('link', { name: /^STEPBible/ })).toBeVisible(); await expect(page.getByRole('link', { name: /CC BY-SA 4\.0/ }).first()).toHaveAttribute('href', /by-sa\/4\.0/); await expect(page.getByText(/Still a draft/)).toBeVisible();
  await page.waitForTimeout(650); await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getComputedTiming().endTime === Infinity));
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ') + ' ' + n.failureSummary).join(' | ')}`)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  expect(await page.locator('.src-list a').evaluateAll((l) => l.filter((a) => a.getBoundingClientRect().height < 43.5).map((a) => a.textContent))).toEqual([]);
  await page.screenshot({ path: 'test-results/sources.png' }); await page.screenshot({ path: 'test-results/sources-full.png', fullPage: true });
});
