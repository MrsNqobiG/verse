import { test, expect, type Browser, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// Two strangers, two phones, the real rules (GAM-001, GAM-008): join, get matched, play, see the result, reach the boards.
const problems: string[] = [];
async function person(browser: Browser, name: string, country: string): Promise<Page> {
  const page = await (await browser.newContext({ viewport: { width: 375, height: 812 }, reducedMotion: 'reduce' })).newPage();
  page.on('pageerror', (e) => problems.push(`${name}: ${e.message}`));
  // A refused write means the app asked for something the rules don't allow. The 400 is the test sign-in trying an account that doesn't exist yet.
  page.on('response', (r) => { if (r.status() === 403) problems.push(`${name}: 403 ${r.url().slice(0, 120)}`); });
  page.on('dialog', (d) => d.accept()); // "Born March 1994? You can't change this yourself later."
  await page.addInitScript(() => { try { localStorage.setItem('verse:onboarded', 'true'); } catch { /* a blank frame has no storage */ } });
  await page.goto('/connect/arena');
  await page.waitForFunction(() => '__verseTestSignIn' in window);
  await page.evaluate((e) => (window as unknown as { __verseTestSignIn: (e: string) => Promise<unknown> }).__verseTestSignIn(e), `${name.toLowerCase()}@example.test`);
  await page.getByLabel(/First name/).fill(name); await page.getByLabel('Birth month').selectOption('3'); await page.getByLabel('Birth year').fill('1994');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Playing for').selectOption(country);
  await look(page, `join-${name}`);
  await page.getByRole('button', { name: 'Enter the Arena' }).click();
  return page;
}
async function look(page: Page, name: string) {
  const bad = (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].html.slice(0, 120)}`);
  expect.soft(bad, `${name}: accessibility`).toEqual([]);
  expect.soft(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${name}: sideways scroll`).toBeLessThanOrEqual(1);
  await page.screenshot({ path: `test-results-online/${name}.png`, fullPage: true });
}
const play = async (page: Page, pick: number) => {
  await page.getByRole('button', { name: 'Find an opponent' }).click();
  for (let i = 0; i < 10; i++) { await page.locator('.bq-opt').nth(pick).click(); await page.getByRole('button', { name: /Next question|See how you did/ }).click(); }
};
test('two strangers are matched, both see the result, and the boards add up', async ({ browser }) => {
  const ana = await person(browser, 'Ana', 'ZA'), ken = await person(browser, 'Ken', 'KE');
  await play(ana, 0);
  await expect(ana.getByText('First one here')).toBeVisible();
  await play(ken, 1);
  await expect(ken.locator('.ar-award')).toBeVisible();
  await expect(ana.locator('.ar-award')).toBeVisible(); // without touching anything
  await look(ken, 'result');
  await expect(ana.locator('.ar-versus')).not.toContainText(/🇰🇪|KE/); // a duel never shows a country (DISC-001)
  await ana.getByRole('button', { name: 'Back to the Arena' }).click();
  await expect(ana.locator('.ar-duels .st').first()).toHaveText(/^(Won|Drew|Lost) \d+–\d+ · \+[135]$/);
  await look(ana, 'home');
  await ana.getByRole('tab', { name: 'Players' }).click();
  await expect(ana.locator('.ar-ranks').first()).toContainText('Kenya'); await expect(ana.locator('.ar-ranks').first()).toContainText('You');
  await look(ana, 'players');
  await ana.getByRole('tab', { name: 'Nations' }).click();
  await look(ana, 'nations');
  expect(problems).toEqual([]);
});
