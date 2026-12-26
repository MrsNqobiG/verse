import { readFileSync } from 'node:fs';
import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// Make a Quiz (GAM-113) on the narrowest common phone. The Bible text is answered from the test chapters, never the network.
test.use({ viewport: { width: 375, height: 812 } });
const KJV = JSON.parse(readFileSync('src/lib/games/trivia-kjv.fixture.json', 'utf8')) as Record<string, string[]>;
const chapter = (n: number) => ({ chapter: { number: n, content: KJV[`Ruth ${n}`].map((text, i) => ({ type: 'verse', number: i + 1, content: [text] })), footnotes: [] } });
const open = async (page: Page, { signal = true, t = '' } = {}) => {
  const state = { signal };
  await page.route(/bible\.helloao\.org|bible-api\.com/, (r) => { const m = /eng_kjv\/RUT\/(\d)\.json/.exec(r.request().url()); return state.signal && m ? r.fulfill({ json: chapter(+m[1]) }) : r.abort(); });
  await page.addInitScript(() => localStorage.setItem('verse:onboarded', 'true'));
  await page.goto(`/connect/play?game=trivia${t && `&t=${encodeURIComponent(t)}`}`);
  await expect(page.getByRole('heading', { name: 'Make a Quiz' })).toBeVisible();
  return state;
};
const clean = async (page: Page, where: string) => {
  const bad = (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(', ')}`);
  expect(bad, `accessibility, ${where}`).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `sideways scroll, ${where}`).toBeLessThanOrEqual(1);
};

test('make a quiz on Ruth with a question of your own, keep it, and play it to the end', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  await open(page);
  await expect(page.getByLabel('Which book?')).toHaveValue('b:Ruth');
  await page.getByRole('radio', { name: '5', exact: true }).click();
  await page.getByText('Add your own questions').click();
  await page.getByRole('button', { name: 'Add this question' }).click();
  await expect(page.getByRole('alert')).toContainText('Write the question first.');
  await page.getByRole('textbox', { name: 'Question' }).fill('Who always burns the rice?');
  await page.getByLabel('Right answer').fill('Uncle Ben');
  await page.getByLabel('Wrong answer', { exact: true }).fill('Aunty Grace');
  await page.getByRole('button', { name: 'Add this question' }).click();
  await clean(page, 'making');
  await page.getByRole('button', { name: 'Make my quiz' }).click();
  await expect(page.getByText(/^6 questions, /)).toBeVisible();
  await expect(page.getByText("1 of them is yours. We haven't checked it.")).toBeVisible();
  await page.getByLabel('Keep it for later').fill('Harvest night');
  await page.getByRole('button', { name: 'Keep this quiz' }).click();
  await clean(page, 'ready');
  await page.getByRole('button', { name: 'Play on my own' }).click();
  for (let i = 1; i <= 6; i++) {
    await expect(page.getByText(`Question ${i} of 6`)).toBeVisible();
    const own = await page.getByText('one of yours, not checked by us').isVisible();
    await page.locator('.bq-opt').first().click();
    await expect(page.locator('.verse-reveal')).toHaveCount(own ? 0 : 1);
    if (i === 1) await clean(page, 'playing');
    await page.getByRole('button', { name: i < 6 ? 'Next' : 'See my score', exact: true }).click();
  }
  await expect(page.locator('.score-list')).toBeVisible();
  await page.goto('/connect/play?game=trivia');
  await page.getByRole('button', { name: /^Harvest night/ }).click();
  await expect(page.getByText(/^6 questions, /)).toBeVisible();
  expect(errors).toEqual([]);
});

test('a quiz someone sends you opens ready to play, together too', async ({ page }) => {
  await open(page, { t: 'b:Ruth~2~5~gn~k3' });
  await expect(page.getByText('Someone made you a quiz')).toBeVisible();
  await page.getByRole('button', { name: 'Play together' }).click();
  for (const n of ['Ana', 'Ben']) { await page.getByLabel('Player name').fill(n); await page.getByRole('button', { name: 'Add player' }).click(); }
  await page.getByRole('button', { name: 'Start with 2' }).click();
  for (let i = 1; i <= 5; i++) {
    await page.getByRole('button', { name: 'Reveal the answer' }).click();
    await page.getByRole('group', { name: 'Who got it?' }).getByRole('button', { name: 'Ana' }).click();
    if (i === 1) await clean(page, 'who got it');
    await page.getByRole('button', { name: i < 5 ? 'Next' : 'Final scores', exact: true }).click();
  }
  await expect(page.getByRole('heading', { name: 'Ana wins' })).toBeVisible();
  await expect(page.locator('.score-list')).toContainText('5 pts');
});

test('a broken link, and no signal, both say so and offer a way on', async ({ page }) => {
  const net = await open(page, { signal: false, t: 'b:Hezekiah~2~5~gn~k3' });
  await expect(page.getByRole('alert').first()).toContainText('That quiz link is broken');
  await page.getByRole('button', { name: 'What comes next' }).click();
  await page.getByRole('button', { name: 'Who said it' }).click();
  await page.getByRole('button', { name: 'Make my quiz' }).click();
  await expect(page.getByRole('heading', { name: "Couldn't fetch the text" })).toBeVisible();
  await clean(page, 'no signal');
  net.signal = true;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('button', { name: 'Play on my own' })).toBeVisible();
});
