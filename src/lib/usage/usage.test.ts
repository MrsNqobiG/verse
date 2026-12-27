import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handle, points, tidy, type Env } from '../../../workers/usage/index';
import { allowed, crashOf, parseBatch, screenOf, uncounted } from './events';
import { GAME_IDS } from './games';

const batch = (e: unknown[]) => JSON.stringify({ d: 'phone', i: 0, e });
describe('what may be counted (ARC-012)', () => {
  it('is the list and nothing else', () => {
    for (const e of [['view', 'today'], ['visit', 'new'], ['game', 'versle'], ['load', 'open', 900], ['fail', 'connect'], ['crash', 'TypeError@index-a1.js:1:20']]) expect(allowed(e), String(e)).toBe(true);
    for (const e of [['view', '/connect/partners?join=abc'], ['prayer', 'x'], ['mood', 'sad'], ['view', 'today', 5], ['game', 'my name'], ['crash', 'Error: Thabo is ill'], ['crash', 'TypeError@Thabo:12:55'], ['crash', 'Thabo@index-a1.js:1:20'], ['load', 'open', -1], ['view'], 'view']) expect(allowed(e), String(e)).toBe(false);
    expect(parseBatch(batch([['view', 'today'], ['note', 'secret']]))).toBeNull();
    expect(parseBatch(batch([]))).toBeNull(); expect(parseBatch('nope')).toBeNull();
    expect(parseBatch(batch(Array(26).fill(['view', 'today'])))).toBeNull();
  });
  it('never carries what someone typed: addresses lose their query, crashes lose their message', () => {
    expect(screenOf('/connect/play')).toBe('connect/play'); expect(screenOf('/connect/partners/join/abc')).toBe('other');
    for (const p of ['/help', '/HELP', '/Help/', '/help/more', '/%68elp', '/%48ELP/', '/help/%', '/today/week', '/TODAY/Week/', '/today/%77eek']) expect(uncounted(p), p).toBe(true); expect(uncounted('/today')).toBe(false); for (const p of ['/helpful', '/', '/%', '/study/help', '/today/weekly', '/week', '/study/week']) expect(uncounted(p), p).toBe(false); // needing help is nobody's statistic (SUP-009)
    const e = new TypeError('cannot read "please pray for Thabo"'); e.stack = 'TypeError: please pray for Thabo\n  at x (https://app.example/assets/index-Bk2.js:12:55)';
    const O = 'https://app.example'; expect(crashOf(e, O)).toBe('TypeError@index-Bk2.js:12:55'); expect(allowed(['crash', crashOf(e, O)])).toBe(true);
    expect(allowed(['crash', crashOf('a string')])).toBe(true);
  });
  it('reads the place of a crash from the frames, never from a message that looks like one', () => {
    const O = 'https://app.example', said = 'for /Thabo:12:55\n    at y (https://app.example/Thabo.js:1:2)';
    const err = (stack: string, message = said, name = 'TypeError') => Object.assign(new Error(message), { stack, name });
    expect(crashOf(err(`TypeError: ${said}\n    at x (https://app.example/assets/index-Bk2.js:12:55)`), O)).toBe('TypeError@index-Bk2.js:12:55'); // Chrome
    expect(crashOf(err('x@https://app.example/assets/index-Bk2.js:12:55\n'), O)).toBe('TypeError@index-Bk2.js:12:55'); // Firefox and Safari leave the message out
    expect(crashOf(err(`TypeError: ${said}`), O)).toBe('TypeError@unknown:0:0');
    expect(crashOf(err('TypeError: pray for /Thabo:12:55', 'changed since'), O)).toBe('TypeError@unknown:0:0');
    expect(crashOf(err('    at z (https://other.example/ext.js:1:2)', ''), O)).toBe('TypeError@unknown:0:0'); // not our file
    expect(crashOf(err('', '', 'Thabo'), O)).toBe('Unknown@unknown:0:0');
  });
  it('knows every game on the shelf', () => {
    expect([...GAME_IDS].sort()).toEqual([...new Set([...readFileSync('src/screens/games/index.tsx', 'utf8').matchAll(/\{ id: '([^']+)', gam:/g)].map((m) => m[1]))].sort());
  });
});

describe('sending', () => {
  const store = new Map<string, string>();
  let sent: { body: string }[] = [];
  beforeEach(() => {
    vi.resetModules(); vi.useFakeTimers(); store.clear(); sent = [];
    vi.stubEnv('VITE_USAGE_URL', 'https://usage.example.workers.dev/');
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null });
    vi.stubGlobal('navigator', { onLine: true }); vi.stubGlobal('matchMedia', () => ({ matches: false }));
    vi.stubGlobal('fetch', vi.fn(async (_: string, i: { body: string }) => { sent.push(i); return new Response(null); }));
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
  const yes = (...what: string[]) => store.set('verse:consent-log', JSON.stringify(what.map((w) => ({ what: w, yes: true, at: '', version: '2026-12-23' }))));
  const go = async (consents: object, extra: Record<string, object> = {}) => {
    yes(...Object.keys(consents)); store.set('verse:consents', JSON.stringify(consents)); for (const [k, v] of Object.entries(extra)) store.set('verse:' + k, JSON.stringify(v));
    const S = await import('./send'); S.count('view', 'today'); S.count('crash', 'TypeError@a.js:1:1'); S.flush(); return sent.flatMap((s) => JSON.parse(s.body).e as string[][]).map((e) => e[0]);
  };
  it('sends nothing at all until someone says yes', async () => { expect(await go({})).toEqual([]); });
  it('keeps the two choices apart', async () => { expect(await go({ usage: true })).toEqual(['view']); });
  it('sends only crashes when only crashes were agreed to', async () => { expect(await go({ crashReports: true })).toEqual(['crash']); });
  it('sends nothing in discreet mode, whatever was agreed (DISC-001)', async () => { expect(await go({ usage: true, crashReports: true }, { 'connect-place': { discreet: true } })).toEqual([]); });
  it('drops what is waiting when someone changes their mind', async () => {
    yes('usage'); store.set('verse:consents', '{"usage":true}'); const S = await import('./send'); S.count('view', 'today'); store.set('verse:consents', '{"usage":false}'); S.flush(); expect(sent).toEqual([]);
  });
  it('needs a recorded yes to wording that names the city and country (LEG-002)', async () => {
    const all = { usage: true, crashReports: true };
    expect(await go(all, { 'consent-log': [] })).toEqual([]);
    expect(await go(all, { 'consent-log': [{ what: 'crashReports', yes: true, at: '', version: '2026-12-22' }] })).toEqual([]);
    expect(await go(all, { 'consent-log': [{ what: 'usage', yes: true, at: '', version: '2026-12-23' }, { what: 'usage', yes: false, at: '', version: '2026-12-23' }] })).toEqual([]);
  });
  it('obeys a no, or discreet mode, that the phone had no room to store', async () => {
    for (const [k, v] of [['consents', '{"usage":false,"crashReports":false}'], ['connect-place', '{"discreet":true}']]) {
      vi.resetModules(); sent = []; yes('usage', 'crashReports'); store.set('verse:consents', '{"usage":true,"crashReports":true}');
      const { unsaved } = await import('../pending'), S = await import('./send'); S.count('view', 'today'); unsaved.set(k, v); S.count('crash', 'TypeError@a.js:1:1'); S.flush();
      expect(sent, k).toEqual([]);
    }
  });
  it('stays quiet after signing out of discreet mode, or a backup with an older setting (DISC-001)', async () => {
    const all = { usage: true, crashReports: true };
    expect(await go(all, { 'usage-quiet': true as never })).toEqual([]);
    expect(await go(all, { 'usage-quiet': true as never, 'connect-place': { discreet: false } })).toEqual([]);
    expect(await go(all, { 'usage-quiet': false as never })).toEqual(['crash', 'view'].sort((a) => (a === 'view' ? -1 : 1)));
    store.set('verse:usage-quiet', 'true'); const S = await import('./send'); expect(S.standing()).toEqual({ usage: false, crashReports: false }); // so a new yes to one can't revive the other
    const { syncable } = await import('../sync'); expect(syncable('verse:usage-quiet')).toBe(false);
  });
});

describe('usage Worker', () => {
  const O = 'https://app.example', jwt = `h.${btoa(JSON.stringify({ sub: 'boss' }))}.s`.replace(/=/g, '');
  const wrote: unknown[] = [];
  const env = (over: Partial<Env> = {}): Env => ({ USAGE: { writeDataPoint: (p) => wrote.push(p) }, ORIGINS: O, PROJECT: 'demo', ACCOUNT_ID: 'acc', ANALYTICS_TOKEN: 'tok', ...over });
  const ask = (path: string, init: RequestInit = {}, cf = {}) => Object.assign(new Request(`https://w.example${path}`, { ...init, headers: { origin: O, ...init.headers } }), { cf });
  const none = vi.fn(async () => { throw new Error('no fetch expected'); }) as unknown as typeof fetch;
  beforeEach(() => { wrote.length = 0; });
  it('writes the city and country, and never the address', async () => {
    const r = await handle(ask('/e', { method: 'POST', body: batch([['view', 'bible']]), headers: { 'cf-connecting-ip': '203.0.113.9', 'user-agent': 'Secret Phone' } }, { country: 'ZA', region: 'Gauteng', city: 'Soweto' }), env(), none);
    expect(r.status).toBe(204);
    expect(wrote).toEqual([{ blobs: ['view', 'bible', 'ZA', 'Gauteng', 'Soweto', 'phone', 'browser'], doubles: [1], indexes: ['ZA'] }]);
    expect(points({ d: 'phone', i: 1, e: [['view', 'today']] }, {})[0].blobs).toEqual(['view', 'today', 'XX', '', '', 'phone', 'installed']);
  });
  it('refuses other sites, other events and big bodies', async () => {
    const post = (body: string, h = {}) => handle(ask('/e', { method: 'POST', body, headers: h }), env(), none).then((r) => r.status);
    expect(await post(batch([['view', 'today']]), { origin: 'https://evil.example' })).toBe(403);
    expect(await post(batch([['prayer', 'help']]))).toBe(400); expect(await post('x'.repeat(5000))).toBe(413); expect(await post('')).toBe(400);
    // A body with no stated length is dropped as soon as it passes the limit, not read to the end.
    let pulled = 0;
    const endless = new ReadableStream<Uint8Array>({ pull(c) { pulled++; c.enqueue(new Uint8Array(1024)); } });
    expect((await handle(ask('/e', { method: 'POST', body: endless, duplex: 'half' } as RequestInit), env(), none)).status).toBe(413);
    expect(pulled).toBeLessThan(10);
    expect(wrote).toEqual([]);
  });
  it('shows the numbers to a super admin only, and lets Firestore decide who that is', async () => {
    const f = (role: string | null) => vi.fn(async (u: RequestInfo | URL) => String(u).includes('firestore') ? (role ? Response.json({ fields: { role: { stringValue: role } } }) : new Response(null, { status: 403 })) : Response.json({ data: [] })) as unknown as typeof fetch;
    const get = (role: string | null, h: Record<string, string> = { authorization: `Bearer ${jwt}` }, e = env()) => handle(ask('/stats?days=30', { headers: h }), e, f(role)).then((r) => r.status);
    expect(await get('super')).toBe(200); expect(await get('moderator')).toBe(403); expect(await get(null)).toBe(403); expect(await get('super', {})).toBe(403);
    expect(await get('super', undefined, env({ ANALYTICS_TOKEN: undefined }))).toBe(503);
  });
  const none0 = { day: [], land: [], city: [], use: [], crash: [], speed: [] };
  it('folds small places away, so no number points at one person', () => {
    const s = tidy({ day: [{ day: '2026-12-22', n: '15' }], land: [{ cc: 'ZA', what: 'new', n: '4', seen: '4' }, { cc: 'ZA', what: 'back', n: '8', seen: '8' }, { cc: 'TV', what: 'new', n: 2, seen: 2 }, { cc: 'NU', what: 'new', n: 1, seen: 1 }],
      city: [{ cc: 'ZA', city: 'Durban', n: 9, seen: 9 }, { cc: 'ZA', city: 'Alice', n: 2, seen: 2 }, { cc: 'ZA', city: '', n: 1, seen: 1 }, { cc: 'TV', city: 'Funafuti', n: 2, seen: 2 }],
      use: [{ cc: 'ZA', kind: 'fail', what: 'bible', n: 3 }, { cc: 'TV', kind: 'view', what: 'bible', n: 4 }, { cc: 'NU', kind: 'view', what: 'bible', n: 2 }, { cc: 'NU', kind: 'view', what: 'you', n: 1 }], crash: [], speed: [{ cc: 'TV', ms: 900 }, { cc: 'ZA', ms: 812.4 }] });
    expect(s.countries).toEqual([{ cc: 'ZA', visits: 10, fresh: 0 }, { cc: 'ZZ', visits: 0, fresh: 0 }]);
    expect(s.cities).toEqual([{ cc: 'ZA', city: 'Durban', visits: 5 }, { cc: 'ZA', city: '', visits: 0 }, { cc: 'ZZ', city: '', visits: 0 }]);
    // Three failures in South Africa are three somewhere in the world, and nothing under South Africa.
    expect(s.use).toEqual([{ cc: '*', kind: 'view', what: 'bible', n: 6 }, { cc: 'ZZ', kind: 'view', what: 'bible', n: 5 }, { cc: '*', kind: 'fail', what: 'bible', n: 3 }, { cc: '*', kind: 'view', what: 'you', n: 1 }]); expect(s.speed).toEqual([{ cc: 'ZA', ms: 812 }]);
    expect(JSON.stringify(s)).not.toMatch(/Funafuti|Alice|"TV"|"NU"/);
  });
  it('gives no small number back when two periods are set side by side', () => {
    const land = [{ cc: 'ZA', what: 'back', n: 50, seen: 50 }], cities = (durban: number, alice: number) => tidy({ ...none0, land, city: [{ cc: 'ZA', city: 'Durban', n: durban, seen: durban }, { cc: 'ZA', city: 'Alice', n: alice, seen: alice }] }).cities;
    expect(cities(6, 4)).toEqual([{ cc: 'ZA', city: 'Durban', visits: 5 }, { cc: 'ZA', city: '', visits: 0 }]); // 7 days
    expect(cities(9, 5)).toEqual([{ cc: 'ZA', city: 'Durban', visits: 5 }, { cc: 'ZA', city: 'Alice', visits: 5 }]); // 30 days
  });
  it('names a place by visits really kept, not by an estimate', () => {
    const s = tidy({ ...none0, land: [{ cc: 'ZA', what: 'new', n: 60, seen: 6 }, { cc: 'TV', what: 'new', n: 50, seen: 1 }], city: [{ cc: 'ZA', city: 'Alice', n: 10, seen: 1 }] });
    expect(s.countries.map((c) => c.cc)).toEqual(['ZA', 'ZZ']); expect(s.cities).toEqual([{ cc: 'ZA', city: '', visits: 10 }]);
  });
});
