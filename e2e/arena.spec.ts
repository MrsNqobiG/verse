import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// The Arena with no account and no signal needed: a whole duel against the computer (GAM-001). Playing strangers and the
// boards are covered by rules-tests/arena.rules.test.ts, which runs the app's own client code on the emulator.
test.use({ viewport: { width: 375, height: 812 } });
const clean = async (page: Page) => {
  // Colours halfway through a fade aren't what anyone reads, so let anything that ends finish first.
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))));
  const bad = (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.map((n) => `${n.target.join(' ')} ${n.any[0]?.message ?? ''}`).join(' | ')}`);
  expect(bad, 'accessibility').toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), 'sideways scroll (px)').toBeLessThanOrEqual(1);
};
test('a full duel against the computer, from Play to the final stars', async ({ page }) => {
  test.slow(); // ten questions and four accessibility scans
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => localStorage.setItem('verse:onboarded', 'true'));
  await page.goto('/connect/play');
  await page.getByRole('button', { name: /^The Arena/ }).click();
  await expect(page.getByRole('heading', { name: 'Arena' })).toBeVisible();
  await clean(page);
  for (const b of await page.locator('.arena button').all()) { const r = await b.boundingBox(); if (r) expect(r.height).toBeGreaterThanOrEqual(43.5); }
  await page.locator('.ar-game', { hasText: 'Who Said It?' }).click();
  await page.locator('.ar-bots label', { hasText: 'Apollos' }).click();
  await page.getByRole('button', { name: 'Play Apollos' }).click();
  for (let i = 0; i < 10; i++) {
    await page.locator('.bq-opt').first().click();
    await expect(page.locator('.bq-opt.yes')).toHaveCount(1);
    await expect(page.locator('.verse-reveal')).toBeVisible();
    if (!i) await clean(page);
    await page.getByRole('button', { name: /Next question|See how you did/ }).click();
  }
  await expect(page.locator('.ar-versus li')).toHaveCount(2);
  await clean(page);
  await page.getByRole('button', { name: 'Back to the Arena' }).click();
  await page.getByRole('tab', { name: 'Nations' }).click();
  await clean(page);
  expect(errors, 'page errors').toEqual([]);
});
test('Pairs takes turns with the computer', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => localStorage.setItem('verse:onboarded', 'true'));
  await page.goto('/connect/play?game=pairs');
  await page.getByRole('button', { name: 'Play the computer' }).click();
  const tile = page.locator('.pair-tile:not(.up)');
  await expect(async () => { if (await page.getByText("Barnabas's turn").isVisible()) return; await tile.first().click({ timeout: 1000 }); await expect(page.getByText("Barnabas's turn")).toBeVisible({ timeout: 2500 }); }).toPass({ timeout: 25_000 });
  // Barnabas turns two cards, then either takes the pair or hands the turn back. Only his own two cards can bring about
  // either, so pairs found before his turn don't count. He must never get stuck.
  const got = page.locator('.pair-tile.got'), before = await got.count();
  await expect(async () => {
    const passed = await page.getByText('Your turn', { exact: true }).isVisible(), took = (await got.count()) > before, won = await page.getByRole('heading', { name: 'Bonus round' }).isVisible();
    expect(passed || took || won).toBe(true);
  }).toPass({ timeout: 15_000 });
  expect(errors, 'page errors').toEqual([]);
});
