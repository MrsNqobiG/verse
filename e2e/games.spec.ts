import { test, expect, type Locator, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// Each new game, played into a real in-play state (not just its lobby): no page errors, no serious accessibility
// problems, no sideways scroll on a phone. Every entry returns something only the game itself shows, and the test waits
// for it, so a start button that does nothing fails here.
// docs/MASTERY.md: phone work is checked at 375px, the narrowest common phone.
test.use({ viewport: { width: 375, height: 812 } });

const solo = async (p: Page) => { await p.getByRole('button', { name: /^(Play the computer|Play on my own|Drill on my own)$/ }).first().click(); };
const names = async (p: Page, list: string[]) => {
  for (const n of list) { await p.getByLabel('Player name').fill(n); await p.getByRole('button', { name: 'Add player' }).click(); }
  await p.getByRole('button', { name: `Start with ${list.length}` }).click();
};
const answer = async (p: Page) => { await p.locator('.bq-opt').first().click(); };
const soloThen = (inPlay: string) => async (p: Page) => { await solo(p); return p.locator(inPlay).first(); };

const GAMES: Record<string, (p: Page) => Promise<Locator>> = {
  patience: async (p) => p.locator('.pt-tab'),
  snap: soloThen('.snap-pile'),
  pairs: soloThen('.pairs-grid'),
  fishers: soloThen('.hand-sets'),
  families: soloThen('.hand-sets'),
  amen: soloThen('.amen-hand'),
  serpents: soloThen('.snl'),
  refuge: soloThen('svg.refuge'),
  manna: async (p) => { await solo(p); return p.getByRole('button', { name: /draw 6 lots/ }); },
  frogs: soloThen('.frog-pile'),
  pilgrim: async (p) => { await solo(p); await p.getByRole('button', { name: 'Set out' }).click(); await p.getByRole('button', { name: 'Draw two lots' }).click(); return p.locator('.pr-walk').first(); },
  'connect-verses': async (p) => { for (const o of (await p.locator('.cv-opt').all()).slice(0, 3)) await o.click(); await p.getByRole('button', { name: 'Check my links' }).click(); return p.getByRole('button', { name: 'Next verse' }); },
  where: async (p) => { await p.locator('.bmap').focus(); await p.keyboard.press('ArrowLeft'); await p.keyboard.press('Enter'); return p.getByRole('button', { name: 'Next place' }); },
  'word-detective': async (p) => { await p.locator('.wd-w').first().click(); return p.locator('.wd-w.hit, .wd-w.miss').first(); },
  sword: async (p) => { await solo(p); await p.getByRole('button', { name: 'Draw your sword' }).click(); return p.locator('.sd-grid'); },
  'quiz-night': async (p) => { await solo(p); await p.getByRole('button', { name: 'Start the round' }).click(); await answer(p); return p.locator('.verse-reveal').first(); },
  bingo: async (p) => { await p.getByRole('button', { name: 'Play on my own' }).click(); await p.locator('.bingo-sq').first().click(); return p.locator('.bingo'); },
  armour: async (p) => { await solo(p); await p.getByRole('button', { name: /draw a lot/i }).click(); await answer(p); return p.locator('.verse-reveal').first(); },
  wolves: async (p) => { await names(p, ['Ana', 'Ben', 'Cat', 'Dan', 'Eve']); await p.getByRole('button', { name: /^I'm Ana/ }).click(); return p.getByText('Ana, you are'); },
  'holy-moly': async (p) => { await names(p, ['Ana', 'Ben', 'Cat']); await p.getByRole('button', { name: /^I'm Ben/ }).click(); return p.locator('.hm-card').first(); },
};

const watch = (page: Page) => { const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message)); return errors; };
const open = async (page: Page, id: string, extra: Record<string, string> = {}) => {
  await page.addInitScript((kv) => { localStorage.setItem('verse:onboarded', 'true'); localStorage.removeItem('verse:games:names'); for (const [k, v] of Object.entries(kv)) localStorage.setItem(k, v); }, extra);
  await page.goto(`/connect/play?game=${id}`);
};
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()).violations
  .filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(', ')}`);
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

for (const [id, play] of Object.entries(GAMES)) {
  test(`${id} plays cleanly on a phone`, async ({ page }) => {
    const errors = watch(page);
    await open(page, id);
    await expect(page.locator('.game-name')).toBeVisible();
    await expect(await play(page), 'the game is in play').toBeVisible();
    expect(await serious(page), 'accessibility').toEqual([]);
    expect(await sideways(page), 'sideways scroll (px)').toBeLessThanOrEqual(1);
    expect(errors, 'page errors').toEqual([]);
  });
}

test('Spell or Sink reaches its final scores', async ({ page }) => {
  const errors = watch(page);
  await open(page, 'spell');
  await solo(page);
  for (let word = 0; word < 5; word++) {
    const next = page.getByRole('button', { name: word < 4 ? /^Next/ : 'See the scores' });
    for (const c of 'EATOINSRHLDUMYCGPBFWKVJXQZ') { if (await next.isVisible()) break; await page.locator('.vkey').filter({ hasText: new RegExp(`^${c}$`) }).click(); }
    await next.click();
  }
  await expect(page.locator('.score-list')).toBeVisible();
  expect(errors, 'page errors').toEqual([]);
});

test('a game that cannot load says so, and loads on a second try', async ({ page }) => {
  let block = true;
  await page.route(/\/screens\/games\/boards\.tsx|\/assets\/boards-/, (r) => (block ? r.abort() : r.continue()));
  await open(page, 'serpents');
  await expect(page.getByRole('alert')).toContainText("Serpents & Ladders didn't load");
  expect(await serious(page), 'accessibility').toEqual([]);
  block = false;
  // Some browsers remember the failed file, so the second try may be the one that reloads the page.
  await expect(async () => {
    const again = page.getByRole('button', { name: 'Try again' });
    if (await again.isVisible()) await again.click();
    await expect(page.getByRole('button', { name: 'Play the computer' })).toBeVisible({ timeout: 3000 });
  }).toPass({ timeout: 20_000 });
});

test('Never Have I Ever: the deep deck asks every group, and anonymous mode names nobody', async ({ page }) => {
  page.on('dialog', (d) => d.accept());
  await open(page, 'nhie');
  await names(page, ['Ana', 'Ben']);
  const adults = async (on: boolean) => { await page.getByRole('button', { name: 'Game settings' }).click(); await page.getByLabel(/Everyone here is 18\+/).setChecked(on); await page.keyboard.press('Escape'); };
  await expect(page.getByRole('button', { name: /Faith Journey/ })).toHaveCount(0);
  await adults(true);
  await page.getByRole('button', { name: /Faith Journey/ }).click();
  await page.getByRole('button', { name: 'Everyone answer in secret' }).click();
  await page.getByRole('button', { name: /^I'm Ana/ }).click(); await page.getByRole('button', { name: 'I have', exact: true }).click();
  await page.getByRole('button', { name: /^I'm Ben/ }).click(); await page.getByRole('button', { name: 'Never', exact: true }).click();
  await expect(page.getByText('1 of 2 have.')).toBeVisible();
  await expect(page.locator('.score-strip')).toHaveCount(0);
  await expect(page.locator('.game-body')).not.toContainText(/Ana|Ben/);
  await adults(false);
  await expect(page.getByRole('heading', { name: 'Pick a deck' })).toBeVisible(); // taken back: the deep deck closes at once
  await adults(true);
  await page.getByRole('button', { name: 'Leave Never Have I Ever' }).click();
  await page.getByRole('button', { name: /^Never Have I Ever/ }).click();
  await page.getByRole('button', { name: 'Start with 2' }).click();
  await expect(page.getByRole('button', { name: /Faith Journey/ })).toHaveCount(0); // the next group is asked again
});

test('Versle: Enter on a button presses that button, and keys are finger-sized', async ({ page }) => {
  await open(page, 'versle');
  await expect(page.locator('.vkeys')).toBeVisible();
  for (const b of await page.locator('.vkey').all()) { const r = (await b.boundingBox())!; expect(Math.min(r.width, r.height)).toBeGreaterThanOrEqual(43.9); }
  await page.keyboard.type('GRACE');
  await page.getByRole('button', { name: 'Delete letter' }).focus(); await page.keyboard.press('Enter');
  await expect(page.locator('.vrow').first()).toHaveText('GRAC');
  expect(await sideways(page), 'sideways scroll (px)').toBeLessThanOrEqual(1);
});

// The contrast check cannot see through the sky's gradient, so measure the ink itself: how bright is the text?
const ink = (l: Locator) => l.evaluate((el) => { const [r, g, b] = getComputedStyle(el).color.match(/[\d.]+/g)!.map(Number); return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; });
for (const theme of ['light', 'sepia']) {
  test(`games stay readable on the night sky in the ${theme} theme, with big text`, async ({ page }) => {
    await open(page, 'where', { 'verse:a11y': JSON.stringify({ dwell: false, big: true, theme }) });
    await page.getByRole('button', { name: 'Choose from a list instead' }).click();
    await expect(page.locator('.moves .chip')).toHaveCount(4);
    for (const l of [page.locator('.game-name'), page.locator('.moves .chip').first(), page.locator('blockquote, .quiz-title').first()]) expect(await ink(l)).toBeGreaterThan(0.6);
    expect(await serious(page), 'accessibility').toEqual([]);
    expect(await sideways(page), 'sideways scroll with big text (px)').toBeLessThanOrEqual(1);
  });
  test(`outline buttons and chips are dark ink on paper in the ${theme} theme`, async ({ page }) => {
    await page.addInitScript((t) => { localStorage.setItem('verse:onboarded', 'true'); localStorage.setItem('verse:a11y', JSON.stringify({ dwell: false, big: false, theme: t })); }, theme);
    await page.goto('/study/focus');
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await page.locator('.scr-in').evaluate((el) => el.insertAdjacentHTML('beforeend', '<button class="btn-ghost" id="t-ghost">Ghost</button><button class="chip" id="t-chip">Chip</button>'));
    for (const id of ['#t-ghost', '#t-chip']) expect(await ink(page.locator(id)), id).toBeLessThan(0.2);
  });
}

test('a setting still applies across the app when the phone cannot store it', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('verse:onboarded', 'true');
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k: string, v: string) { if (k === 'verse:a11y') throw new DOMException('full', 'QuotaExceededError'); set.call(this, k, v); };
  });
  await page.goto('/you');
  await page.getByRole('radiogroup', { name: 'Theme' }).getByRole('radio', { name: 'Parchment' }).click();
  await page.getByRole('link', { name: 'Bible', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'sepia'); // set by the shell, not by the screen that changed it
});

test("Pilgrim's Road: a group walks from Setting Out to Home, says no once, and reads its life stories", async ({ page }) => {
  test.setTimeout(150_000);
  const errors = watch(page), btn = (name: string | RegExp) => page.getByRole('button', { name });
  await open(page, 'pilgrim');
  await page.getByLabel(/Pilgrim mode/).check(); await page.getByLabel(/Group decides/).check();
  await names(page, ['Ana', 'Ben']);
  await page.getByLabel('Wearing').first().selectOption('wellies'); await btn('Set out').click();
  let forks = 0, checked = 0;
  for (let turn = 0; turn < 16; turn++) {
    const me = turn % 2 ? 'Ben' : 'Ana';
    if (await btn(`${me} is Home. Cheer someone on`).isVisible()) await btn(`${me} is Home. Cheer someone on`).click();
    else { await btn(`${me}: draw two lots`).click(); await expect(page.locator('.pr-walk')).toHaveCount(2); await page.locator('.pr-walk').last().click(); }
    const event = page.locator('.pr-event'); await expect(event.locator('h2')).toBeFocused();
    const on = event.getByRole('button', { name: /^Pass to|^The sun sets/ });
    if (await event.locator('.pr-way').count()) {
      await event.locator('.pr-way').first().click();
      if (await btn('No (once a game)').count()) { expect(await serious(page), 'the group fork').toEqual([]); await btn('No (once a game)').click(); await expect(event.locator('h2')).toBeFocused(); await event.locator('.pr-way').nth(1).click(); }
      forks++;
    } else if (await event.locator('.pr-who').count()) await event.locator('.pr-who').first().click();
    else if (await event.getByRole('button', { name: 'Pass', exact: true }).count()) await event.getByRole('button', { name: 'Pass', exact: true }).click();
    if (checked++ < 3) { expect(await serious(page), 'accessibility').toEqual([]); expect(await sideways(page)).toBeLessThanOrEqual(1); }
    await on.click();
  }
  expect(forks).toBeGreaterThanOrEqual(2);
  await expect(page.getByText('Everyone got Home')).toBeVisible();
  await expect(page.locator('.pr-life')).toHaveCount(2); await expect(page.locator('.pr-life').first()).toContainText('Ana set out in wellies');
  expect(await serious(page), 'the ending').toEqual([]); expect(await sideways(page)).toBeLessThanOrEqual(1); expect(errors, 'page errors').toEqual([]);
});
