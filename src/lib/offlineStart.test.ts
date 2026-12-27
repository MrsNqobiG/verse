import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ownFiles, startOffline } from './offlineStart';

describe('one visit is enough to work offline', () => {
  it('lists this site’s own files once, and nobody else’s', () => {
    expect(ownFiles([{ name: 'https://g.app/assets/a.js' }, { name: 'https://g.app/assets/a.js' }, { name: 'https://bible.helloao.org/api/x.json' }, { name: 'https://g.app/sw.js' }, { name: 'odd' }], 'https://g.app')).toEqual(['https://g.app/assets/a.js']);
  });
  it('the worker keeps what it is handed, skips what it has or can’t get, and ignores other sites', async () => {
    const on: Record<string, (e: unknown) => void> = {}, kept = new Map<string, unknown>([['https://g.app/had.js', 'old']]), asked: string[] = [];
    const caches = { open: async () => ({ match: async (u: string) => kept.get(u), put: async (u: string, r: unknown) => void kept.set(u, r) }) };
    const fetch = async (u: string) => { asked.push(u); if (u.endsWith('gone.js')) throw new Error('offline'); return { ok: !u.endsWith('missing.js') && !u.endsWith('index.html') }; };
    new Function('self', 'caches', 'fetch', 'location', readFileSync('public/sw.js', 'utf8'))({ addEventListener: (n: string, f: (e: unknown) => void) => { on[n] = f; } }, caches, fetch, { origin: 'https://g.app' });
    let work: Promise<unknown> = Promise.resolve();
    on.message({ data: { keep: ['new.js', 'had.js', 'missing.js', 'gone.js'].map((f) => `https://g.app/${f}`).concat('https://other.site/x.js') }, waitUntil: (p: Promise<unknown>) => { work = p; } }); await work;
    expect([...kept.keys()]).toEqual(['https://g.app/had.js', 'https://g.app/new.js']); expect(kept.get('https://g.app/had.js')).toBe('old'); expect(asked).not.toContain('https://other.site/x.js');
    expect(() => on.message({ data: null, waitUntil: () => undefined })).not.toThrow();
  });
  it('an old install opens the new version with no signal, but only once all of it is saved', async () => {
    const page = (n: number) => ({ ok: true, n, clone: () => ({ text: async () => `<script type="module" src="/assets/app-${n}.js"></script><link rel="stylesheet" href="/assets/app-${n}.css"><a href="https://x.org/">x</a>` }) });
    const on: Record<string, (e: unknown) => void> = {}, kept = new Map<string, unknown>([['/index.html', page(1)]]); let up = true;
    const put = async (u: string, r: unknown) => void kept.set(u.replace('https://g.app', ''), r);
    const caches = { open: async () => ({ match: async (u: string) => kept.get(u.replace('https://g.app', '')), put, delete: async (u: string) => kept.delete(u) }) };
    const fetch = async (u: string) => { if (u === '/index.html') return page(2); if (!up && u.endsWith('.css')) throw new Error('offline'); return { ok: true }; };
    new Function('self', 'caches', 'fetch', 'location', readFileSync('public/sw.js', 'utf8'))({ addEventListener: (n: string, f: (e: unknown) => void) => { on[n] = f; } }, caches, fetch, { origin: 'https://g.app' });
    const visit = async () => { let work: Promise<unknown> = Promise.resolve(); on.message({ data: { keep: ['https://g.app/assets/app-2.js', 'https://g.app/assets/app-2.css'] }, waitUntil: (p: Promise<unknown>) => { work = p; } }); await work; return (kept.get('/index.html') as { n: number }).n; };
    up = false; expect(await visit()).toBe(1); up = true; expect(await visit()).toBe(2);
  });
  it('installing an update never swaps a start page that opens for one that can’t yet', async () => {
    const page = (n: number) => ({ ok: true, n, clone: () => ({ text: async () => `<script type="module" src="/assets/app-${n}.js"></script>` }) });
    const install = async (kept: Map<string, unknown>, files = true) => {
      const on: Record<string, (e: unknown) => void> = {}, get = async (u: string) => u === '/index.html' ? page(2) : { ok: files || !u.startsWith('/assets') };
      const c = { match: async (u: string) => kept.get(u), put: async (u: string, r: unknown) => void kept.set(u, r), delete: async (u: string) => kept.delete(u), add: async (u: string) => void kept.set(u, await get(u)), addAll: async (us: string[]) => { for (const u of us) kept.set(u, await get(u)); } };
      new Function('self', 'caches', 'fetch', 'location', readFileSync('public/sw.js', 'utf8'))({ addEventListener: (n: string, f: (e: unknown) => void) => { on[n] = f; }, skipWaiting: () => undefined }, { open: async () => c }, get, { origin: 'https://g.app' });
      let work: Promise<unknown> = Promise.resolve(); on.install({ waitUntil: (p: Promise<unknown>) => { work = p; } }); await work;
      return (kept.get('/index.html') as { n: number }).n;
    };
    expect(await install(new Map<string, unknown>([['/index.html', page(1)], ['/assets/app-1.js', {}]]), false)).toBe(1);
    expect(await install(new Map<string, unknown>([['/index.html', page(1)], ['/assets/app-1.js', {}]]))).toBe(2); // it fetches what the new page starts from
    expect(await install(new Map<string, unknown>([['/index.html', page(1)], ['/assets/app-2.js', {}]]))).toBe(2);
    expect(await install(new Map())).toBe(2); // the first time, there's nothing to protect
  });
});

describe('when signal goes while a new version is being saved', () => {
  const page = (n: number) => ({ ok: true, n, clone: () => ({ text: async () => `<script type="module" src="/assets/app-${n}.js"></script>` }) });
  const worker = (kept: Map<string, unknown>, fetch: (u: string) => Promise<unknown>) => {
    const on: Record<string, (e: unknown) => void> = {}, key = (u: string) => u.replace('https://g.app', '');
    const c = { match: async (u: string) => kept.get(key(u)), put: async (u: string, r: unknown) => void kept.set(key(u), r), delete: async (u: string) => kept.delete(u) };
    new Function('self', 'caches', 'fetch', 'location', readFileSync('public/sw.js', 'utf8'))({ addEventListener: (n: string, f: (e: unknown) => void) => { on[n] = f; } }, { open: async () => c }, fetch, { origin: 'https://g.app' });
    return {
      visit: () => { let work: Promise<unknown> = Promise.resolve(); on.message({ data: { keep: [] }, waitUntil: (p: Promise<unknown>) => { work = p; } }); return work; },
      open: async () => { let page: Promise<unknown> = Promise.resolve(); on.fetch({ request: { method: 'GET', mode: 'navigate', url: 'https://g.app/help' }, respondWith: (p: Promise<unknown>) => { page = p; } }); return ((await page) as { n: number }).n; },
    };
  };
  it('opens the old one until the new one is all here, and then the new one, still with no signal', async () => {
    const kept = new Map<string, unknown>([['/index.html', page(1)], ['/assets/app-1.js', {}]]); let signal = true;
    const w = worker(kept, async (u) => { if (!signal) throw new Error('offline'); if (u === '/index.html') { signal = false; return page(2); } return { ok: true }; });
    await w.visit(); expect(await w.open()).toBe(1); // the page came, its files didn't
    kept.set('/assets/app-2.js', {}); expect(await w.open()).toBe(2); // the last file was already on its way
    await w.visit(); expect((kept.get('/index.html') as { n: number }).n).toBe(2);
  });
  it('a version that already opened with no signal is never lost to one that didn’t finish (SUP-009)', async () => {
    const kept = new Map<string, unknown>([['/index.html', page(1)], ['/assets/app-1.js', {}], ['/index.next.html', page(2)], ['/assets/app-2.js', {}]]); let signal = false;
    const w = worker(kept, async (u) => { if (!signal) throw new Error('offline'); if (u === '/index.html') { signal = false; return page(3); } return { ok: true }; });
    expect(await w.open()).toBe(2); signal = true;
    await w.visit(); expect(await w.open()).toBe(2); // the third came without its files
  });
  it('an old worker and a new one with no locks can’t bring an older page back either', async () => {
    const kept = new Map<string, unknown>([['/index.html', page(1)]]), dated = (n: number) => ({ ...page(n), headers: new Headers({ date: new Date(Date.UTC(2026, 11, 26, 12, n)).toUTCString() }) });
    let arrive = () => {}; const slow = new Promise<void>((r) => { arrive = r; });
    const old = worker(kept, async (u) => { if (u !== '/index.html') return { ok: true }; await slow; return dated(2); }), fresh = worker(kept, async (u) => (u === '/index.html' ? dated(3) : { ok: true }));
    const late = old.visit(); await fresh.visit(); arrive(); await late;
    expect((kept.get('/index.html') as { n: number }).n).toBe(3);
  });
  it.each([['the same time', { date: 'Sat, 26 Dec 2026 12:00:00 GMT' }], ['no time', {}]])('with no locks and %s on both, an older page that comes last does win, still opens, and goes at the next visit', async (_, headers) => {
    const stamped = (n: number) => ({ ...page(n), headers: new Headers(headers as Record<string, string>) }), kept = new Map<string, unknown>([['/index.html', page(1)]]);
    let arrive = () => {}; const slow = new Promise<void>((r) => { arrive = r; });
    const old = worker(kept, async (u) => { if (u !== '/index.html') return { ok: true }; await slow; return stamped(2); }), fresh = worker(kept, async (u) => (u === '/index.html' ? stamped(3) : { ok: true }));
    const offline = worker(kept, async () => { throw new Error('offline'); });
    const late = old.visit(); await fresh.visit(); expect(await offline.open()).toBe(3);
    arrive(); await late; expect(await offline.open()).toBe(2); // the gap decisions.md accepts
    await fresh.visit(); expect(await offline.open()).toBe(3);
  });
  it('one worker finishing never throws away a newer page another has just put by', async () => {
    const kept = new Map<string, unknown>([['/index.html', page(1)], ['/index.next.html', page(2)], ['/assets/app-2.js', {}]]), set = kept.set.bind(kept);
    kept.set = (k, v) => { if (k === '/index.html') set('/index.next.html', page(3)); return set(k, v); }; // the other worker, at the worst moment
    const w = worker(kept, async () => { throw new Error('offline'); }); await w.visit();
    expect(await w.open()).toBe(2); set('/assets/app-3.js', {}); expect(await w.open()).toBe(3); // its last file came
  });
  it('two at once can’t bring an older page back', async () => {
    const kept = new Map<string, unknown>([['/index.html', page(1)]]); let asked = 0;
    // The first to ask is given the older page, and gets it last.
    const w = worker(kept, async (u) => { if (u !== '/index.html') return { ok: true }; const n = ++asked; if (n === 1) await new Promise((r) => setTimeout(r, 40)); return page(n + 1); });
    await Promise.all([w.visit(), w.visit()]); expect(asked).toBe(2); expect((kept.get('/index.html') as { n: number }).n).toBe(3);
  });
  it('one that never answers, or breaks off, doesn’t stop the next', async () => {
    const kept = new Map<string, unknown>([['/index.html', page(1)]]); let bad = true;
    const w = worker(kept, async (u) => { if (bad) throw new Error('timed out'); return u === '/index.html' ? page(2) : { ok: true }; });
    await w.visit(); bad = false; await w.visit(); expect((kept.get('/index.html') as { n: number }).n).toBe(2);
  });
});

describe('a later visit hands over the new version’s files', () => {
  afterEach(() => vi.unstubAllGlobals());
  const start = (readyState: string) => {
    const said: unknown[] = [], waiting: (() => void)[] = [], taken: (() => void)[] = [], back: (() => void)[] = [];
    vi.stubGlobal('navigator', { serviceWorker: { controller: { postMessage: (m: unknown) => said.push(m) }, addEventListener: (n: string, f: () => void) => { expect(n).toBe('controllerchange'); taken.push(f); }, register: async () => undefined } });
    vi.stubGlobal('document', { readyState }); vi.stubGlobal('location', { origin: 'https://g.app' });
    vi.stubGlobal('window', { addEventListener: (n: string, f: () => void, o: unknown) => { if (n === 'online') { back.push(f); return; } expect([n, o]).toEqual(['load', { once: true }]); waiting.push(f); } });
    vi.stubGlobal('performance', { getEntriesByType: () => [{ name: 'https://g.app/assets/app-2.js' }] });
    startOffline(); return { said, waiting, taken, back };
  };
  const files = [{ keep: ['https://g.app/assets/app-2.js'] }];
  it('straight away when the page has finished loading', () => { const { said, waiting } = start('complete'); expect(said).toEqual(files); expect(waiting).toEqual([]); });
  it('and again when a new worker takes over, because the old one can’t move the start page', () => { const { said, taken } = start('complete'); expect(taken).toHaveLength(1); taken[0](); expect(said).toEqual([...files, ...files]); });
  it('and again when signal comes back', () => { const { said, back } = start('complete'); expect(back).toHaveLength(1); back[0](); expect(said).toEqual([...files, ...files]); });
  it('and once it has, when it hasn’t', () => { const { said, waiting } = start('interactive'); expect(said).toEqual([]); expect(waiting).toHaveLength(1); waiting[0](); expect(said).toEqual(files); });
});
