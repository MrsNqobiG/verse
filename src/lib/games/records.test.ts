import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as R from './records';

let m: Map<string, string>, full = false, heard: string[], done: { computer?: boolean }[];
beforeEach(() => {
  m = new Map(); full = false; heard = []; done = [];
  vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { if (full) throw new Error('full'); m.set(k, v); }, removeItem: (k: string) => void m.delete(k) });
  vi.stubGlobal('CustomEvent', class { detail: string; constructor(public type: string, i: { detail: string }) { this.detail = i.detail; } });
  vi.stubGlobal('window', { dispatchEvent: (e: { type: string; detail: unknown }) => (e.type === 'verse-store' ? heard.push(e.detail as string) : e.type === 'verse-game-done' && done.push(e.detail as { computer?: boolean })) });
});

describe('game records', () => {
  it('starts clean again after an erase', () => {
    R.recordGame('snap', ['Ana'], ['Ben']); R.markDaily('versle', '2026-12-20');
    m.clear();
    expect(R.readRecords()).toMatchObject({ badges: [], points: 0, back: 'linen' }); expect(R.totalPlays()).toBe(0); expect(Object.keys(R.readRecords().wins)).toEqual([]);
  });
  it('counts wins as numbers for any nickname', () => {
    R.recordGame('snap', ['constructor'], ['__proto__']); R.recordGame('snap', ['__proto__'], ['constructor']);
    expect(R.readRecords().wins['constructor']).toBe(1); expect(R.readRecords().wins['__proto__']).toBe(1);
  });
  it('keeps rivalries whichever way round the names are, and a tie counts for neither', () => {
    R.recordGame('snap', ['Ben'], ['Ana']); R.recordGame('snap', ['Ben'], ['Ana']); R.recordGame('snap', ['Ana'], ['Ben']);
    expect(R.rivalry('snap', 'Snap', 'Ana', 'Ben')).toBe('Ben leads 2–1 in Snap.'); expect(R.rivalry('snap', 'Snap', 'Ben', 'Ana')).toBe('Ben leads 2–1 in Snap.');
    R.recordGame('snap', ['Ana', 'Ben'], ['Cat']);
    expect(R.rivalry('snap', 'Snap', 'Ana', 'Ben')).toBe('Ben leads 2–1 in Snap.'); expect(R.rivalry('snap', 'Snap', 'Ana', 'Cat')).toBe('Ana leads 1–0 in Snap.');
    R.recordGame('snap', ['Ana'], ['Ben']); expect(R.rivalry('snap', 'Snap', 'Ana', 'Ben')).toBe('Ana and Ben are level at 2–2 in Snap.');
    expect(R.rivalry('pairs', 'Pairs', 'Ana', 'Ben')).toBeNull();
  });
  it('gives each badge once, when it is reached', () => {
    expect(R.recordGame('a', ['']).newBadges).toEqual(['first']); expect(R.recordGame('a', ['']).newBadges).toEqual([]);
    for (const g of ['b', 'c', 'd']) R.recordGame(g, ['']);
    expect(R.recordGame('e', ['']).newBadges).toEqual(['allrounder']);
    for (let i = 0; i < 2; i++) R.recordGame('a', ['']);
    expect(R.recordGame('a', ['']).newBadges).toEqual([]); expect(R.recordGame('a', ['']).newBadges).toEqual(['ten']);
  });
  it('counts a daily game once a day, towards plays and badges too', () => {
    expect(R.markDaily('versle', '2026-12-18')).toBe(1); expect(R.markDaily('versle', '2026-12-18')).toBe(1);
    expect(R.totalPlays()).toBe(1); expect(R.readRecords().badges).toContain('first');
    R.markDaily('versle', '2026-12-19'); expect(R.markDaily('versle', '2026-12-20')).toBe(3); expect(R.readRecords().badges).toContain('streak3');
    for (const d of [21, 22, 23]) R.markDaily('versle', `2026-12-${d}`);
    expect(R.readRecords().badges).not.toContain('streak7'); expect(R.markDaily('versle', '2026-12-24')).toBe(7); expect(R.readRecords().badges).toContain('streak7');
  });
  it('a streak breaks on a missed day and crosses months, wherever the phone is', () => {
    const zone = process.env.TZ;
    for (const tz of ['UTC', 'Pacific/Kiritimati', 'Pacific/Auckland', 'America/New_York']) {
      process.env.TZ = tz;
      expect(R.streak(['2026-02-28', '2026-03-01', '2026-03-02'], '2026-03-02'), tz).toBe(3);
      expect(R.streak(['2026-12-18', '2026-12-20'], '2026-12-20'), tz).toBe(1); expect(R.streak(['2026-12-19'], '2026-12-20'), tz).toBe(0);
    }
    if (zone === undefined) delete process.env.TZ; else process.env.TZ = zone;
  });
  it('opens card backs by games played and by month', () => {
    const ids = (month: number) => R.unlocked(R.readRecords(), new Date(2026, month, 5)).map((c) => c.id);
    expect(ids(1)).toEqual(['linen']); for (let i = 0; i < 3; i++) R.recordGame('a', ['']);
    expect(ids(1)).toEqual(['linen', 'purple']); expect(ids(11)).toContain('christmas');
    expect(R.setBack('purple')).toBe(true); expect(R.backCss()).toBe(R.COSMETICS[1].css);
    R.setBack('gone'); expect(R.backCss()).toBe(R.COSMETICS[0].css);
  });
  it('tells the arena once for each saved game, and says when it was the computer', () => {
    R.recordGame('snap', ['Ana'], ['Ben']); expect(done).toEqual([{ computer: false }]);
    R.recordGame('snap', ['You'], ['Barnabas'], undefined, true); expect(done[1]).toEqual({ computer: true });
    R.markDaily('versle', '2026-12-18'); R.markDaily('versle', '2026-12-18'); expect(done).toHaveLength(3);
    full = true; R.recordGame('snap', ['Ana'], ['Ben']); R.markDaily('versle', '2026-12-19'); expect(done).toHaveLength(3);
    full = false; R.recordGame('trivia', ['Ana'], ['Ben']); expect(done[3]).toEqual({ computer: true }); // you can write your own questions there, so it never earns board points
  });
  it('adds points and a badge', () => { expect(R.addPoints(5, 'storyteller')).toBe(true); R.addPoints(5, 'storyteller'); expect(R.readRecords()).toMatchObject({ points: 10, badges: ['storyteller'] }); });
  it('promises nothing the phone could not store', () => {
    full = true;
    expect(R.recordGame('a', ['Ana'], ['Ben'])).toMatchObject({ saved: false, newBadges: [] }); expect(R.markDaily('versle', '2026-12-20')).toBe(0); expect(R.addPoints(5)).toBe(false); expect(R.setBack('night')).toBe(false);
    expect(m.size).toBe(0); expect(heard).toEqual([]);
  });
  it("keeps other people's names out of the record that is backed up, moving old ones across", () => {
    m.set('verse:games:records', '{"plays":{"snap":1},"wins":{"Ben":1},"h2h":{"snap|Ana|Ben":[0,1]}}');
    expect(R.readRecords().wins.Ben).toBe(1);
    R.recordGame('snap', ['Ben'], ['Ana']);
    expect(m.get('verse:games:records')).not.toContain('Ben'); expect(JSON.parse(m.get('verse:games:people')!).wins).toEqual({ Ben: 2 }); expect(heard).toEqual(['games:records']);
  });
});
