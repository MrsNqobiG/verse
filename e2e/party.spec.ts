import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// Watch and listen parties on a 375px phone (MED-060, MED-061, MED-065, MED-066). The cloud and YouTube's player are
// swapped for the stand-ins below, in the browser only. What the server allows, and the app's own cloud code against it,
// is tested in rules-tests/party.rules.test.ts.
test.use({ viewport: { width: 375, height: 812 }, serviceWorkers: 'block' });
const G = { id: 'g1', kind: 'circle', name: 'Tuesday Table', church: '', owner: 'me', memberIds: ['me', 'ben', 'cal'], names: { me: 'Thandi', ben: 'Ben', cal: 'Cal' } };
const SONG = '9sE5kEnitqE', HYMN = 'ZdBVBLxEDJ0', JIREH = 'mC-zw0zCCtg';
const FAKES: Record<string, string> = {
  'src/lib/cloud.ts': `export const cloudConfigured = () => true; export const looksLikeEmailLink = () => false;
    export const watchUser = async (cb) => { cb({ uid: 'me', email: null }); return () => {}; }; export const pullBackup = async () => null; export const pushBackup = async () => {};`,
  'src/lib/content/catalog.ts': `import { lookUp as real } from '/src/lib/content/catalog.ts?real'; export const listMedia = async () => [];
    export const lookUp = (u) => window.__slow ? new Promise((ok) => { window.__answer = () => ok({ title: 'Late', by: '' }); }) : real(u);`,
  'src/lib/chat.ts': `const G = ${JSON.stringify(G)}; let msgs = [{ id: 'm1', from: 'ben', text: 'This one takes me back', at: Date.now() - 6e4 }, { id: 'm2', from: 'cal', text: 'Pinned 1:05', ref: '${SONG}@65', kind: 'pin', at: Date.now() - 5e4 }]; const ls = new Set();
    export const getProfile = async () => { if (window.__noprofile) throw new Error('unavailable'); return ({ name: 'Thandi', by: 1990, bm: 1 }); }; export const watchGroups = async (u, cb) => { cb([G]); return () => {}; }; export const getGroup = async () => G; export const mySanction = async () => null;
    export const watchSanction = async (u, cb, no) => { const f = () => window.__noanswer ? no() : cb(window.__paused ? { kind: 'suspend', until: Date.now() + 9e7, reason: 'Hate speech' } : null); window.__standing = f; f(); return () => {}; };
    export const watchMessages = async (g, cb) => { const f = () => window.__nochat || cb([...msgs]); window.__chat = f; ls.add(f); f(); return () => ls.delete(f); };
    export const send = async (g, from, text, ref, kind) => { if (window.__nosend) { await new Promise((ok) => { window.__fail = ok; }); throw new Error('unavailable'); } msgs = [...msgs, { id: 'm' + msgs.length + 1, from, text, ref, kind, at: Date.now() }]; window.__sent.push(['say', text, ref, kind]); ls.forEach((f) => f()); };
    export const report = async (...a) => { window.__sent.push(['report', a[2].id, a[3]]); };`,
  'src/lib/content/partyCloud.ts': `
    import { lineUp } from '/src/lib/content/party.ts';
    const ls = new Set(); const now = () => Date.now(); window.__party ??= null; const tellAll = () => ls.forEach((f) => f(window.__party && structuredClone(window.__party)));
    const did = (...a) => { window.__sent.push(a); tellAll(); }; window.__set = (o) => { window.__party = o && { ...window.__party, ...o }; tellAll(); };
    export const serverNow = () => now() + (window.__ahead ?? 0); export const watchParty = async (g, cb) => { ls.add(cb); cb(window.__party && structuredClone(window.__party)); return () => ls.delete(cb); };
    export const partiesIn = async () => window.__party ? { g1: window.__party } : {};
    export const startParty = async (g, uid, o) => { window.__party = { ...o, host: uid, n: 0, playing: false, pos: 0, at: now(), began: now(), mark: 1, until: now() + 9e5, played: [], here: { [uid]: { at: now() } }, asks: {}, votes: {} }; did('start', o); };
    export const comeIn = async (g, u, p, still) => { window.__still = still; if (window.__noseat) { window.__party.here[u] = { at: now() }; tellAll(); throw new Error('unavailable'); } await new Promise((ok) => setTimeout(ok, 200)); window.__ahead = 0; if (!window.__party) return; window.__party.here[u] = { at: now() }; tellAll(); }; export const getUp = async (g, u) => { if (window.__party) delete window.__party.here[u]; did('up'); };
    export const react = async (g, u, r) => { window.__party.here[u] = { at: now(), r }; did('react', r); }; export const ask = async (g, u, id) => { (window.__party.asks[u] ??= []).push(id); did('ask', id); }; export const unask = async (g, u, id) => { window.__party.asks[u] = window.__party.asks[u].filter((x) => x !== id); did('unask', id); };
    export const vote = async (g, u, id) => { if (id) window.__party.votes[u] = id; else delete window.__party.votes[u]; did('vote', id); };
    const until = (playing, pos, dur) => now() + (playing ? dur > 0 ? (dur - pos) * 1000 + 6e4 : 108e5 : 9e5);
    export const tell = async (g, p, playing, pos, dur) => { Object.assign(window.__party, { playing, pos, at: now(), until: until(playing, pos, dur) }); did('tell', playing, Math.round(pos)); };
    export const putOn = async (g, p, track) => { Object.assign(window.__party, { track, n: p.n + 1, playing: true, pos: 0, at: now(), until: until(true, 0, 0), played: [...p.played, p.track.id] }); did('putOn', track.id); };
    export const playNext = async (g, p) => { const up = lineUp(window.__party, ['me', 'ben', 'cal'])[0]; if (up) await putOn(g, p, { kind: 'video', id: up.id }); return !!up; };
    export const passOver = async (g, id) => { window.__party.played.push(id); did('passOver', id); }; export const setHow = async (g, how) => { window.__party.how = how; did('how', how); };
    export const takeOver = async (g, uid, pos) => { window.__party.here[uid] = { at: now() }; Object.assign(window.__party, { host: uid, playing: false, pos, at: now(), until: now() + 9e5 }); did('takeOver'); }; export const endParty = async () => { window.__party = null; did('end'); };`,
};
/** Stands in for YouTube's script: a player with a clock, driven by the page like the real one. */
const YT = `window.YT = { Player: function (el, o) { let s = -1, pos = Number(new URL(el.src).searchParams.get('start') ?? 0), t = Date.now(); const set = (n) => { if (s === 1) pos += (Date.now() - t) / 1000; t = Date.now(); s = n; o.events.onStateChange({ data: n }); };
  const p = window.__yt = { playVideo: () => set(1), pauseVideo: () => set(2), seekTo: (x) => { window.__sent.push(['seek', Math.round(x)]); pos = x; t = Date.now(); if (s === 2) set(3); /* the real one sits loading after this until it is played */ }, loadVideoById: (v) => { window.__sent.push(['load', v.videoId]); pos = v.startSeconds; t = Date.now(); set(1); }, cueVideoById: (v) => { window.__sent.push(['cue', v.videoId]); pos = v.startSeconds; t = Date.now(); set(5); },
    getCurrentTime: () => s === 1 ? pos + (Date.now() - t) / 1000 : pos, getDuration: () => 240, getPlayerState: () => s, end: () => set(0), fail: (n) => o.events.onError({ data: n }) };
  Object.assign(this, p); setTimeout(() => { o.events.onReady(); set(window.__autoplay === false || el.src.includes('autoplay=0') ? 5 : 1); }, 50); } }; window.onYouTubeIframeAPIReady?.();`;
const on = (o: object = {}) => ({ host: 'ben', kind: 'listen', how: 'vote', track: { kind: 'video', id: SONG }, n: 1, playing: true, pos: 60, at: Date.now(), began: 1, mark: 1, until: Date.now() + 9e6, played: [],
  here: { ben: { at: Date.now() - 9e4 }, cal: { at: Date.now() - 8e4 } }, asks: { ben: [HYMN], cal: [JIREH] }, votes: { cal: JIREH }, ...o });
const open = async (page: Page, path: string, party: object | null) => {
  await page.addInitScript((p) => {
    const w = window as any; w.__sent = []; w.__party = p;
    for (const [k, v] of Object.entries({ onboarded: true, consents: { chat: true, community: true }, 'usage-days': [], a11y: { dwell: false, big: false, theme: 'light' } })) localStorage.setItem(`verse:${k}`, JSON.stringify(v));
  }, party);
  await page.route('https://www.youtube.com/iframe_api', (r) => r.fulfill({ contentType: 'text/javascript', body: YT }));
  await page.route('https://www.youtube-nocookie.com/**', (r) => r.fulfill({ contentType: 'text/html', body: '<title>player</title>' }));
  await page.route('https://i.ytimg.com/**', (r) => r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 9"><rect width="16" height="9" fill="#c47a3d"/><circle cx="11" cy="4" r="3" fill="#ffe2a8"/></svg>' }));
  for (const [file, js] of Object.entries(FAKES)) await page.route((u) => u.pathname === `/${file}` && !u.searchParams.has('real'), (r) => r.fulfill({ contentType: 'text/javascript', body: `export * from '/${file}?real';\n${js}` }));
  await page.goto(path);
};
const sent = (page: Page) => page.evaluate(() => (window as any).__sent as unknown[][]);
const did = (page: Page, what: string) => expect.poll(async () => (await sent(page)).filter((x) => x[0] === what).length).toBeGreaterThan(0);
const clean = async (page: Page) => {
  const bad = (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).exclude('iframe').analyze()).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.html.slice(0, 120)).join(' | ')}`);
  expect.soft(bad, 'accessibility').toEqual([]);
  expect.soft(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), 'sideways scroll (px)').toBeLessThanOrEqual(1);
  for (const b of await page.locator('.scr-in button:visible').all()) { const r = await b.boundingBox(); if (r) expect.soft(r.height, await b.innerText()).toBeGreaterThanOrEqual(43.5); }
};

test('every party screen is clean', async ({ page }) => { // dark whatever the person's theme: Content always is (lib/theme.ts)
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  await open(page, '/content/party', on());
  await expect(page.getByText('Listen party on now, hosted by Ben')).toBeVisible({ timeout: 20_000 });
  await clean(page);
  await page.getByRole('button', { name: /Tuesday Table/ }).click();
  await expect(page.getByRole('heading', { name: 'Goodness of God' })).toBeVisible();
  await clean(page);
  await page.getByRole('button', { name: 'Join in' }).click();
  await expect(page.getByRole('list', { name: 'Here now' })).toContainText('You');
  await clean(page);
  await page.screenshot({ path: `test-results/party.png`, fullPage: true });
  await page.evaluate(() => (window as any).__set(null));
  await expect(page.getByRole('button', { name: 'Start the party' })).toBeVisible();
  await clean(page);
  expect(errors).toEqual([]);
});

test('a guest: nothing plays before the tap, then it lands where everyone is', async ({ page }) => {
  await open(page, '/content/party?g=g1', on());
  await expect(page.getByRole('button', { name: 'Join in' })).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('iframe')).toHaveCount(0);
  await page.getByRole('button', { name: 'Join in' }).click();
  await expect(page.locator('iframe')).toHaveAttribute('src', /start=[6-9]\d/);
  await expect.poll(() => page.evaluate(() => (window as any).__yt?.getCurrentTime() ?? 0)).toBeGreaterThanOrEqual(60);
  // Ben pauses: so does this phone. Ben plays the next one: the same player swaps to it.
  await page.evaluate(() => (window as any).__set({ playing: false, pos: 70, at: Date.now() }));
  await expect(page.getByText('Ben paused it.')).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window as any).__yt.getPlayerState())).toBe(2);
  // Ben jumps while it's paused, then plays: this phone isn't left behind, loading.
  await page.evaluate(() => (window as any).__set({ pos: 150, at: Date.now() }));
  await expect.poll(() => page.evaluate(() => (window as any).__yt.getPlayerState())).toBe(3);
  await page.evaluate(() => (window as any).__set({ playing: true, pos: 150, at: Date.now() }));
  await expect.poll(() => page.evaluate(() => (window as any).__yt.getPlayerState())).toBe(1);
  expect(await page.evaluate(() => (window as any).__yt.getCurrentTime())).toBeGreaterThanOrEqual(149);
  await page.evaluate((id) => (window as any).__set({ playing: true, pos: 0, at: Date.now(), n: 2, track: { kind: 'video', id } }), JIREH);
  await did(page, 'load');
  await expect(page.getByRole('heading', { name: 'Jireh' })).toBeVisible();
  // Pausing it myself is respected until I ask to catch up.
  await page.waitForTimeout(1700);
  await page.evaluate(() => (window as any).__yt.pauseVideo());
  await expect(page.getByText('You paused it. The others carried on.')).toBeVisible();
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => (window as any).__yt.getPlayerState())).toBe(2);
  await page.getByRole('button', { name: 'Catch up' }).click();
  expect(await page.evaluate(() => (window as any).__yt.getPlayerState())).toBe(1);
  expect((await sent(page)).some((x) => x[0] === 'tell' || x[0] === 'putOn')).toBe(false); // a guest never moves anyone
});

test('a guest: vote, ask, react, pin, chat and report', async ({ page }) => {
  await open(page, '/content/party?g=g1', on());
  await page.getByRole('button', { name: 'Join in' }).click({ timeout: 20_000 });
  const line = page.locator('.wp-line li');
  await expect(line.first()).toContainText('Jireh');
  await page.getByRole('button', { name: 'Vote for What a Friend We Have in Jesus' }).click();
  await expect(line.filter({ hasText: 'What a Friend' })).toContainText('1 vote');
  await page.getByRole('button', { name: 'Ask for a song' }).click();
  await page.getByLabel('Search, or paste a YouTube link').fill('https://www.youtube.com/playlist?list=PLabcdefghijklmnop');
  await page.getByRole('button', { name: 'Use this link' }).click();
  await expect(page.getByRole('alert')).toContainText("Playlists can't stay in step");
  await page.getByLabel('Search, or paste a YouTube link').fill('soweto');
  await clean(page);
  await page.getByRole('button', { name: /Soweto Gospel Choir/ }).click();
  await expect(line).toHaveCount(3);
  await page.getByRole('button', { name: 'Take Emlanjeni/Yelele off the list' }).click();
  await expect(line).toHaveCount(2);
  await page.getByRole('button', { name: 'Amen' }).click();
  await expect(page.getByRole('list', { name: 'Here now' })).toContainText('Amen');
  await page.getByRole('button', { name: 'Pin this moment' }).click();
  const pin = (await sent(page)).find((x) => x[0] === 'say')!;
  expect(pin[1]).toMatch(/^Pinned \d:\d\d in Goodness of God$/); expect(pin[2]).toMatch(new RegExp(`^${SONG}@\\d+$`)); expect(pin[3]).toBe('pin');
  await page.getByLabel('Message', { exact: true }).fill('ring me on 082 555 1234');
  await expect(page.getByRole('button', { name: 'Send' })).toBeDisabled();
  await page.getByLabel('Message', { exact: true }).fill('Love this one'); await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByRole('log')).toContainText('Love this one');
  await page.getByRole('button', { name: 'Report or hide Ben' }).click(); await clean(page);
  await page.getByRole('button', { name: 'Hate speech' }).click();
  expect((await sent(page)).filter((x) => x[0] === 'report')).toEqual([['report', 'm1', 'Hate speech']]);
  await page.getByRole('button', { name: 'Leave the party' }).click();
  await did(page, 'up');
});

test('the host: starts, moves everyone, and the next one plays by itself', async ({ page }) => {
  await open(page, '/content/party?g=g1', null);
  await page.getByRole('button', { name: 'Pick the first song' }).click({ timeout: 20_000 });
  await page.getByRole('button', { name: /Goodness of God/ }).click();
  await page.getByRole('tab', { name: 'We vote' }).click();
  await page.getByRole('button', { name: 'Start the party' }).click();
  await did(page, 'tell'); // the video starting here is what starts everyone
  await page.getByRole('button', { name: 'Go to 1:05' }).click();
  expect((await sent(page)).at(-1)).toEqual(['seek', 65]);
  expect((await sent(page)).find((x) => x[0] === 'say')![1]).toBe("I've started a listen party. Come through.");
  await page.evaluate(([a, b]) => { const w = window as any; w.__set({ asks: { ben: [a], cal: [b] }, votes: { cal: b, ben: b } }); }, [HYMN, JIREH]);
  await page.evaluate(() => (window as any).__yt.end());
  await did(page, 'putOn');
  await expect(page.getByRole('heading', { name: 'Jireh' })).toBeVisible();
  await page.waitForTimeout(2500);
  expect((await sent(page)).filter((x) => x[0] === 'putOn')).toEqual([['putOn', JIREH]]); // once, not once a second
  await expect(page.getByRole('button', { name: 'Go to 1:05' })).toHaveCount(0); // that pin is in the one before
  // Its length is news once, so nobody waits three hours for a host who left a short one, or takes a long one from them.
  expect((await sent(page)).filter((x, i, all) => x[0] === 'tell' && all.slice(0, i).some((y) => y[0] === 'putOn'))).toHaveLength(1);
  // A passing fault can be tried again, in the same place: nobody is taken back to the start.
  await page.evaluate(() => { (window as any).__sent = []; (window as any).__yt.seekTo(100); }); // from here on: the last song may have said it ended at 4:00
  await expect.poll(async () => (await sent(page)).some((x) => x[0] === 'tell' && (x[2] as number) >= 100)).toBe(true);
  await page.evaluate(() => { (window as any).__sent = []; (window as any).__yt.fail(5); });
  await expect(page.locator('.player')).toContainText("didn't load");
  await clean(page);
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.locator('iframe')).toHaveCount(1);
  await expect(page.locator('iframe')).toHaveAttribute('src', new RegExp(JIREH));
  await expect(page.locator('iframe')).toHaveAttribute('src', /start=1\d\d/);
  await page.waitForFunction(() => (window as any).__yt.getPlayerState() === 1);
  await page.waitForTimeout(2500);
  expect((await sent(page)).filter((x) => x[0] === 'tell' && (x[2] as number) < 100)).toEqual([]);
  // One that won't play here says so, and the host can move on.
  await page.evaluate(() => (window as any).__yt.fail(150));
  await expect(page.locator('.player')).toContainText("can't play in other apps");
  await page.getByRole('button', { name: 'Play next' }).click();
  await expect(page.getByRole('heading', { name: 'What a Friend We Have in Jesus' })).toBeVisible();
  await expect(page.locator('iframe')).toHaveCount(1);
  await page.getByRole('button', { name: 'Host options' }).click(); await clean(page);
  await page.getByRole('button', { name: 'End the party for everyone' }).click();
  await did(page, 'end');
});

test('a host who comes back mid-song carries on from there', async ({ page }) => {
  await open(page, '/content/party?g=g1', on({ host: 'me', pos: 90 }));
  await page.getByRole('button', { name: /Join in|Go in/ }).click({ timeout: 20_000 });
  await page.waitForFunction(() => (window as any).__yt?.getPlayerState() === 1);
  await page.waitForTimeout(3500);
  expect((await sent(page)).filter((x) => x[0] === 'tell' && (x[2] as number) < 90)).toEqual([]);
});

test('when the host has gone, someone else picks it up', async ({ page }) => {
  await open(page, '/content/party?g=g1', on({ here: { cal: { at: Date.now() } } }));
  await page.getByRole('button', { name: 'Go in' }).click({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Take over as host' }).click();
  await did(page, 'tell');
  await expect(page.getByRole('list', { name: 'Here now' })).toContainText('Host');
});

test('a moderator\'s pause ends the party for that person at once, and they choose when to come back (SAFE-005)', async ({ page }) => {
  await open(page, '/content/party?g=g1', on());
  await page.getByRole('button', { name: 'Join in' }).click({ timeout: 20_000 });
  await expect(page.getByRole('list', { name: 'Here now' })).toContainText('You');
  await page.evaluate(() => { (window as any).__paused = true; (window as any).__standing(); });
  await expect(page.getByText(/Your chat is paused until .* Reason: Hate speech/)).toBeVisible();
  await expect(page.locator('iframe')).toHaveCount(0); await did(page, 'up');
  await clean(page);
  await page.evaluate(() => { (window as any).__paused = false; (window as any).__standing(); });
  await expect(page.getByRole('button', { name: 'Join in' })).toBeVisible(); await expect(page.locator('iframe')).toHaveCount(0);
});

test('when we can\'t check someone\'s standing, the party waits and offers another go', async ({ page }) => {
  await page.addInitScript(() => { (window as any).__noanswer = true; });
  await open(page, '/content/party?g=g1', on());
  await expect(page.getByText(/couldn't check your chat account/)).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('button', { name: 'Join in' })).toHaveCount(0); await clean(page);
  await page.evaluate(() => { (window as any).__noanswer = false; });
  await page.getByRole('button', { name: 'Check again' }).click();
  await expect(page.getByRole('button', { name: 'Join in' })).toBeVisible();
});

test('a host whose phone clock is a minute fast doesn\'t take everyone a minute ahead', async ({ page }) => {
  await page.addInitScript(() => { (window as any).__ahead = 60_000; });
  await open(page, '/content/party?g=g1', on({ host: 'me', pos: 90 }));
  await page.getByRole('button', { name: /Join in|Go in/ }).click({ timeout: 20_000 });
  await page.waitForFunction(() => (window as any).__yt?.getPlayerState() === 1);
  await page.waitForTimeout(3500);
  const { at, where } = await page.evaluate(() => { const p = (window as any).__party; return { at: p.pos + (Date.now() - p.at) / 1000, where: (window as any).__yt.getCurrentTime() }; });
  expect(Math.abs(at - where)).toBeLessThan(4); // still where the party was, not a minute on
  expect(where).toBeLessThan(140);
});

test('when a party ends, the next one waits for a tap: nothing plays by itself (MED-060)', async ({ page }) => {
  await open(page, '/content/party?g=g1', on());
  await page.getByRole('button', { name: 'Join in' }).click({ timeout: 20_000 }); await expect(page.locator('iframe')).toHaveCount(1);
  const next = on({ n: 0, track: { kind: 'video', id: JIREH } });
  await page.evaluate(() => (window as any).__set(null)); await expect(page.getByRole('button', { name: 'Start the party' })).toBeVisible();
  await page.evaluate((p) => (window as any).__set(p), next);
  await expect(page.getByRole('button', { name: 'Join in' })).toBeVisible(); await expect(page.locator('iframe')).toHaveCount(0);
});
test('once I leave, nothing goes on trying to sit me down again (LEG-005)', async ({ page }) => {
  await open(page, '/content/party?g=g1', on());
  await page.getByRole('button', { name: 'Join in' }).click({ timeout: 20_000 }); await expect(page.locator('iframe')).toHaveCount(1);
  await page.evaluate(() => { const w = window as any; w.__still = null; w.__set({ here: { ben: { at: Date.now() } } }); }); // my seat has gone: it takes it again
  await expect.poll(() => page.evaluate(() => (window as any).__still?.())).toBe(true);
  await page.getByRole('button', { name: 'Leave the party' }).click(); await did(page, 'up');
  expect(await page.evaluate(() => (window as any).__still())).toBe(false);
});
test('the yes to partner chat is asked under the words about parties (LEG-002)', async ({ page }) => {
  await open(page, '/connect/partners', null);
  await page.evaluate(() => { localStorage.setItem('verse:consents', JSON.stringify({ chat: false, community: true })); window.dispatchEvent(new CustomEvent('verse-store', { detail: 'consents' })); });
  await expect(page.getByRole('button', { name: 'Turn on partner chat' })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/At a watch or listen party, your group also sees/)).toBeVisible(); await clean(page);
});
test('the ways in to a party follow Larger text (MED-060)', async ({ page }) => {
  await open(page, '/content', on());
  const link = page.getByRole('button', { name: 'Watch or listen with friends' }), size = () => link.evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
  await expect(link).toBeVisible({ timeout: 20_000 }); expect(await size()).toBe(15);
  await page.evaluate(() => { localStorage.setItem('verse:a11y', JSON.stringify({ dwell: false, big: true, theme: 'light' })); window.dispatchEvent(new CustomEvent('verse-store', { detail: 'a11y' })); });
  await expect(page.locator('html')).toHaveAttribute('data-big', 'true'); expect(await size()).toBeGreaterThan(17); await clean(page);
});
test('a party the server has not answered for yet has no door, and opens when it has (MED-060)', async ({ page }) => {
  await open(page, '/content/party?g=g1', on({ mark: null })); // as this phone sees one it has only just started
  await expect(page.getByText('Loading…')).toBeVisible({ timeout: 20_000 }); await page.waitForTimeout(500); await expect(page.getByRole('button', { name: 'Join in' })).toHaveCount(0);
  await page.evaluate(() => (window as any).__set({ mark: 1 })); await expect(page.getByRole('button', { name: 'Join in' })).toBeVisible();
});
test('with no answer there is a way to try again, and no player until I have my seat', async ({ page }) => {
  await page.addInitScript(() => { (window as any).__noseat = true; });
  await open(page, '/content/party?g=g1', on());
  await page.getByRole('button', { name: 'Join in' }).click({ timeout: 20_000 });
  await expect(page.getByText("We couldn't get you in.")).toBeVisible(); await expect(page.locator('iframe')).toHaveCount(0); await clean(page);
  const seated = () => page.evaluate(() => 'me' in (window as any).__party.here); await expect.poll(seated).toBe(false); // nobody sees me there
  await page.evaluate(() => { (window as any).__noseat = false; });
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.locator('iframe')).toHaveCount(1); await page.waitForTimeout(300); expect(await seated()).toBe(true);
});

test('a party started over the old one waits for a new tap, then plays its own video, even with the same number (MED-060)', async ({ page }) => {
  await open(page, '/content/party?g=g1', on({ n: 0 }));
  await page.getByRole('button', { name: 'Join in' }).click({ timeout: 20_000 });
  await page.waitForFunction(() => (window as any).__yt?.getPlayerState() === 1);
  await page.evaluate((id) => (window as any).__set({ host: 'cal', n: 0, began: 2, mark: 2, playing: true, pos: 0, at: Date.now(), track: { kind: 'video', id } }), JIREH);
  await expect(page.getByRole('button', { name: 'Join in' })).toBeVisible(); await expect(page.locator('iframe')).toHaveCount(0);
  expect((await sent(page)).filter((x) => x[0] === 'load')).toEqual([]);
  await page.getByRole('button', { name: 'Join in' }).click(); await expect(page.locator('iframe')).toHaveAttribute('src', new RegExp(JIREH));
});

test('joining while the host has it paused shows it waiting, and it plays when they do (MED-060)', async ({ page }) => {
  await open(page, '/content/party?g=g1', on({ playing: false }));
  await page.getByRole('button', { name: 'Join in' }).click({ timeout: 20_000 });
  await expect(page.locator('iframe')).toHaveAttribute('src', /autoplay=0/); await expect(page.getByText('Ben paused it.')).toBeVisible();
  const state = () => page.evaluate(() => (window as any).__yt?.getPlayerState());
  await expect.poll(state).toBe(5); await page.waitForTimeout(1500); expect(await state()).toBe(5);
  await page.evaluate((id) => (window as any).__set({ n: 2, pos: 0, at: Date.now(), track: { kind: 'video', id } }), JIREH); await did(page, 'cue');
  expect((await sent(page)).some((x) => x[0] === 'load')).toBe(false);
  await page.evaluate(() => (window as any).__set({ playing: true, at: Date.now() })); await expect.poll(state).toBe(1);
});

test('everything at the door, in the room and in its sheets follows Larger text (MED-060)', async ({ page }) => {
  await open(page, '/content/party?g=g1', on({ host: 'me' }));
  const big = (on: boolean) => page.evaluate((on) => { localStorage.setItem('verse:a11y', JSON.stringify({ dwell: false, big: on, theme: 'light' })); window.dispatchEvent(new CustomEvent('verse-store', { detail: 'a11y' })); }, on);
  const grows = async (l: ReturnType<Page['locator']>) => { await expect(l).toBeVisible({ timeout: 20_000 }); const size = () => l.evaluate((e) => parseFloat(getComputedStyle(e).fontSize)); const was = await size(); await big(true); await expect.poll(size).toBeCloseTo(was * 1.25, 0); await big(false); await expect.poll(size).toBeCloseTo(was, 1); };
  const button = (name: string | RegExp) => page.getByRole('button', { name });
  await grows(button(/Join in|Go in/)); await button(/Join in|Go in/).click();
  await grows(page.getByLabel('Message', { exact: true })); await grows(button('Add a song'));
  await button('Add a song').click(); await grows(page.getByRole('searchbox')); await page.keyboard.press('Escape');
  await button('Host options').click(); await grows(page.getByText('End the party for everyone')); await clean(page);
});

test('my own pause outlasts what the host does, until I catch up', async ({ page }) => {
  await open(page, '/content/party?g=g1', on());
  await page.getByRole('button', { name: 'Join in' }).click({ timeout: 20_000 });
  await page.waitForFunction(() => (window as any).__yt?.getPlayerState() === 1);
  await page.waitForTimeout(1700);
  const state = () => page.evaluate(() => (window as any).__yt.getPlayerState()), set = (o: object) => page.evaluate((x) => (window as any).__set({ ...x, at: Date.now() }), o);
  await page.evaluate(() => (window as any).__yt.pauseVideo());
  await expect(page.getByText('You paused it.')).toBeVisible();
  await set({ playing: false, pos: 70 }); await expect(page.getByText('Ben paused it.')).toBeVisible();
  await set({ playing: true, pos: 70 }); await expect(page.getByText('You paused it.')).toBeVisible();
  await page.waitForTimeout(1500); expect(await state()).not.toBe(1);
  await set({ playing: true, pos: 0, n: 2, track: { kind: 'video', id: JIREH } });
  await did(page, 'cue'); await page.waitForTimeout(1500); expect(await state()).not.toBe(1);
  expect((await sent(page)).some((x) => x[0] === 'load')).toBe(false);
  await page.getByRole('button', { name: 'Catch up' }).click();
  await expect.poll(state).toBe(1);
});

test('a pause holds even when the next check comes before the screen has caught up', async ({ page }) => {
  await page.addInitScript(() => { const w = window as any, real = window.setInterval; w.__ticks = []; w.setInterval = (f: () => void, ms: number) => { if (ms === 1000) w.__ticks.push(f); return real(f, ms); }; });
  await open(page, '/content/party?g=g1', on());
  await page.getByRole('button', { name: 'Join in' }).click({ timeout: 20_000 });
  await page.waitForFunction(() => (window as any).__yt?.getPlayerState() === 1);
  await page.waitForTimeout(1700);
  expect(await page.evaluate(() => { const w = window as any; w.__yt.pauseVideo(); w.__ticks.forEach((f: () => void) => f()); return w.__yt.getPlayerState(); })).toBe(2);
  await expect(page.getByText('You paused it.')).toBeVisible();
});

test('a pause just after a jump is still my pause, and the jump\'s own is not (MED-060)', async ({ page }) => {
  await open(page, '/content/party?g=g1', on());
  await page.getByRole('button', { name: 'Join in' }).click({ timeout: 20_000 });
  await page.waitForFunction(() => (window as any).__yt?.getPlayerState() === 1);
  await page.waitForTimeout(1200);
  const jump = (pos: number) => page.evaluate((pos) => { (window as any).__sent = []; (window as any).__set({ pos, at: Date.now() }); }, pos);
  await jump(120); await did(page, 'seek');
  await page.evaluate(() => { const y = (window as any).__yt; y.pauseVideo(); setTimeout(() => y.playVideo(), 150); }); // what a player does on its way
  await page.waitForTimeout(1500); await expect(page.getByText('You paused it.')).toHaveCount(0);
  await jump(30); await did(page, 'seek'); await page.evaluate(() => (window as any).__yt.pauseVideo());
  await expect(page.getByText('You paused it.')).toBeVisible();
  await page.waitForTimeout(2500); expect(await page.evaluate(() => (window as any).__yt.getPlayerState())).toBe(2);
});

test('when YouTube\'s controls don\'t load it says so, and trying again brings them back', async ({ page }) => {
  await open(page, '/content/party?g=g1', on());
  await page.route('https://www.youtube.com/iframe_api', (r) => r.abort());
  await page.getByRole('button', { name: 'Join in' }).click({ timeout: 20_000 });
  await expect(page.locator('.player')).toContainText("didn't load"); await clean(page);
  await page.route('https://www.youtube.com/iframe_api', (r) => r.fulfill({ contentType: 'text/javascript', body: YT }));
  await page.getByRole('button', { name: 'Try again' }).click();
  await page.waitForFunction(() => (window as any).__yt?.getPlayerState() === 1);
});

test('two unsent messages that say the same are sent one at a time, and neither is lost', async ({ page }) => {
  await page.addInitScript(() => { (window as any).__nochat = true; });
  await open(page, '/content/party?g=g1', on());
  await page.getByRole('button', { name: 'Join in' }).click({ timeout: 20_000 });
  const log = page.getByRole('log'); await expect(log).toContainText('Loading'); await expect(log).not.toContainText('Quiet so far');
  await page.evaluate(() => { const w = window as any; w.__nochat = false; w.__chat(); w.__nosend = true; }); await expect(log).toContainText('This one takes me back');
  const box = page.getByLabel('Message', { exact: true }), failed = page.getByText('This didn\'t send: "Amen"');
  for (const n of [1, 2]) {
    await box.fill('Amen'); await page.getByRole('button', { name: 'Send', exact: true }).click(); await expect(box).toHaveValue('');
    await box.fill('Next'); await page.evaluate(() => (window as any).__fail()); await expect(failed).toHaveCount(n);
  }
  await page.evaluate(() => { (window as any).__nosend = false; });
  await page.getByRole('button', { name: 'Send it again' }).first().click(); await expect(failed).toHaveCount(1);
  await page.getByRole('button', { name: 'Send it again' }).click(); await expect(failed).toHaveCount(0); await expect(log.getByText('Amen')).toHaveCount(2);
});
test('"Listen with friends" opens a listen party with that song, one of ours or not (MED-061)', async ({ page }) => {
  await open(page, '/content/party?v=aaaaaaaaaaa&k=listen', null);
  await page.getByRole('link', { name: /Tuesday Table/ }).or(page.getByRole('button', { name: /Tuesday Table/ })).click({ timeout: 20_000 });
  await expect(page.getByRole('tab', { name: 'Listen', exact: true })).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('button', { name: 'Start the party' }).click(); await did(page, 'start');
  expect((await sent(page)).find((x) => x[0] === 'start')![1]).toMatchObject({ kind: 'listen', track: { id: 'aaaaaaaaaaa' } });
});
test('a message that doesn\'t send never replaces the one I\'m writing', async ({ page }) => {
  await open(page, '/content/party?g=g1', on());
  await page.getByRole('button', { name: 'Join in' }).click({ timeout: 20_000 });
  const box = page.getByLabel('Message', { exact: true }), fail = () => page.evaluate(() => (window as any).__fail());
  await page.evaluate(() => { (window as any).__nosend = true; });
  await box.fill('First'); await page.getByRole('button', { name: 'Send', exact: true }).click(); await expect(box).toHaveValue('');
  await fail(); await expect(box).toHaveValue('First'); // nothing typed since: it goes back
  await page.getByRole('button', { name: 'Send', exact: true }).click(); await expect(box).toHaveValue('');
  await box.fill('Second'); await fail();
  await expect(page.getByText('This didn\'t send: "First"')).toBeVisible(); await expect(box).toHaveValue('Second'); await clean(page);
  await page.evaluate(() => { (window as any).__nosend = false; });
  await page.getByRole('button', { name: 'Send it again' }).click();
  await expect(page.getByRole('log')).toContainText('First'); await expect(page.getByText(/This didn't send/)).toHaveCount(0); await expect(box).toHaveValue('Second');
});

test('the moment the host has been gone too long, taking over is offered, inside and at the door', async ({ page }) => {
  await open(page, '/content/party?g=g1', on({ playing: false }));
  await page.getByRole('button', { name: 'Join in' }).waitFor({ timeout: 20_000 });
  await page.evaluate(() => (window as any).__set({ until: Date.now() + 1500 }));
  await expect(page.getByRole('button', { name: 'Start something new instead' })).toBeVisible();
  await page.evaluate(() => (window as any).__set({ until: Date.now() + 9e5 }));
  await page.getByRole('button', { name: 'Join in' }).click();
  await expect(page.locator('iframe')).toHaveCount(1);
  await page.evaluate(() => (window as any).__set({ until: Date.now() + 1500 }));
  await expect(page.getByRole('button', { name: 'Take over as host' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Take over as host' })).toBeVisible();
});

test('a link still being checked doesn\'t replace what I picked after it', async ({ page }) => {
  await page.addInitScript(() => { (window as any).__slow = true; });
  await open(page, '/content/party?g=g1', null);
  await page.getByRole('button', { name: 'Pick the first song' }).click({ timeout: 20_000 });
  await page.getByLabel('Search, or paste a YouTube link').fill('https://youtu.be/aaaaaaaaaaa');
  await page.getByRole('button', { name: 'Use this link' }).click();
  await expect(page.getByRole('button', { name: 'Checking with YouTube…' })).toBeVisible();
  await page.getByLabel('Search, or paste a YouTube link').fill('');
  await page.getByRole('button', { name: /Goodness of God/ }).click();
  await page.evaluate(() => (window as any).__answer()); await page.waitForTimeout(300);
  await expect(page.getByRole('button', { name: /Goodness of God.*Tap to change/ })).toBeVisible();
});

test('when we can\'t reach your account it says so, and tries again', async ({ page }) => {
  await page.addInitScript(() => { (window as any).__noprofile = true; });
  await open(page, '/content/party?g=g1', on());
  await expect(page.getByText(/couldn't reach your account/)).toBeVisible({ timeout: 20_000 }); await clean(page);
  await expect(page.getByRole('button', { name: 'Set up Partners and Circles' })).toHaveCount(0);
  await page.evaluate(() => { (window as any).__noprofile = false; });
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('button', { name: 'Join in' })).toBeVisible();
});
