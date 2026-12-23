import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ownFiles } from './offlineStart';

describe('one visit is enough to work offline', () => {
  it('lists this site’s own files once, and nobody else’s', () => {
    expect(ownFiles([{ name: 'https://g.app/assets/a.js' }, { name: 'https://g.app/assets/a.js' }, { name: 'https://bible.helloao.org/api/x.json' }, { name: 'https://g.app/sw.js' }, { name: 'odd' }], 'https://g.app')).toEqual(['https://g.app/assets/a.js']);
  });
  it('the worker keeps what it is handed, skips what it has or can’t get, and ignores other sites', async () => {
    const on: Record<string, (e: unknown) => void> = {}, kept = new Map<string, unknown>([['https://g.app/had.js', 'old']]), asked: string[] = [];
    const caches = { open: async () => ({ match: async (u: string) => kept.get(u), put: async (u: string, r: unknown) => void kept.set(u, r) }) };
    const fetch = async (u: string) => { asked.push(u); if (u.endsWith('gone.js')) throw new Error('offline'); return { ok: !u.endsWith('missing.js') }; };
    new Function('self', 'caches', 'fetch', 'location', readFileSync('public/sw.js', 'utf8'))({ addEventListener: (n: string, f: (e: unknown) => void) => { on[n] = f; } }, caches, fetch, { origin: 'https://g.app' });
    let work: Promise<unknown> = Promise.resolve();
    on.message({ data: { keep: ['new.js', 'had.js', 'missing.js', 'gone.js'].map((f) => `https://g.app/${f}`).concat('https://other.site/x.js') }, waitUntil: (p: Promise<unknown>) => { work = p; } }); await work;
    expect([...kept.keys()]).toEqual(['https://g.app/had.js', 'https://g.app/new.js']); expect(kept.get('https://g.app/had.js')).toBe('old'); expect(asked).not.toContain('https://other.site/x.js');
    expect(() => on.message({ data: null, waitUntil: () => undefined })).not.toThrow();
  });
});
