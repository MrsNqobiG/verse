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
    const caches = { open: async () => ({ match: async (u: string) => kept.get(u.replace('https://g.app', '')), put }) };
    const fetch = async (u: string) => { if (u === '/index.html') return page(2); if (!up && u.endsWith('.css')) throw new Error('offline'); return { ok: true }; };
    new Function('self', 'caches', 'fetch', 'location', readFileSync('public/sw.js', 'utf8'))({ addEventListener: (n: string, f: (e: unknown) => void) => { on[n] = f; } }, caches, fetch, { origin: 'https://g.app' });
    const visit = async () => { let work: Promise<unknown> = Promise.resolve(); on.message({ data: { keep: ['https://g.app/assets/app-2.js', 'https://g.app/assets/app-2.css'] }, waitUntil: (p: Promise<unknown>) => { work = p; } }); await work; return (kept.get('/index.html') as { n: number }).n; };
    up = false; expect(await visit()).toBe(1); up = true; expect(await visit()).toBe(2);
  });
  it('installing an update never swaps a start page that opens for one that can’t yet', async () => {
    const page = (n: number) => ({ ok: true, n, clone: () => ({ text: async () => `<script type="module" src="/assets/app-${n}.js"></script>` }) });
    const install = async (kept: Map<string, unknown>) => {
      const on: Record<string, (e: unknown) => void> = {}, get = async (u: string) => u === '/index.html' ? page(2) : { ok: true };
      const c = { match: async (u: string) => kept.get(u), put: async (u: string, r: unknown) => void kept.set(u, r), add: async (u: string) => void kept.set(u, await get(u)), addAll: async (us: string[]) => { for (const u of us) kept.set(u, await get(u)); } };
      new Function('self', 'caches', 'fetch', 'location', readFileSync('public/sw.js', 'utf8'))({ addEventListener: (n: string, f: (e: unknown) => void) => { on[n] = f; }, skipWaiting: () => undefined }, { open: async () => c }, get, { origin: 'https://g.app' });
      let work: Promise<unknown> = Promise.resolve(); on.install({ waitUntil: (p: Promise<unknown>) => { work = p; } }); await work;
      return (kept.get('/index.html') as { n: number }).n;
    };
    expect(await install(new Map<string, unknown>([['/index.html', page(1)], ['/assets/app-1.js', {}]]))).toBe(1);
    expect(await install(new Map<string, unknown>([['/index.html', page(1)], ['/assets/app-2.js', {}]]))).toBe(2);
    expect(await install(new Map())).toBe(2); // the first time, there's nothing to protect
  });
});

describe('a later visit hands over the new version’s files', () => {
  afterEach(() => vi.unstubAllGlobals());
  const start = (readyState: string) => {
    const said: unknown[] = [], waiting: (() => void)[] = [], taken: (() => void)[] = [];
    vi.stubGlobal('navigator', { serviceWorker: { controller: { postMessage: (m: unknown) => said.push(m) }, addEventListener: (n: string, f: () => void) => { expect(n).toBe('controllerchange'); taken.push(f); }, register: async () => undefined } });
    vi.stubGlobal('document', { readyState }); vi.stubGlobal('location', { origin: 'https://g.app' });
    vi.stubGlobal('window', { addEventListener: (n: string, f: () => void, o: unknown) => { expect([n, o]).toEqual(['load', { once: true }]); waiting.push(f); } });
    vi.stubGlobal('performance', { getEntriesByType: () => [{ name: 'https://g.app/assets/app-2.js' }] });
    startOffline(); return { said, waiting, taken };
  };
  const files = [{ keep: ['https://g.app/assets/app-2.js'] }];
  it('straight away when the page has finished loading', () => { const { said, waiting } = start('complete'); expect(said).toEqual(files); expect(waiting).toEqual([]); });
  it('and again when a new worker takes over, because the old one can’t move the start page', () => { const { said, taken } = start('complete'); expect(taken).toHaveLength(1); taken[0](); expect(said).toEqual([...files, ...files]); });
  it('and once it has, when it hasn’t', () => { const { said, waiting } = start('interactive'); expect(said).toEqual([]); expect(waiting).toHaveLength(1); waiting[0](); expect(said).toEqual(files); });
});
