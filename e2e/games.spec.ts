import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// Each new game, played into a real in-play state (not just its lobby): no page errors, no serious accessibility
// problems, no sideways scroll on a phone.
const solo = async (p: Page) => { await p.getByRole('button', { name: /^(Play the computer|Play on my own|Drill on my own)$/ }).first().click(); };
const names = async (p: Page, list: string[]) => {
  for (const n of list) { await p.getByLabel('Player name').fill(n); await p.getByRole('button', { name: 'Add player' }).click(); }
  await p.getByRole('button', { name: `Start with ${list.length}` }).click();
};
const answer = async (p: Page) => { await p.locator('.bq-opt').first().click(); };

const GAMES: Record<string, (p: Page) => Promise<void>> = {
  patience: async () => {},
  snap: solo,
  pairs: solo,
  fishers: solo,
  families: solo,
  amen: solo,
  serpents: solo,
  refuge: solo,
  manna: solo,
  frogs: solo,
  'connect-verses': async (p) => { for (const o of (await p.locator('.cv-opt').all()).slice(0, 3)) await o.click(); await p.getByRole('button', { name: 'Check my links' }).click(); },
  where: async (p) => { await p.locator('.bmap').focus(); await p.keyboard.press('ArrowLeft'); await p.keyboard.press('Enter'); },
  'word-detective': async (p) => { await p.locator('.wd-w').first().click(); },
  sword: async (p) => { await solo(p); await p.getByRole('button', { name: 'Draw your sword' }).click(); },
  'quiz-night': async (p) => { await solo(p); await p.getByRole('button', { name: 'Start the round' }).click(); await answer(p); },
  bingo: async (p) => { await p.getByRole('button', { name: 'Play on my own' }).click(); await p.locator('.bingo-sq').first().click(); },
  armour: async (p) => { await solo(p); await p.getByRole('button', { name: /draw a lot/i }).click(); await p.locator('.bq-opt').first().waitFor(); await answer(p); },
  wolves: async (p) => { await names(p, ['Ana', 'Ben', 'Cat', 'Dan', 'Eve']); await p.getByRole('button', { name: /^I'm Ana/ }).click(); },
  'holy-moly': async (p) => { await names(p, ['Ana', 'Ben', 'Cat']); await p.getByRole('button', { name: /^I'm Ben/ }).click(); },
};

for (const [id, play] of Object.entries(GAMES)) {
  test(`${id} plays cleanly on a phone`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(() => { localStorage.setItem('verse:onboarded', 'true'); localStorage.removeItem('verse:games:names'); });
    await page.goto(`/connect/play?game=${id}`);
    await page.waitForLoadState('networkidle');
    await play(page);
    await page.waitForTimeout(400);
    const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).disableRules(['color-contrast']).analyze();
    const serious = axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(', ')}`);
    expect(serious, 'accessibility').toEqual([]);
    const sideways = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(sideways, 'sideways scroll (px)').toBeLessThanOrEqual(1);
    expect(errors, 'page errors').toEqual([]);
  });
}
