import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { encode, readings } from './data';
import { daysOf, versesIn, words } from './plans';
import { howBuilt, inChapter, sprint, threadPlan, verseList, wayLabel, type Theme } from './themes';

const themes = JSON.parse(fs.readFileSync('public/data/study/themes.json', 'utf8')) as Theme[];

describe('theme plans', () => {
  it('every theme makes 7, 30 and 90 day plans with real readings and no empty day', () => {
    for (const t of themes) for (const days of [7, 30, 90]) for (const order of ['bible', 'time'] as const) {
      const p = sprint(t, { days, order });
      expect(p.days, t.id).toBeGreaterThan(0); expect(p.days).toBeLessThanOrEqual(days);
      expect(daysOf(p)).toHaveLength(p.days);
      for (const d of daysOf(p)) { expect(d.length, t.id).toBeGreaterThan(0); for (const c of d) { expect(words(c), t.id).toBeGreaterThan(0); if (c.from) expect(c.to!).toBeLessThanOrEqual(versesIn(c.book, c.chapter)); } }
    }
  }, 60_000); // 534 plans: a few seconds here, longer on a busy machine
  it('says how each plan was built and names its sources', () => {
    for (const t of themes) { const s = howBuilt(t); expect(s.length, t.id).toBeGreaterThan(0); expect(sprint(t, { days: 7, order: 'time' }).built).toContain('Theographic'); }
  });
  it('labels how a passage got in', () => { expect(wayLabel(3)).toBe('Named in the text'); expect(wayLabel(5)).toBe('The word is here'); expect(wayLabel(4)).toBe('In the index'); });
  it('finds a theme inside a chapter, across a chapter break too', () => {
    const t = { id: 'x', group: '', title: 'X', p: [[encode('Genesis', 1, 30), 2, encode('Genesis', 2, 3)], [encode('Genesis', 1, 4), 1]] } as Theme;
    expect(inChapter(t, 'Genesis', 1)).toEqual([4, 30, 31]); expect(inChapter(t, 'Genesis', 2)).toEqual([1, 2, 3]); expect(inChapter(t, 'Exodus', 1)).toEqual([]);
  });
  it('shortens verse lists', () => expect(verseList([3, 7, 8, 9, 12])).toBe('3, 7–9, 12'));
  it('turns a thread into one stop a day', () => {
    const p = threadPlan('Light', [encode('John', 1, 4), encode('Genesis', 1, 3), encode('John', 1, 4)]);
    expect(p.fixed).toEqual([[{ book: 'Genesis', chapter: 1, from: 1, to: 6 }], [{ book: 'John', chapter: 1, from: 1, to: 7 }]]);
  });
  it('reads a passage over a chapter break as two readings', () => {
    expect(readings(encode('Genesis', 1, 30), encode('Genesis', 2, 3), versesIn)).toEqual([{ book: 'Genesis', chapter: 1, from: 30, to: 31 }, { book: 'Genesis', chapter: 2, from: 1, to: 3 }]);
    expect(readings(encode('Psalms', 23, 1), encode('Psalms', 23, 6), versesIn)).toEqual([{ book: 'Psalms', chapter: 23 }]);
  });
});
