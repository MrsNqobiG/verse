import fs from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The loaders, against the real shipped files and small stand-ins for the Free Use Bible API.
let calls: string[] = [], down = false;
const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body, clone() { return this; } });
beforeEach(() => {
  vi.resetModules(); calls = []; down = false;
  vi.stubGlobal('fetch', vi.fn(async (u: string) => {
    calls.push(String(u)); if (down) throw new Error('offline');
    const m = /data\/study\/(.+)$/.exec(String(u)); if (m) return fs.existsSync(`public/data/study/${m[1]}`) ? ok(JSON.parse(fs.readFileSync(`public/data/study/${m[1]}`, 'utf8'))) : { ok: false, status: 404 };
    if (/history-globe\/LUK\/19\.json/.test(u)) return ok({ chapter: { places: [{ id: 'a', name: 'Jericho', featureType: 'city', latitude: 31.87, longitude: 35.44, verses: [1] }] } });
    if (/john-calvin\/LUK\/19\.json/.test(u)) return ok({ chapter: { content: [{ type: 'verse', number: 1, content: ['On verse one.'] }] } });
    return { ok: false, status: 404 };
  }));
});
afterEach(() => vi.unstubAllGlobals());

describe('study data', () => {
  it('fetches each file once, and tries again after a failure', async () => {
    const { studyData } = await import('./data');
    down = true; await expect(studyData('books.json')).rejects.toThrow(); down = false;
    await studyData('books.json'); await studyData('books.json'); expect(calls).toHaveLength(2);
    await expect(studyData('nope.json')).rejects.toThrow('missing');
  });
  it('loads every shipped file in the shape the screens expect', async () => {
    // One at a time: bible.ts and offlineBible.ts import each other, so loading these together can catch one half-ready.
    const d = await import('./data'), t = await import('./themes'), c = await import('./characters'), n = await import('./topics');
    expect(Object.keys(await d.loadBooks())).toHaveLength(66); expect((await d.loadHeadings()).Luke['19'][0][0]).toBe(1);
    expect((await t.loadThemes()).length).toBeGreaterThanOrEqual(60); expect((await c.loadCharacters()).some((p) => c.shortName(p) === 'Ruth')).toBe(true);
    expect((await n.loadTopicIndex()).length).toBeGreaterThan(5000); expect(await n.loadTopic('FAITH')).toContain('HEB'); expect(await n.loadTopic('NOT A TOPIC')).toBeNull();
  });
});
describe('places and readers', () => {
  it('returns the places in a chapter, and none where nothing is tagged', async () => {
    const { placesIn } = await import('./places');
    expect(await placesIn('Luke', 19)).toEqual([{ id: 'a', name: 'Jericho', kind: 'city', lat: 31.87, lon: 35.44, verses: [1] }]); expect(await placesIn('Philemon', 1)).toEqual([]);
  });
  it('says when it is offline instead of pretending there are no places', async () => { const { placesIn } = await import('./places'); down = true; await expect(placesIn('Luke', 19)).rejects.toThrow(); });
  it('finds what a reader wrote', async () => { const { reading } = await import('./readers'); expect(await reading('john-calvin', 'Luke', 19, 3)).toEqual({ from: 1, text: ['On verse one.'] }); });
});
