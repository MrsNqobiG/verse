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

// Vibe Check together (GAM-102 to GAM-107).
const vibe = async (page: Page, id: string) => { await page.addInitScript(() => localStorage.setItem('verse:onboarded', 'true')); await page.goto(`/connect/play?quiz=${id}`); };
const clean = async (page: Page) => { expect(await serious(page), 'accessibility').toEqual([]); expect(await sideways(page), 'sideways scroll (px)').toBeLessThanOrEqual(1); };
test('a group guesses, finds out who said what, and hears what it adds up to', async ({ page }) => {
  test.setTimeout(90_000); // three players, six questions, and every hand-over between them
  const errors = watch(page);
  await vibe(page, 'snack');
  for (const n of ['Ana', 'Ben', 'Cat']) { await page.getByLabel('Player name').fill(n); await page.getByRole('button', { name: 'Add player' }).click(); }
  await page.getByRole('switch', { name: "Guess each other's results" }).click();
  await page.getByRole('switch', { name: 'Who said that?' }).click();
  await expect(page.getByText(/reads a few answers out loud/)).toBeVisible();
  const edge = async (l: Locator) => { const b = (await l.boundingBox())!; return b.x + b.width; };
  expect(await edge(page.getByRole('button', { name: 'Add player' })), 'the add button stays inside its card').toBeLessThanOrEqual(await edge(page.locator('.lobby-add')) + 1);
  await page.getByRole('button', { name: 'Start with 3 players' }).click();
  // Ana and Ben always tap the second answer (Loaves and fishes), Cat always the last (Good figs).
  for (let q = 0; q < 6; q++) for (const n of ['Ana', 'Ben', 'Cat']) {
    await page.getByRole('button', { name: `I'm ${n}, show me` }).click();
    await page.locator('.answer').nth(n === 'Cat' ? 4 : 1).click();
  }
  for (const n of ['Ana', 'Ben', 'Cat']) {
    await page.getByRole('button', { name: `I'm ${n}, show me` }).click();
    if (n === 'Ana') { await page.getByLabel('Ben').selectOption({ label: 'Loaves and fishes' }); await page.getByLabel('Cat').selectOption({ label: 'Good figs' }); await clean(page); }
    await page.getByRole('button', { name: 'Lock it in' }).click();
  }
  for (let i = 0; i < 4; i++) {
    await page.getByRole('button', { name: 'Cat', exact: true }).click();
    await expect(page.getByText(/You know your people. It was Cat\./)).toBeVisible();
    if (i === 0) await clean(page);
    await page.getByRole('button', { name: i < 3 ? 'Next one' : 'To the results' }).click();
  }
  await page.getByRole('button', { name: 'Reveal Ana' }).click();
  await page.getByRole('button', { name: 'Next: Ben' }).click();
  await expect(page.getByText('Ana called it.')).toBeVisible();
  await page.getByRole('button', { name: 'Next: Cat' }).click();
  await expect(page.getByRole('heading', { name: 'The Acts 2 church' })).toBeVisible();
  await expect(page.locator('.score-list li').first()).toHaveText(/Ana\s*2 right/);
  await clean(page);
  expect(await page.evaluate(() => Object.values(localStorage).join().includes('loaves'))).toBe(false);
  await vibe(page, 'snack'); // the next group starts with "Who said that?" off
  for (const n of ['Dee', 'Eli']) { await page.getByLabel('Player name').fill(n); await page.getByRole('button', { name: 'Add player' }).click(); }
  const said = page.getByRole('switch', { name: 'Who said that?' });
  await expect(said).not.toBeChecked();
  await said.click(); await expect(said).toBeChecked();
  await page.getByRole('button', { name: 'Remove Eli' }).click(); // someone else takes the phone, without leaving the quiz
  await page.getByLabel('Player name').fill('Fay'); await page.getByRole('button', { name: 'Add player' }).click();
  await expect(said).not.toBeChecked();
  expect(errors).toEqual([]);
});

test('a duo agrees on one answer, and only a solo result is kept under You', async ({ page }) => {
  const errors = watch(page);
  await vibe(page, 'duo');
  for (const n of ['Ana', 'Ben']) { await page.getByLabel('Player name').fill(n); await page.getByRole('button', { name: 'Add player' }).click(); }
  await expect(page.getByRole('switch', { name: 'Something to talk about' })).toBeVisible();
  await page.getByRole('switch', { name: 'Something to talk about' }).click();
  await page.getByRole('button', { name: 'Start, Ana and Ben' }).click();
  for (let q = 1; q <= 9; q++) { await expect(page.getByText(`Question ${q} of 9`)).toBeVisible(); await page.locator('.answer').first().click(); }
  await expect(page.getByText('Ana and Ben, you are')).toBeVisible();
  await expect(page.locator('.vibe-talk')).toHaveCount(0);
  await clean(page);
  await page.goto('/you'); // looking at the empty shelf stores nothing
  await expect(page.getByText('Nothing here yet. Two minutes')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('verse:vibe-results'))).toBeNull();
  await page.goto('/connect/play?quiz=snack');
  await page.getByRole('button', { name: 'Just me' }).click();
  for (let q = 1; q <= 6; q++) { await expect(page.getByText(`Question ${q} of 6`)).toBeVisible(); await page.locator('.answer').first().click(); }
  await expect(page.getByRole('heading', { name: 'Manna' })).toBeVisible();
  await page.goto('/you');
  const shelf = page.getByRole('region', { name: 'Your vibe checks' });
  await expect(shelf.getByRole('listitem')).toHaveCount(1);
  await expect(shelf.getByText('Manna')).toBeVisible();
  await shelf.getByRole('button', { name: /Bible snack/i }).click(); // the result itself, not the quiz again
  await expect(shelf.getByRole('button', { name: /^Read / })).toBeVisible();
  await clean(page);
  await shelf.getByRole('button', { name: 'Forget Manna' }).click();
  await expect(shelf.getByText('Nothing here yet.')).toBeVisible();
  expect(errors).toEqual([]);
  expect(errors).toEqual([]);
});

// Game Night (GAM-004): the same people, a few games, one set of scores.
const playLamps = async (page: Page, anonymous: boolean) => {
  await page.getByRole('button', { name: 'Play Never Have I Ever' }).click();
  await page.getByRole('button', { name: 'Start with 2' }).click(); // the night already knows who's here
  if (anonymous) await page.getByRole('checkbox', { name: /Anonymous reveal/ }).check();
  await page.locator('.answer').first().click();
  await page.getByRole('button', { name: 'Everyone answer in secret' }).click();
  await page.getByRole('button', { name: /^I'm Ana/ }).click(); await page.getByRole('button', { name: 'I have', exact: true }).click();
  await page.getByRole('button', { name: /^I'm Ben/ }).click(); await page.getByRole('button', { name: 'Never', exact: true }).click();
  await page.getByRole('button', { name: 'End game' }).click();
};
const startNight = async (page: Page) => {
  await page.addInitScript(() => localStorage.setItem('verse:onboarded', 'true'));
  await page.goto('/connect/play');
  await page.getByRole('button', { name: 'Start game night' }).click();
  await names(page, ['Ana', 'Ben']);
  await expect(page.getByRole('heading', { name: "Tonight's lineup" })).toBeFocused();
};
test('a game night carries scores, survives a refresh, and ends with an award each', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watch(page);
  await startNight(page);
  const lineup = page.locator('.night-list li');
  await expect(lineup).toHaveCount(3);
  const chaos = await lineup.nth(1).locator('b').innerText();
  await page.getByRole('button', { name: `Swap ${chaos}` }).click();
  await expect(lineup.nth(1).locator('b')).not.toHaveText(chaos);
  expect(await serious(page), 'accessibility').toEqual([]); expect(await sideways(page), 'sideways scroll (px)').toBeLessThanOrEqual(1);
  await page.getByRole('button', { name: "Let's go" }).click();
  await playLamps(page, false);
  await expect(page.getByRole('button', { name: 'Rematch' })).toHaveCount(0);
  await page.getByRole('button', { name: 'On with the night' }).click();
  await expect(page.getByText('Ben won')).toBeVisible();
  await page.goto('/connect/play'); // the evening is still there
  await page.getByRole('button', { name: 'Carry on with game night' }).click();
  await expect(page.locator('.score-list li').first()).toHaveText(/Ben\s*5 pts/);
  expect(await serious(page), 'accessibility').toEqual([]); expect(await sideways(page), 'sideways scroll (px)').toBeLessThanOrEqual(1);
  await page.getByRole('button', { name: /^Play / }).click();
  await page.getByRole('button', { name: /^Leave / }).click(); // left early: nothing scored
  await expect(page.getByText(/nobody's points moved/)).toBeVisible();
  await expect(page.locator('.score-list li')).toHaveText([/Ben\s*5 pts/, /Ana\s*3 pts/]);
  await page.getByRole('button', { name: 'Skip it' }).click();
  await page.getByRole('button', { name: 'Skip it' }).click();
  await expect(page.getByRole('heading', { name: 'Ben takes MVP' })).toBeFocused();
  await expect(page.getByRole('list', { name: 'Awards' }).getByRole('listitem')).toHaveCount(2);
  expect(await serious(page), 'accessibility').toEqual([]); expect(await sideways(page), 'sideways scroll (px)').toBeLessThanOrEqual(1);
  await page.getByRole('button', { name: 'Say goodnight' }).click();
  await expect(page.getByRole('button', { name: 'Start game night' })).toBeVisible();
  expect(await page.evaluate(() => Object.values(localStorage).join().includes('Ana')), 'a name from the night is still stored').toBe(false);
  expect(errors, 'page errors').toEqual([]);
});
test('an anonymous game stays anonymous in a game night, and the night goes on', async ({ page }) => {
  await startNight(page);
  await page.getByRole('button', { name: "Let's go" }).click();
  await playLamps(page, true);
  await clean(page);
  await page.getByRole('button', { name: 'On with the night' }).click();
  await expect(page.locator('.night-line li').first()).toHaveText(/Done/);
  await expect(page.locator('.score-list')).toHaveCount(0);
});
