import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handle, points, tidy, type Env } from '../../../workers/usage/index';
import { allowed, crashOf, parseBatch, screenOf } from './events';
import { GAME_IDS } from './games';

const batch = (e: unknown[]) => JSON.stringify({ d: 'phone', i: 0, e });
describe('what may be counted (ARC-012)', () => {
  it('is the list and nothing else', () => {
    for (const e of [['view', 'today'], ['visit', 'new'], ['game', 'versle'], ['load', 'open', 900], ['fail', 'connect'], ['crash', 'TypeError@index-a1.js:1:20']]) expect(allowed(e), String(e)).toBe(true);
    for (const e of [['view', '/connect/partners?join=abc'], ['prayer', 'x'], ['mood', 'sad'], ['view', 'today', 5], ['game', 'my name'], ['crash', 'Error: Thabo is ill'], ['load', 'open', -1], ['view'], 'view']) expect(allowed(e), String(e)).toBe(false);
    expect(parseBatch(batch([['view', 'today'], ['note', 'secret']]))).toBeNull();
    expect(parseBatch(batch([]))).toBeNull(); expect(parseBatch('nope')).toBeNull();
    expect(parseBatch(batch(Array(26).fill(['view', 'today'])))).toBeNull();
  });
  it('never carries what someone typed: addresses lose their query, crashes lose their message', () => {
    expect(screenOf('/connect/play')).toBe('connect/play'); expect(screenOf('/connect/partners/join/abc')).toBe('other');
    const e = new TypeError('cannot read "please pray for Thabo"'); e.stack = 'TypeError: please pray for Thabo\n  at x (https://app.example/assets/index-Bk2.js:12:55)';
    expect(crashOf(e)).toBe('TypeError@index-Bk2.js:12:55'); expect(allowed(['crash', crashOf(e)])).toBe(true);
    expect(allowed(['crash', crashOf('a string')])).toBe(true);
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
  const go = async (consents: object, extra: Record<string, object> = {}) => {
    store.set('verse:consents', JSON.stringify(consents)); for (const [k, v] of Object.entries(extra)) store.set('verse:' + k, JSON.stringify(v));
    const S = await import('./send'); S.count('view', 'today'); S.count('crash', 'TypeError@a.js:1:1'); S.flush(); return sent.flatMap((s) => JSON.parse(s.body).e as string[][]).map((e) => e[0]);
  };
  it('sends nothing at all until someone says yes', async () => { expect(await go({})).toEqual([]); });
  it('keeps the two choices apart', async () => { expect(await go({ usage: true })).toEqual(['view']); });
  it('sends only crashes when only crashes were agreed to', async () => { expect(await go({ crashReports: true })).toEqual(['crash']); });
  it('sends nothing in discreet mode, whatever was agreed (DISC-001)', async () => { expect(await go({ usage: true, crashReports: true }, { 'connect-place': { discreet: true } })).toEqual([]); });
  it('drops what is waiting when someone changes their mind', async () => {
    store.set('verse:consents', '{"usage":true}'); const S = await import('./send'); S.count('view', 'today'); store.set('verse:consents', '{"usage":false}'); S.flush(); expect(sent).toEqual([]);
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
  it('folds small places away, so no number points at one person', () => {
    const s = tidy({ day: [{ day: '2026-12-22', n: '15' }], land: [{ cc: 'ZA', what: 'new', n: '4' }, { cc: 'ZA', what: 'back', n: '8' }, { cc: 'TV', what: 'new', n: 2 }, { cc: 'NU', what: 'new', n: 1 }],
      city: [{ cc: 'ZA', city: 'Durban', n: 9 }, { cc: 'ZA', city: 'Alice', n: 2 }, { cc: 'ZA', city: '', n: 1 }, { cc: 'TV', city: 'Funafuti', n: 2 }],
      use: [{ cc: 'TV', kind: 'view', what: 'bible', n: 2 }, { cc: 'NU', kind: 'view', what: 'bible', n: 1 }], crash: [], speed: [{ cc: 'TV', ms: 900 }, { cc: 'ZA', ms: 812.4 }] });
    expect(s.countries).toEqual([{ cc: 'ZA', visits: 12, fresh: 4 }, { cc: 'ZZ', visits: 3, fresh: 3 }]);
    expect(s.cities).toEqual([{ cc: 'ZA', city: 'Durban', visits: 9 }, { cc: 'ZA', city: '', visits: 3 }, { cc: 'ZZ', city: '', visits: 2 }]);
    expect(s.use).toEqual([{ cc: 'ZZ', kind: 'view', what: 'bible', n: 3 }]); expect(s.speed).toEqual([{ cc: 'ZA', ms: 812 }]);
    expect(JSON.stringify(s)).not.toMatch(/Funafuti|Alice|"TV"|"NU"/);
  });
});
