import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// Study together on a 375px phone (STU-018, STU-032, STU-102 to STU-104, STU-107), with an account and a Circle but no
// server: the dev server's cloud modules are swapped for the small stand-ins below, in the browser only. What the server
// really allows, and the app's own cloud code against it, is tested in rules-tests/together.rules.test.ts.
test.use({ viewport: { width: 375, height: 812 }, serviceWorkers: 'block' });
const G = { id: 'g1', kind: 'circle', name: 'Tuesday Table', church: '', owner: 'me', memberIds: ['me', 'ben', 'cal'], names: { me: 'Thandi', ben: 'Ben', cal: 'Cal' } };
const FAKES: Record<string, string> = {
  'src/lib/cloud.ts': `export const cloudConfigured = () => true; export const looksLikeEmailLink = () => false;
    export const watchUser = async (cb) => { cb({ uid: 'me', email: null }); return () => {}; }; export const pullBackup = async () => null; export const pushBackup = async () => {};`,
  'src/lib/chat.ts': `const G = ${JSON.stringify(G)}; export const getProfile = async () => { if (window.__cut) throw new Error('offline'); return { name: 'Thandi', by: 1990, bm: 1 }; }; export const watchGroups = async (u, cb) => { cb([G]); return () => {}; };
    export const getGroup = async (id) => id === 'g2' ? { ...G, id, name: 'Other Table' } : G; export const watchGroup = async (g, cb) => { cb(G); window.__join = () => cb({ ...G, memberIds: [...G.memberIds, 'dee'], names: { ...G.names, dee: 'Dee' } }); return () => {}; };
    export const watchSanction = async (u, cb, no) => { const f = () => window.__noanswer ? no() : cb(window.__warned ? { kind: 'warn', reason: 'Hate speech' } : window.__paused ? { kind: 'suspend', until: Date.now() + (window.__paused === true ? 9e7 : window.__paused), reason: 'Hate speech' } : null); window.__standing = f; if (!window.__slow) f(); return () => {}; }; export const watchMessages = async (g, cb) => { cb([]); return () => {}; };
    export const freshGroup = async () => { const alone = window.__alone, cut = window.__cutfresh; await window.__hold; if (cut) throw new Error('offline'); return alone ? { ...G, memberIds: ['me'], names: { me: 'Thandi' } } : G; }; export const leaveGroup = async (g, u, agreed) => { if (window.__refuse) throw Object.assign(new Error('no'), { code: 'permission-denied' }); if (window.__alone && agreed !== 'close') return 'changed'; window.__sent.push(['leave']); }; export const report = async (...a) => { window.__sent.push(['report', ...a]); };`,
  'src/lib/connect/member.ts': `export const getMember = async () => ({ name: 'Thandi', by: 1990, bm: 1, adult: true });`,
  'src/lib/connect/cloud.ts': `export const postPrayer = async (uid, p) => { window.__sent.push(['wall', p]); };`,
  'src/lib/study/togetherCloud.ts': `
    const now = Date.now(), ls = new Set(); window.__sent ??= [];
    const db = window.__db ??= { shared: [
        { id: 's1', kind: 'share', what: 'study', ref: 'Romans 8', from: 'ben', at: now - 7e6, text: 'Studied Romans 8 · 25 min · mapped 12 connections · 3 questions · 5 cards', amens: ['cal'], prayed: [] },
        { id: 's2', kind: 'share', what: 'map', ref: 'Luke 19', from: 'me', at: now - 9e6, text: 'Zacchaeus.\\nThe crowd, in his way.', amens: [], prayed: ['ben'] },
        { id: 's3', kind: 'share', what: 'journal', from: 'cal', at: now - 9.9e6, text: '', hidden: true, amens: [], prayed: [] },
        { id: 'c1', kind: 'comment', on: 's1', from: 'cal', at: now - 6e6, text: 'Verse 26 kept me up.' },
        { id: 'q1', kind: 'question', on: 't1', from: 'ben', at: now - 5e6, text: 'Why a tree?' },
        { id: 'n1', kind: 'note', icon: 'person', on: 't1', from: 'ben', at: now - 5e6, text: 'Zacchaeus' }, { id: 'n2', kind: 'note', icon: 'person', on: 't1', from: 'cal', at: now - 4e6, text: 'The crowd' },
        { id: 'l1', kind: 'link', on: 't1', a: 'n1', b: 'n2', from: 'cal', at: now - 3e6, text: 'they were in his way' }],
      studies: [{ id: 't1', leader: 'ben', ref: 'Luke 19', length: '15', level: 2, step: 1, key: 'n1', at: now }, { id: 't0', leader: '', ref: 'Ruth 1', length: '5', level: 1, step: 3, at: now - 9e7 }],
      goals: [{ book: 'Mark', total: 16, read: [1, 2, 5], at: now }], quiet: [{ uid: 'ben', until: now + 14e5 }] };
    const live = (pick) => async (cb) => { const f = () => cb(structuredClone(pick())); ls.add(f); f(); return () => ls.delete(f); };
    const did = (...a) => { window.__sent.push(a); ls.forEach((f) => f()); };
    window.__turn = (n) => { db.studies[0].step = n; ls.forEach((f) => f()); }; window.__lead = (who) => { db.studies[0].leader = who; ls.forEach((f) => f()); };
    export const takeAllBack = async () => { window.__sent.push(['takeAllBack']); await window.__holdtake; if (window.__cuttake) throw new Error('offline'); if (window.__goesnow) window.__alone = true; }; export const finishLeaving = async (g, u, until) => { if (window.__cutafter) throw new Error('offline'); if (window.__newer) { if (until < 9e15) return 9e15; window.__sent.push(['finish all', g]); return 'clear'; } window.__sent.push(['finish', g]); return 'clear'; };
    export const watchFeed = (g, cb, no, max = 30) => live(() => db.shared.filter((s) => s.kind === 'share').slice(0, max))(cb); export const watchOn = (g, on, cb) => live(() => db.shared.filter((s) => s.on === on))(cb);
    export const watchStudies = (g, cb, no, max = 12) => live(() => db.studies.slice(0, max))(cb); export const watchStudy = (g, id, cb) => live(() => db.studies.find((s) => s.id === id) ?? null)(cb);
    export const watchGoals = (g, cb) => live(() => db.goals)(cb); export const watchQuiet = (g, cb) => live(() => db.quiet)(cb);
    export const put = async (g, uid, x) => { const id = 'x' + db.shared.length; db.shared.unshift({ ...x, id, from: uid, at: Date.now(), ...(x.kind === 'share' ? { amens: [], prayed: [] } : {}) }); did('put', x); return id; };
    export const mark = async (g, id, uid, k, on) => { const s = db.shared.find((x) => x.id === id); s[k] = on ? [...s[k], uid] : s[k].filter((u) => u !== uid); did('mark', id, k, on); };
    export const takeBack = async (g, x) => { db.shared = db.shared.filter((s) => s.id !== x.id && s.on !== x.id); did('takeBack', x.id); };
    export const startStudy = async (g, uid, o) => { db.studies.unshift({ ...o, id: 'new', leader: uid, step: 0, at: Date.now() }); did('start', o); return 'new'; };
    export const lead = async (g, id, c) => { Object.assign(db.studies.find((s) => s.id === id), c); did('lead', c); }; export const endStudy = async (g, id) => { db.studies.find((s) => s.id === id).leader = ''; did('end'); };
    export const takeOver = async (g, id, uid) => { db.studies.find((s) => s.id === id).leader = uid; did('takeOver'); };
    export const startGoal = async (g, book, total) => { db.goals.unshift({ book, total, read: [], at: Date.now() }); did('goal', book, total); }; export const dropGoal = async () => did('drop');
    export const tickGoal = async (g, book, n, on) => { const x = db.goals.find((y) => y.book === book); x.read = on ? [...x.read, n] : x.read.filter((r) => r !== n); did('tick', book, n, on); };
    export const sitDown = async (g, uid, m) => { db.quiet.push({ uid, until: Date.now() + m * 6e4 }); did('sit', m); }; export const getUp = async (g, uid) => { db.quiet = db.quiet.filter((c) => c.uid !== uid); did('up', uid); };`,
};
const clean = async (page: Page) => {
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))));
  const bad = (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => `${n.target.join(' ')} ${n.any[0]?.message ?? ''}`).join(' | ')}`);
  expect.soft(bad, 'accessibility').toEqual([]);
  expect.soft(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), 'sideways scroll (px)').toBeLessThanOrEqual(1);
};
const open = async (page: Page, path: string, store: Record<string, unknown> = {}) => {
  await page.addInitScript((s) => {
    (window as any).__sent = [];
    if (sessionStorage.getItem('set')) return; sessionStorage.setItem('set', '1');
    for (const [k, v] of Object.entries(s)) localStorage.setItem(k.startsWith('leaving-') ? k : `verse:${k}`, JSON.stringify(v));
  }, { onboarded: true, consents: { chat: true, community: true }, 'usage-days': [], ...store });
  for (const [file, js] of Object.entries(FAKES)) await page.route((u) => u.pathname === `/${file}` && !u.searchParams.has('real'), (r) => r.fulfill({ contentType: 'text/javascript', body: `export * from '/${file}?real';\n${js}` }));
  await page.goto(path);
};
const sent = (page: Page) => page.evaluate(() => (window as any).__sent as unknown[][]);

const SCREENS: [string, string][] = [['', 'Tuesday Table'], ['?g=g1', 'Studied Romans 8'], ['?g=g1&t=study', 'Going on now'], ['?g=g1&t=study&s=t1', 'Ben is leading'], ['?g=g1&t=study&s=t0', 'This study has finished'], ['?g=g1&t=goals', '3 of 16 chapters'], ['?g=g1&t=quiet', 'until']];
for (const theme of ['dark', 'light', 'sepia']) for (const [q, says] of SCREENS) test(`/study/together${q} is clean in ${theme}`, async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  await open(page, `/study/together${q}`, { a11y: { dwell: false, big: false, theme } });
  await expect(page.getByText(says).first()).toBeVisible({ timeout: 20_000 });
  await clean(page);
  for (const b of await page.locator('.scr-in button:visible').all()) { const r = await b.boundingBox(); if (r) expect.soft(r.height, await b.innerText()).toBeGreaterThanOrEqual(43.5); }
  expect(errors).toEqual([]);
});

test('the feed: Amen, praying, a comment, and reporting', async ({ page }) => {
  await open(page, '/study/together?g=g1');
  const first = page.getByRole('article', { name: 'Ben, Studied' });
  await first.getByRole('button', { name: 'Amen' }).click();
  await expect(first).toContainText('Amen from You and Cal');
  await first.getByRole('button', { name: 'I prayed' }).click();
  await expect(first).toContainText('Prayed: You');
  await first.getByRole('button', { name: 'Comments' }).click();
  await expect(first).toContainText('Verse 26 kept me up.');
  await first.getByLabel('Add a comment').fill('Ring me on 082 555 1234');
  await expect(first.getByRole('alert')).toBeVisible();
  await expect(first.getByRole('button', { name: 'Send' })).toBeDisabled();
  await first.getByLabel('Add a comment').fill('Same');
  await clean(page);
  await first.getByRole('button', { name: 'Send' }).click();
  await expect(first.locator('.tg-said')).toContainText('You Same');
  await first.getByRole('button', { name: "More about Ben's share" }).click();
  await page.getByRole('button', { name: 'Report this' }).click();
  await clean(page);
  await page.locator('.sheet .row').last().click();
  await expect.poll(async () => (await sent(page)).filter((s) => s[0] === 'report').map((s) => [(s[3] as { id: string }).id, s[5]])).toEqual([['s1', 'shared']]);
  await expect(page.getByText('Removed by a moderator.')).toBeVisible();
});
test('hiding someone hides what they shared', async ({ page }) => {
  await open(page, '/study/together?g=g1');
  await page.getByRole('button', { name: "More about Ben's share" }).click();
  await page.getByRole('button', { name: 'Hide everything from Ben' }).click();
  await expect(page.getByRole('article', { name: 'Ben, Studied' })).toHaveCount(0);
});
test('a group study follows its leader, and only the leader has the pages', async ({ page }) => {
  await open(page, '/study/together?g=g1&t=study&s=t1');
  await expect(page.getByText(/step 2 of/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Next' })).toHaveCount(0);
  await page.evaluate(() => (window as any).__turn(2));
  await expect(page.getByText(/step 3 of/)).toBeVisible();
  await page.getByRole('tab', { name: 'Questions' }).click();
  await page.getByLabel('Ask the group').fill('Who else was up there?');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.locator('.tg-said')).toContainText('Who else was up there?');
  await page.getByRole('tab', { name: 'Map' }).click();
  await page.getByLabel('Add to our map').fill('The tree');
  await page.getByRole('button', { name: 'Place', exact: true }).click();
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.locator('.outline-words')).toContainText('The tree');
  await page.getByLabel('Because…').fill('it held him up');
  await page.getByRole('button', { name: 'Join them' }).click();
  await clean(page);
  expect((await sent(page)).map((s) => (s[1] as { kind: string }).kind)).toEqual(['question', 'note', 'link']);
});
test('the help card stays when the leader turns the page, or the study ends (SUP-009)', async ({ page }) => {
  await open(page, '/study/together?g=g1&t=study&s=t1'); await expect(page.getByText(/step 2 of/)).toBeVisible();
  const box = page.locator('.ses-body textarea'), card = page.getByText('That sounds really heavy.'); let at = 2;
  while (!(await box.count()) && at < 30) { await page.evaluate((n) => (window as any).__turn(n), at); at += 1; await expect(page.getByText(`step ${at} of`)).toBeVisible(); }
  await box.first().fill('I want to die'); await expect(card).toHaveCount(1); await clean(page);
  await page.evaluate((n) => (window as any).__turn(n), at); await expect(page.getByText(`step ${at + 1} of`)).toBeVisible(); await expect(card).toHaveCount(1); await clean(page);
  await page.getByRole('tab', { name: 'Map' }).click(); await expect(card).toHaveCount(1); await clean(page);
  await page.evaluate(() => (window as any).__lead('')); await expect(page.getByText('This study has finished')).toBeVisible(); await expect(card).toHaveCount(1); await clean(page);
  expect((await sent(page)).some((s) => s[0] === 'put')).toBe(false);
});
test('when the leader finishes, everyone lands on the questions', async ({ page }) => {
  await open(page, '/study/together?g=g1&t=study&s=t1');
  await expect(page.getByText(/step 2 of/)).toBeVisible();
  await page.evaluate(() => (window as any).__lead(''));
  await expect(page.getByRole('tab', { name: 'Questions' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByText('Why a tree?')).toBeVisible();
});
test('when the leader leaves the group, someone else can lead', async ({ page }) => {
  await open(page, '/study/together?g=g1&t=study&s=t1');
  await expect(page.getByText(/step 2 of/)).toBeVisible();
  await page.evaluate(() => (window as any).__lead('left'));
  await clean(page);
  await page.getByRole('button', { name: "I'll lead" }).click();
  await expect(page.getByText("You're leading.")).toBeVisible();
});
test('no steps and no page to turn until the headings are here', async ({ page }) => {
  let cut = true;
  await page.route('**/data/study/headings.json', (r) => (cut ? r.abort() : r.continue()));
  await open(page, '/study/together?g=g1&t=study&s=t1');
  await expect(page.getByText(/couldn't fetch the steps/)).toBeVisible();
  await page.evaluate(() => (window as any).__lead('me'));
  await expect(page.getByText("You're leading.")).toBeVisible();
  await expect(page.getByRole('button', { name: 'Next' })).toHaveCount(0);
  await expect(page.getByText(/step \d+ of/)).toHaveCount(0);
  await clean(page);
  cut = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText(/step 2 of/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Next' })).toBeVisible();
});
test('someone who joins while the screen is open is counted at once', async ({ page }) => {
  await open(page, '/study/together?g=g1&t=study&s=t1');
  await expect(page.getByText(/step 2 of/)).toBeVisible();
  await page.evaluate(() => (window as any).__lead('dee'));
  await expect(page.getByText('Nobody is leading right now.')).toBeVisible();
  await page.evaluate(() => (window as any).__join());
  await expect(page.getByText(/Dee is leading/)).toBeVisible();
});
test('older shares stay within reach', async ({ page }) => {
  await open(page, '/study/together?g=g1');
  await expect(page.getByRole('article').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Show older shares' })).toHaveCount(0);
  await page.evaluate(() => { const w = window as any; for (let i = 0; i < 30; i++) w.__db.shared.unshift({ id: `m${i}`, kind: 'share', what: 'insight', from: 'ben', at: Date.now(), text: `More ${i}`, amens: [], prayed: [] }); w.__turn(1); });
  await expect(page.getByText('The crowd, in his way.')).toHaveCount(0);
  await page.getByRole('button', { name: 'Show older shares' }).click();
  await expect(page.getByText('The crowd, in his way.')).toBeVisible();
});
test('someone who is paused is told why, and can still take things back', async ({ page }) => {
  await page.addInitScript(() => { (window as any).__paused = true; });
  await open(page, '/study/together?g=g1');
  await expect(page.getByText(/Your chat is paused until .* Reason: Hate speech/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Share something you noticed' })).toBeDisabled();
  await clean(page);
  const first = page.getByRole('article', { name: 'Ben, Studied' });
  await expect(first.getByRole('button', { name: 'Amen' })).toBeDisabled();
  await first.getByRole('button', { name: 'Comments' }).click();
  await expect(first).toContainText('Verse 26 kept me up.');
  await expect(first.getByLabel('Add a comment')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'More about your share' })).toBeEnabled();
  await page.getByRole('tab', { name: 'Quiet' }).click();
  await expect(page.getByRole('button', { name: '25 minutes' })).toBeDisabled();
});
test('a failed look-up never asks anyone to sign up again', async ({ page }) => {
  await page.addInitScript(() => { (window as any).__cut = true; });
  await open(page, '/study/together?g=g1');
  await expect(page.getByText(/couldn't reach your account/)).toBeVisible();
  await expect(page.getByRole('button', { name: /Set up Partners/ })).toHaveCount(0);
  await clean(page);
  await page.evaluate(() => { (window as any).__cut = false; });
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('heading', { name: 'Tuesday Table' })).toBeVisible();
});
test('leaving offers to take my Study things along', async ({ page }) => {
  await open(page, '/connect/partners?g=g1');
  await page.getByRole('button', { name: 'Leave Tuesday Table' }).click();
  await expect(page.getByText(/So does everything you put in Study together/)).toBeVisible();
  await expect(page.getByText(/other people's comments on your shares go too/)).toBeVisible();
  await clean(page);
  expect(await sent(page)).toEqual([]);
  await page.getByRole('button', { name: 'Delete my Study things, then leave' }).click();
  await expect.poll(() => sent(page)).toEqual([['takeAllBack'], ['leave'], ['finish', 'g1']]);
});
test('with no room to remember it, nobody leaves on a promise', async ({ page }) => {
  await page.addInitScript(() => { const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k.startsWith('leaving-verse:')) throw new Error('full'); set.call(this, k, v); }; });
  await open(page, '/connect/partners?g=g1');
  await page.getByRole('button', { name: 'Leave Tuesday Table' }).click();
  await page.getByRole('button', { name: 'Delete my Study things, then leave' }).click();
  await expect(page.getByText(/Your phone is out of space/)).toBeVisible(); expect(await sent(page)).toEqual([]);
  await expect(page.getByRole('button', { name: 'Leave them here and go' })).toBeEnabled();
});
test('another tab dealing with it takes the question away here', async ({ page, context }) => {
  await page.addInitScript(() => { (window as any).__newer = true; });
  await open(page, '/connect/partners', { ...note, 'leaving-verse:me:g8': { uid: 'me', gid: 'g8', try: 't2', at: Date.now() } });
  await expect(page.getByText(/like you asked/)).toHaveCount(2);
  const tab = await context.newPage(); await tab.goto('/icon.svg'); await tab.evaluate((k) => localStorage.removeItem(k), NOTE);
  await expect(page.getByText(/like you asked/)).toHaveCount(1); expect(await noted(page, 'leaving-verse:me:g8')).toContain('upTo');
});
test('if the last check fails after leaving, it says so and can be tried again', async ({ page }) => {
  await page.addInitScript(() => { (window as any).__cutafter = true; });
  await open(page, '/connect/partners?g=g1');
  await page.getByRole('button', { name: 'Leave Tuesday Table' }).click();
  await page.getByRole('button', { name: 'Delete my Study things, then leave' }).click();
  await expect(page.getByText(/couldn't check that everything of yours is gone/)).toBeVisible();
  await clean(page);
  await page.evaluate(() => { (window as any).__cutafter = false; });
  await page.getByRole('button', { name: 'Check again' }).click();
  await expect.poll(() => sent(page)).toEqual([['takeAllBack'], ['leave'], ['finish', 'g1']]);
  await expect(page).not.toHaveURL(/g=g1/);
});
const NOTE = 'leaving-verse:me:g9', note = { [NOTE]: { uid: 'me', gid: 'g9', try: 't1', at: Date.now() } }, noted = (page: Page, k = NOTE) => page.evaluate((x) => localStorage.getItem(x), k);
test('a last look that was cut off is finished when the app opens again', async ({ page }) => {
  await page.addInitScript(() => { (window as any).__cutafter = true; });
  await open(page, '/connect/partners', note);
  await expect(page.getByText(/couldn't check that everything of yours is gone from Study together in Tuesday Table/)).toBeVisible({ timeout: 20_000 });
  await clean(page);
  expect(await noted(page)).toContain('g9');
  await page.evaluate(() => { (window as any).__cutafter = false; });
  await page.getByRole('button', { name: 'Check again' }).click();
  await expect.poll(() => noted(page)).toBeNull(); // the text goes as soon as it starts looking, the note once it has looked
  await expect(page.getByText(/everything of yours is gone|nothing of yours stayed behind/)).toHaveCount(0);
  expect(await sent(page)).toContainEqual(['finish', 'g9']);
});
test('one that turns up while the screen is open is checked, and can be tried again', async ({ page }) => {
  await page.addInitScript(() => { (window as any).__cutafter = true; });
  await open(page, '/connect/partners');
  await expect(page.getByRole('heading', { name: 'Your groups' })).toBeVisible();
  await page.evaluate(async () => { (await import('/src/lib/study/leavingNotes.ts' as string)).remember('me', 'g9'); });
  await expect(page.getByText(/couldn't check that everything of yours is gone/)).toBeVisible();
  await page.evaluate(() => { (window as any).__cutafter = false; });
  await page.getByRole('button', { name: 'Check again' }).click();
  await expect(page.getByText(/everything of yours is gone/)).toHaveCount(0);
});
for (const [answer, asked] of [['Delete it too', true], ['Leave it there', false]] as const) test(`something newer than the leave is asked about: ${answer}`, async ({ page }) => {
  await page.addInitScript(() => { (window as any).__newer = true; });
  await open(page, '/connect/partners', note);
  await expect(page.getByText(/just before you were out, or later, if you went back/)).toBeVisible();
  await clean(page); expect(await noted(page)).toContain('upTo');
  await page.getByRole('button', { name: answer }).click();
  await expect(page.getByText(/like you asked/)).toHaveCount(0); expect(await noted(page)).toBeNull();
  expect((await sent(page)).filter((x) => x[0] === 'finish all').length > 0).toBe(asked);
});
test('deleting everything warns about Study comments with chat off, and keeps the note another account needs', async ({ page }) => {
  await open(page, '/you', { consents: { sync: false, crashReports: false, reminders: false, personalised: false, chat: false, community: false, usage: false }, 'leaving-verse:dee:g9': { uid: 'dee', gid: 'g9', try: 't1', at: 5 } });
  await page.route((u) => u.pathname === '/src/lib/cloud.ts' && !u.searchParams.has('real'), (r) => r.fulfill({ contentType: 'text/javascript', body: `export * from '/src/lib/cloud.ts?real';\n${FAKES['src/lib/cloud.ts']}\nexport const deleteCloudAccount = async () => { window.__sent.push(['account']); };` }));
  await page.reload();
  await page.getByRole('button', { name: 'Delete everything' }).click();
  await expect(page.getByText(/other people's comments on it/)).toBeVisible(); await expect(page.getByText(/One small note stays on this phone/)).toBeVisible();
  await expect(page.getByText('If something you wrote was reported, our team keeps a copy with the report.')).toBeVisible();
  await clean(page);
  await page.getByRole('button', { name: 'Yes, delete it all' }).click();
  await expect(page).toHaveURL(/welcome/); expect(await sent(page)).toContainEqual(['account']);
  expect(await noted(page, 'leaving-verse:dee:g9')).toContain('g9');
});
test('it is finished from any screen, not only Partners', async ({ page }) => {
  await open(page, '/study/together', note);
  await expect.poll(() => noted(page)).toBeNull();
  expect(await sent(page)).toContainEqual(['finish', 'g9']);
});
test('older studies stay within reach', async ({ page }) => {
  await page.addInitScript(() => { let d: any; Object.defineProperty(window, '__db', { configurable: true, get: () => d, set: (x) => { d = x; if (d.studies.length < 13) for (let i = 0; d.studies.length < 13; i++) d.studies.push({ id: `o${i}`, leader: '', ref: `Psalm ${i + 1}`, length: '5', level: 1, step: 0, at: Date.now() - 1e8 - i }); } }); });
  await open(page, '/study/together?g=g1&t=study');
  await expect(page.getByText('Psalm 10', { exact: false }).first()).toBeVisible(); await expect(page.getByText('Psalm 11')).toHaveCount(0);
  await page.getByRole('button', { name: 'Show older studies' }).click();
  await expect(page.getByText('Psalm 11').first()).toBeVisible();
});
test('nothing can be posted until the account check is in, and a pause set meanwhile shows', async ({ page }) => {
  await page.addInitScript(() => { (window as any).__slow = true; });
  await open(page, '/study/together?g=g1');
  const share = page.getByRole('button', { name: 'Share something you noticed' });
  await expect(share).toBeDisabled(); await expect(page.getByText('Checking your chat account…')).toBeVisible();
  await page.evaluate(() => (window as any).__standing()); await expect(share).toBeEnabled();
  await page.evaluate(() => { (window as any).__paused = true; (window as any).__standing(); });
  await expect(page.getByText(/Your chat is paused until/)).toBeVisible(); await expect(share).toBeDisabled();
});
test('a warning shows in the share sheet and does not stop sharing', async ({ page }) => {
  await page.addInitScript(() => { (window as any).__warned = true; });
  await open(page, '/study/together?g=g1');
  await page.getByRole('button', { name: 'Share something you noticed' }).click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByText(/sent you a warning/)).toBeVisible(); await expect(sheet.getByRole('button', { name: /Share with Tuesday Table/ })).toBeVisible();
});
test('a pause that runs out while the screen is open ends on time', async ({ page }) => {
  await page.addInitScript(() => { (window as any).__paused = 6000; });
  await open(page, '/study/together?g=g1');
  await expect(page.getByRole('button', { name: 'Share something you noticed' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Share something you noticed' })).toBeEnabled({ timeout: 15000 });
  await expect(page.getByText(/Your chat is paused/)).toHaveCount(0);
});
test('a failed account check says so, and can be tried again', async ({ page }) => {
  await page.addInitScript(() => { (window as any).__noanswer = true; });
  await open(page, '/study/together?g=g1');
  await expect(page.getByText(/couldn't check your chat account/)).toBeVisible();
  await clean(page);
  const share = page.getByRole('button', { name: 'Share something you noticed' }), answers = (no: boolean) => page.evaluate((x) => { (window as any).__noanswer = x; }, no);
  await expect(share).toBeDisabled();
  await answers(false); await page.getByRole('button', { name: 'Check again' }).click(); await expect(share).toBeEnabled();
  await answers(true); await share.click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByText(/couldn't check your chat account/)).toBeVisible();
  await answers(false);
  await sheet.getByRole('button', { name: 'Check again' }).click();
  await expect(sheet.getByRole('button', { name: /Share with Tuesday Table/ })).toBeVisible();
});
test('leading one from start to finish', async ({ page }) => {
  test.slow();
  page.on('dialog', (d) => void d.accept());
  await open(page, '/study/together?g=g1&t=study');
  await page.getByLabel('Chapter').fill('Ruth 1');
  await page.getByRole('button', { name: 'Start and lead' }).click();
  await expect(page.getByText("You're leading.")).toBeVisible();
  for (let i = 0; i < 40 && !(await page.getByRole('button', { name: 'Finish' }).isVisible()); i++) { const now = await page.getByText(/step \d+ of/).innerText(); await clean(page); await page.getByRole('button', { name: 'Next' }).click(); await expect(page.getByText(now, { exact: true })).toHaveCount(0); }
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page.getByText('This study has finished.')).toBeVisible();
  // What someone writes under a step never leaves their phone.
  expect((await sent(page)).some((s) => s[0] === 'put')).toBe(false);
});
test('a goal counts chapters, not people', async ({ page }) => {
  await open(page, '/study/together?g=g1&t=goals');
  await page.getByRole('button', { name: 'Chapter 3', exact: true }).click();
  await expect(page.getByText('4 of 16 chapters read between you.')).toBeVisible();
  await expect(page.getByRole('button', { name: "You're already reading Mark" })).toBeDisabled();
  await page.getByLabel('Book').selectOption('Ruth');
  await page.getByRole('button', { name: 'Read it together' }).click();
  await expect(page.getByText('4 chapters to share out.')).toBeVisible();
});
test('the quiet room: sit down, be seen, get up', async ({ page }) => {
  await open(page, '/study/together?g=g1&t=quiet');
  await page.getByRole('button', { name: '25 minutes' }).click();
  await expect(page.locator('.tg-chairs')).toContainText('You until');
  await expect(page.getByText(/About 25 minutes left/)).toBeVisible();
  await clean(page);
  await page.getByRole('button', { name: 'Get up now' }).click();
  await expect(page.locator('.tg-chairs')).not.toContainText('You');
});
test('a journal page goes nowhere until I send it, and then only what I saw goes', async ({ page }) => {
  const entry = { id: 'j1', kind: 'gratitude', ref: 'Psalm 13', at: Date.now(), lines: [{ q: 'A prompt', a: 'Still here.' }, { q: 'Another', a: 'And glad.' }] };
  await open(page, '/study/journals?e=j1', { 'study:journals': [entry, { ...entry, id: 'j2', openOn: '2999-01-01' }] });
  await page.getByRole('button', { name: 'Share this one' }).click();
  const box = page.getByLabel(/This is all that gets sent/);
  await expect(box).toHaveValue('Still here.\n\nAnd glad.');
  await box.fill('Still here.');
  await page.getByRole('button', { name: /Post anonymously/ }).click();
  await clean(page);
  expect(await sent(page)).toEqual([]);
  await page.getByRole('button', { name: /Share with Tuesday Table/ }).click();
  await expect.poll(() => sent(page)).toEqual([['put', { kind: 'share', what: 'journal', ref: 'Psalm 13', text: 'Still here.' }]]);
  await page.getByRole('button', { name: 'Share this one' }).click();
  await page.getByRole('button', { name: /Post anonymously/ }).click();
  await expect(page.getByText(/so Psalm 13 won't go with it/)).toBeVisible();
  await page.getByLabel('Passage (you can leave this out)').fill('Psalm 13:5');
  await expect(page.getByText('Psalm 13:5 goes with it.')).toBeVisible();
  await page.getByRole('button', { name: 'Post without my name' }).click();
  await expect.poll(async () => (await sent(page))[1]).toEqual(['wall', { name: '', tag: 'Faith', body: 'Still here.\n\nAnd glad.', verse: 'Psalm 13:5', cc: '' }]);
  await page.goto('/study/journals?e=j2');
  await expect(page.getByText('No peeking.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Share this one' })).toHaveCount(0);
});
test('one line of the log, and a map in words, can be shared by hand', async ({ page }) => {
  await open(page, '/study/growth', {
    'study:log': [{ day: '2026-12-20', kind: 'session', ref: 'Romans 8', at: Date.now(), mins: 25 }],
    'study:maps': [{ id: 'm1', ref: 'Luke 19', title: 'Luke 19', at: 1, edges: [], nodes: [{ id: 'a', text: 'Zacchaeus', x: 50, y: 10 }] }],
  });
  await page.getByRole('button', { name: /^Share: / }).click();
  await expect(page.getByLabel(/This is all that gets sent/)).toHaveValue('Studied Romans 8 · 25 min');
  await clean(page);
  expect(await sent(page)).toEqual([]);
  await page.goto('/study/map?id=m1');
  await page.getByRole('tab', { name: 'In words' }).click();
  await page.getByRole('button', { name: 'Share it' }).click();
  await expect(page.getByLabel(/This is all that gets sent/)).toHaveValue(/Zacchaeus/);
  expect(await sent(page)).toEqual([]);
});

test('the last one there is told that leaving closes the group, however old their screen is', async ({ page }) => {
  const asked: string[] = []; let answer = false;
  page.on('dialog', async (d) => { asked.push(d.message()); await (answer ? d.accept() : d.dismiss()); });
  await open(page, '/connect/partners?g=g1');
  await expect(page.getByText('With Ben, Cal')).toBeVisible({ timeout: 20_000 });
  await page.evaluate(() => { (window as any).__alone = true; }); // the others have left; this screen still shows them
  await page.getByRole('button', { name: 'Leave Tuesday Table' }).click();
  await expect.poll(() => asked.length).toBe(1);
  expect(asked[0]).toContain('closes Tuesday Table for good and deletes every message');
  expect(asked[0]).toContain('was ever reported, what people wrote is kept, even after our team has finished looking into it');
  expect(await sent(page)).toEqual([]); // they said no
  answer = true;
  await page.getByRole('button', { name: 'Leave Tuesday Table' }).click();
  await expect.poll(() => sent(page)).toEqual([['leave']]);
});
test('if the others leave after the question, it is asked again before anything closes', async ({ page }) => {
  const asked: string[] = [];
  page.on('dialog', async (d) => { asked.push(d.message()); await d.dismiss(); });
  await open(page, '/connect/partners?g=g1');
  await page.getByRole('button', { name: 'Leave Tuesday Table' }).click({ timeout: 20_000 });
  const keep = page.getByRole('button', { name: 'Leave them here and go' });
  await expect(keep).toBeVisible();
  await page.evaluate(() => { (window as any).__alone = true; });
  await keep.click();
  await expect.poll(() => asked.length).toBe(1);
  expect(asked[0]).toContain('closes Tuesday Table for good');
  expect(await sent(page)).toEqual([]);
});
test('if it has to ask again, no unfinished leaving is remembered', async ({ page }) => {
  let asked = 0;
  page.on('dialog', async (d) => { asked++; await d.dismiss(); });
  await open(page, '/connect/partners?g=g1');
  await page.getByRole('button', { name: 'Leave Tuesday Table' }).click({ timeout: 20_000 });
  const take = page.getByRole('button', { name: 'Delete my Study things, then leave' });
  await expect(take).toBeVisible();
  await page.evaluate(() => { (window as any).__alone = true; });
  await take.click();
  await expect.poll(() => asked).toBe(1);
  expect(await sent(page)).toEqual([]); // seen in time, so nothing was deleted either
  expect(await noted(page, 'leaving-verse:me:g1')).toBeNull();
});
test('saying yes when asked again closes the group, and nothing is left waiting', async ({ page }) => {
  let asked = 0;
  page.on('dialog', async (d) => { asked++; await d.accept(); });
  await open(page, '/connect/partners?g=g1');
  await page.getByRole('button', { name: 'Leave Tuesday Table' }).click({ timeout: 20_000 });
  const take = page.getByRole('button', { name: 'Delete my Study things, then leave' });
  await expect(take).toBeVisible();
  await page.evaluate(() => { (window as any).__alone = true; });
  await take.click();
  await expect.poll(() => sent(page)).toEqual([['leave']]);
  expect(asked).toBe(1);
  await expect(page).not.toHaveURL(/g=g1/);
});
test('if the others leave after my Study things went, the next question says they are gone', async ({ page }) => {
  const asked: string[] = [];
  page.on('dialog', async (d) => { asked.push(d.message()); await d.dismiss(); });
  await open(page, '/connect/partners?g=g1');
  await page.getByRole('button', { name: 'Leave Tuesday Table' }).click({ timeout: 20_000 });
  await page.evaluate(() => { (window as any).__goesnow = true; });
  await page.getByRole('button', { name: 'Delete my Study things, then leave' }).click();
  await expect.poll(() => asked.length).toBe(1);
  expect(asked[0]).toMatch(/^Your Study things here are already deleted\. You're the last one here/);
  expect(await sent(page)).toEqual([['takeAllBack']]);
  expect(await noted(page, 'leaving-verse:me:g1')).toBeNull();
  // Someone joins again, so the next time the sheet asks. It must not promise that what is gone will stay.
  await page.evaluate(() => { (window as any).__goesnow = (window as any).__alone = false; });
  await page.getByRole('button', { name: /please check again/ }).click(); // the notice goes when it's tapped
  await page.getByRole('button', { name: 'Leave Tuesday Table' }).click();
  await expect(page.getByText(/^Your Study things here are already deleted\. Your chat messages stay/)).toBeVisible();
  await expect(page.getByText(/So does everything you put in Study together/)).toHaveCount(0);
  await clean(page);
});
test('if deleting my Study things is cut off, it says some may be gone', async ({ page }) => {
  await open(page, '/connect/partners?g=g1');
  await page.getByRole('button', { name: 'Leave Tuesday Table' }).click({ timeout: 20_000 });
  await page.evaluate(() => { (window as any).__cuttake = true; });
  await page.getByRole('button', { name: 'Delete my Study things, then leave' }).click();
  await expect(page.getByText(/still in the group\. Some of your Study things here may already be deleted/)).toBeVisible();
  await expect(page.getByText(/^Some of your Study things here may already be deleted\. The rest stays/)).toBeVisible();
  await expect(page.getByText(/So does everything you put in Study together/)).toHaveCount(0);
});
test('if a second try is cut off, it no longer says everything is gone', async ({ page }) => {
  await open(page, '/connect/partners?g=g1');
  await page.getByRole('button', { name: 'Leave Tuesday Table' }).click({ timeout: 20_000 });
  await page.evaluate(() => { (window as any).__refuse = true; });
  await page.getByRole('button', { name: 'Delete my Study things, then leave' }).click();
  await expect(page.getByText(/People kept joining or leaving just then, so you're still in the group\. Your Study things here are already deleted\. Try again/)).toBeVisible();
  expect(await page.getByText(/Check your connection/).count()).toBe(0); // looked at once: a notice fades by itself
  await page.evaluate(() => { (window as any).__cuttake = true; });
  await page.getByRole('button', { name: 'Delete my Study things, then leave' }).click();
  await expect(page.getByText(/still in the group\. Some of your Study things here may already be deleted/)).toBeVisible();
  await expect(page.getByText(/are already deleted/)).toHaveCount(0);
});
test('a leave that is called off after I moved on names the group I am still in', async ({ page }) => {
  await open(page, '/connect/partners?g=g1');
  await page.getByRole('button', { name: 'Leave Tuesday Table' }).click({ timeout: 20_000 });
  await page.evaluate(() => { (window as any).__goesnow = true; (window as any).__holdtake = new Promise((r) => { (window as any).__answer = r; }); });
  await page.getByRole('button', { name: 'Delete my Study things, then leave' }).click();
  await expect.poll(() => sent(page)).toEqual([['takeAllBack']]);
  await page.evaluate(() => { history.pushState({}, '', '/connect/partners?g=g2'); dispatchEvent(new PopStateEvent('popstate', { state: {} })); });
  await expect(page.getByRole('button', { name: 'Leave Other Table' })).toBeVisible();
  await page.evaluate(() => (window as any).__answer());
  await expect(page.getByText(/You're still in Tuesday Table.*Your Study things there are already deleted/)).toBeVisible();
  await expect(page.getByText(/please check again/)).toHaveCount(0);
});
test('when Leave is tapped twice, only the newest answer counts', async ({ page }) => {
  let asked = 0;
  page.on('dialog', async (d) => { asked++; await d.dismiss(); });
  await open(page, '/connect/partners?g=g1');
  const leave = page.getByRole('button', { name: 'Leave Tuesday Table' });
  await expect(leave).toBeVisible({ timeout: 20_000 });
  await page.evaluate(() => { (window as any).__alone = true; (window as any).__hold = new Promise((r) => { (window as any).__answer = r; }); });
  await leave.click();
  await page.evaluate(() => { (window as any).__alone = false; (window as any).__hold = null; });
  await leave.click();
  await expect(page.getByRole('button', { name: 'Leave them here and go' })).toBeVisible();
  await page.evaluate(() => (window as any).__answer()); await page.waitForTimeout(500);
  expect(asked).toBe(0);
  // The same when the older one fails: the newer answer is already there, so there is nothing to warn about.
  await page.keyboard.press('Escape');
  await page.evaluate(() => { (window as any).__cutfresh = true; (window as any).__hold = new Promise((r) => { (window as any).__answer = r; }); });
  await leave.click();
  await page.evaluate(() => { (window as any).__cutfresh = false; (window as any).__hold = null; });
  await leave.click();
  await expect(page.getByRole('button', { name: 'Leave them here and go' })).toBeVisible();
  await page.evaluate(() => (window as any).__answer()); await page.waitForTimeout(500);
  expect(await page.getByText(/Check your connection/).count()).toBe(0); // looked at once: a notice fades by itself
});
test('a slow answer about one group never shows in another', async ({ page }) => {
  await open(page, '/connect/partners?g=g1');
  await expect(page.getByRole('button', { name: 'Leave Tuesday Table' })).toBeVisible({ timeout: 20_000 });
  await page.evaluate(() => { (window as any).__hold = new Promise((r) => { (window as any).__answer = r; }); });
  await page.getByRole('button', { name: 'Leave Tuesday Table' }).click();
  await page.evaluate(() => { history.pushState({}, '', '/connect/partners?g=g2'); dispatchEvent(new PopStateEvent('popstate', { state: {} })); });
  await expect(page.getByRole('button', { name: 'Leave Other Table' })).toBeVisible();
  await page.evaluate(() => (window as any).__answer()); await page.waitForTimeout(500);
  await expect(page.getByRole('button', { name: 'Leave Other Table' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Leave them here and go' })).toHaveCount(0);
});
