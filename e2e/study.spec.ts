import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// The Study section on a 375px phone: every screen, in the dark and light themes, then the journeys that matter. Bible text needs the network.
test.use({ viewport: { width: 375, height: 812 } });
const clean = async (page: Page) => {
  const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  const bad = axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => `${n.target.join(' ')} ${n.any[0]?.message ?? ''}`).join(' | ')}`);
  expect.soft(bad, 'accessibility').toEqual([]);
  expect.soft(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), 'sideways scroll (px)').toBeLessThanOrEqual(1);
};
const open = async (page: Page, path: string, store: Record<string, unknown> = {}) => {
  await page.addInitScript((s) => { try { if (!sessionStorage.getItem('set')) { sessionStorage.setItem('set', '1'); localStorage.setItem('verse:onboarded', 'true'); for (const [k, v] of Object.entries(s)) localStorage.setItem(`verse:${k}`, JSON.stringify(v)); } } catch { /* not the app frame */ } }, store);
  await page.goto(path);
  await page.waitForLoadState('networkidle');
};

const SCREENS = ['ways', 'gentle', 'gentle?ref=Psalm%2023', 'session?ref=Luke%2019', 'topics', 'topics?theme=forgiveness', 'topics?topic=AARON', 'people', 'people?id=ruth_2450', 'books', 'books?book=Ruth', 'compare', 'cards', 'questions', 'sermon', 'document', 'map', 'journals', 'journals?j=life', 'journals?j=reflection&ref=Psalm%2013', 'journals?j=letter', 'beyond', 'method', 'growth', 'leaders', 'kids', 'plans', 'planner', 'focus'];
// Sepia shares light's layout, so it only needs the screens with the most colour in them.
const SEPIA = ['ways', 'compare', 'journals?j=life', 'beyond', 'growth', 'plans'];
for (const theme of ['dark', 'light', 'sepia']) for (const s of theme === 'sepia' ? SEPIA : SCREENS) test(`/study/${s} is clean in ${theme}`, async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  await open(page, `/study/${s}`, { a11y: { dwell: false, big: false, theme } });
  await expect(page.locator('h1').first()).toBeVisible();
  await clean(page);
  expect(errors).toEqual([]);
});

test('Empathy tells Genesis 27 from every side', async ({ page }) => {
  test.slow();
  await open(page, '/study?ref=Genesis%2027&lens=empathy');
  await expect(page.getByRole('tab', { name: 'EMPATHY' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tab', { name: 'EMPATHY' })).toBeInViewport({ ratio: 1 });
  const pick = page.locator('.ppl-pick button');
  expect(await pick.count()).toBeGreaterThanOrEqual(4);
  for (const who of ['Isaac', 'Rebekah', 'Esau', 'Jacob']) {
    await pick.filter({ hasText: who }).first().click();
    await expect(page.locator('.ppl-name')).toContainText(who);
    await clean(page);
  }
});
test('a guided session keeps its place, takes a question and finishes', async ({ page }) => {
  test.slow(); // walks and checks every step
  await open(page, '/study/session?ref=Luke%2019');
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByText(/step 1 of/)).toBeVisible();
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.locator('.passage')).toContainText('Zacchæus');
  await page.getByLabel('Got a question?').fill('Why did he climb?');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.reload();
  await expect(page.getByText(/step 2 of/)).toBeVisible();
  for (let i = 0; i < 40 && !(await page.getByRole('button', { name: 'Finish' }).isVisible()); i++) { await clean(page); await page.locator('.ses-nav button').last().click(); }
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page).toHaveURL(/\/study\?ref=Luke/);
  await page.goto('/study/questions');
  await expect(page.getByRole('heading', { name: 'Why did he climb?' })).toBeVisible();
});
test('a theme becomes a plan with verse readings', async ({ page }) => {
  await open(page, '/study/topics?theme=forgiveness');
  await page.getByRole('button', { name: '7', exact: true }).click();
  await page.getByRole('button', { name: 'Start this plan' }).click();
  await expect(page).toHaveURL(/plan=/);
  await expect(page.getByText('How this plan was built.')).toBeVisible();
  await clean(page);
  // Starting it a second time opens the same plan with its progress, never a fresh one.
  const id = new URL(page.url()).searchParams.get('plan')!;
  await page.evaluate((k) => { const m = JSON.parse(localStorage.getItem('verse:plan-progress')!); m[k].read = ['Kept 1']; localStorage.setItem('verse:plan-progress', JSON.stringify(m)); }, id);
  await page.goto('/study/topics?theme=forgiveness');
  await page.getByRole('button', { name: '7', exact: true }).click();
  await page.getByRole('button', { name: 'Open this plan' }).click();
  expect(await page.evaluate((k) => JSON.parse(localStorage.getItem('verse:plan-progress')!)[k].read, id)).toEqual(['Kept 1']);
});
test('a map can be made without dragging', async ({ page }) => {
  await open(page, '/study/map?ref=Luke%2019');
  await page.getByRole('button', { name: /New map/ }).click();
  for (const t of ['Zacchaeus', 'Luke 19:10']) { await page.getByLabel('Add to the map').fill(t); await page.getByRole('button', { name: 'Add', exact: true }).click(); }
  await page.locator('.map-node').first().click();
  await page.getByRole('button', { name: 'Move right' }).click();
  await page.getByLabel('Because…').fill('He was the lost one');
  await page.getByRole('button', { name: 'Join them' }).click();
  await clean(page);
  await page.getByRole('tab', { name: 'In words' }).click();
  await expect(page.locator('.outline-words')).toContainText('He was the lost one');
});
test('a memory card is added, shown and marked', async ({ page }) => {
  await open(page, '/study/cards?add=John%203:16');
  await page.getByRole('button', { name: 'Add it' }).click();
  await page.getByRole('button', { name: 'Show me' }).click();
  await expect(page.locator('.mem .passage')).toContainText('God so loved the world');
  await clean(page);
  await page.getByRole('button', { name: 'Got it' }).click();
  await expect(page.getByRole('heading', { name: 'Nothing due today' })).toBeVisible();
});
test('a journal page is kept, and a document gives up its verses', async ({ page }) => {
  await open(page, '/study/journals?j=reflection&ref=Psalm%2013');
  await page.locator('textarea').first().fill('It has been a week.');
  await page.getByRole('button', { name: 'Keep this page' }).click();
  await expect(page.getByRole('heading', { name: 'Your pages' })).toBeVisible();
  await page.goto('/study/document');
  await page.getByLabel('Or paste the words').fill('He read Romans 8:1 and then 1 Cor 13:4-7.');
  await page.getByRole('switch', { name: 'Look for quotes too' }).click();
  await page.getByRole('button', { name: 'Find the verses' }).click();
  await expect(page.getByText('2 written out')).toBeVisible();
  await clean(page);
});
test('Just 2 minutes is big enough to tap', async ({ page }) => {
  await open(page, '/study/focus');
  expect((await page.getByRole('button', { name: 'Just 2 minutes' }).boundingBox())!.height).toBeGreaterThanOrEqual(44);
});
test('a finished focus round is announced once, and a stopped one is not', async ({ page }) => {
  const round = { phase: 'focus', round: 1, rounds: 1, endsAt: 0, focusMin: 25 };
  await open(page, '/study/focus', { 'focus-run': round, 'focus-waiting': true });
  await page.evaluate(() => { const w = window as unknown as { told: number[] }; w.told = []; window.addEventListener('verse-study-done', (e) => w.told.push((e as CustomEvent<{ minutes: number }>).detail.minutes)); });
  const told = () => page.evaluate(() => (window as unknown as { told: number[] }).told);
  await page.getByRole('button', { name: 'Finish' }).click();
  expect(await told()).toEqual([25]);
  await page.getByRole('button', { name: /^Start/ }).click();
  await page.getByRole('button', { name: 'Stop' }).click();
  expect(await told()).toEqual([25]);
});
