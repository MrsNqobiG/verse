import { describe, expect, it } from 'vitest';
import { applyFilters, badges, bestStreak, blend, byTab, castLots, closeness, countryOfDay, NO_FILTERS, postProblem, prayedLine, prayerNotices, streak, topLands, verseRef, type Post } from './wall';
import { dueReminders, gaps, nextSlots, slotId, slotStart } from './room';

const H = 36e5, NOW = Date.UTC(2026, 11, 20, 12);
const p = (id: string, over: Partial<Post> = {}): Post => ({ id, name: '', tag: 'Family', body: 'x', cc: '', region: '', city: '', church: '', at: NOW - H, prayed: 0, lands: {}, ...over });
const me = { cc: 'ZA', region: 'Gauteng', city: 'Soweto', church: 'Grace Church' };

describe('feed (CON-002, CON-003)', () => {
  it('ranks church, then city, region, country, world', () => {
    expect(closeness(p('a', { church: 'grace church ' }), me)).toBe(4);
    expect(closeness(p('a', { cc: 'ZA', city: 'soweto' }), me)).toBe(3);
    expect(closeness(p('a', { cc: 'ZA', region: 'Gauteng' }), me)).toBe(2);
    expect(closeness(p('a', { cc: 'ZA' }), me)).toBe(1);
    expect(closeness(p('a', { cc: 'KE', city: 'Soweto' }), me)).toBe(0);
  });
  it('does not match blank churches or places', () => {
    expect(closeness(p('a'), { cc: '', region: '', city: '', church: '' })).toBe(0);
  });
  it('blends nearby first but lets fresh world posts through after a day', () => {
    const near = p('near', { cc: 'ZA', city: 'Soweto', at: NOW - 30 * H });
    const world = p('world', { cc: 'BR', at: NOW });
    expect(blend([world, near], me, NOW).map((x) => x.id)).toEqual(['world', 'near']);
    expect(blend([world, { ...near, at: NOW - H }], me, NOW).map((x) => x.id)).toEqual(['near', 'world']);
  });
  it('Near Me falls back from city to region to country', () => {
    const list = [p('r', { cc: 'ZA', region: 'Gauteng', city: 'Pretoria' }), p('c', { cc: 'ZA', region: 'Western Cape' })];
    expect(byTab(list, 'near', me).map((x) => x.id)).toEqual(['r']);
    expect(byTab([list[1]], 'near', me).map((x) => x.id)).toEqual(['c']);
    expect(byTab(list, 'near', { ...me, cc: '' })).toEqual([]);
  });
  it('My Church shows only my church, and nothing without one', () => {
    const list = [p('g', { church: 'Grace Church' }), p('o', { church: 'Other' })];
    expect(byTab(list, 'church', me).map((x) => x.id)).toEqual(['g']);
    expect(byTab(list, 'church', { ...me, church: '' })).toEqual([]);
  });
  it('combines date, country, region and theme filters', () => {
    const list = [p('a', { cc: 'ZA', region: 'Gauteng', tag: 'Work' }), p('b', { cc: 'ZA', tag: 'Work', at: NOW - 10 * 864e5 }), p('c', { cc: 'KE', tag: 'Work' })];
    expect(applyFilters(list, { ...NO_FILTERS, cc: 'ZA', tag: 'Work' }, NOW).map((x) => x.id)).toEqual(['a', 'b']);
    expect(applyFilters(list, { ...NO_FILTERS, cc: 'ZA', since: 'week' }, NOW).map((x) => x.id)).toEqual(['a']);
    expect(applyFilters(list, { ...NO_FILTERS, region: 'gauteng' }, NOW).map((x) => x.id)).toEqual(['a']);
  });
});

describe('Cast Lots (CON-004)', () => {
  it('favours requests with fewer prayers', () => {
    const list = [p('none', { prayed: 0 }), p('lots', { prayed: 99 })];
    let r = 0; const seq = () => (r = (r + 0.137) % 1);
    const hits = Array.from({ length: 400 }, () => castLots(list, seq)!.id).filter((id) => id === 'none').length;
    expect(hits).toBeGreaterThan(380);
  });
  it('returns nothing from an empty wall', () => expect(castLots([])).toBeNull());
});

describe('prayed counts (CON-005)', () => {
  it('says how many and where, never who', () => {
    expect(prayedLine({ prayed: 31, lands: { ZA: 20, KE: 5, BR: 6 } }, true)).toBe('31 people in 3 countries prayed for you');
    expect(prayedLine({ prayed: 1, lands: {} })).toBe('1 person prayed');
    expect(prayedLine({ prayed: 0, lands: {} })).toBe('Be the first to pray');
  });
  it('lists the countries most first', () => expect(topLands({ ZA: 2, KE: 9, BR: 0 })).toEqual([['KE', 9], ['ZA', 2]]));
});

describe('Pray for the Nations (CON-009)', () => {
  it('only picks countries that have real open requests', () => {
    const list = [p('a', { cc: 'KE' }), p('b', { cc: 'BR', answered: NOW }), p('c', { cc: '' })];
    expect(countryOfDay(list, new Date(NOW))).toBe('KE');
    expect(countryOfDay([], new Date(NOW))).toBe('');
  });
  it('changes from day to day', () => {
    const list = [p('a', { cc: 'KE' }), p('b', { cc: 'BR' })];
    expect(countryOfDay(list, new Date(NOW))).not.toBe(countryOfDay(list, new Date(NOW + 864e5)));
  });
});

describe('posting checks (SAFE-003)', () => {
  it('refuses phone and bank numbers and empty posts', () => {
    expect(postProblem('call 082 555 1234')).toMatch(/numbers/);
    expect(postProblem('  ')).toBeTruthy();
    expect(postProblem('Pray for my exams on the 12th')).toBe('');
  });
  it('accepts only a reference with a verse', () => {
    expect(verseRef('jn 3 16')?.label).toBe('John 3:16');
    expect(verseRef('1 cor 13:4-7')?.label).toBe('1 Corinthians 13:4-7');
    expect(verseRef('Psalm 23')).toBeNull();
    expect(verseRef('be strong')).toBeNull();
  });
});

describe('private badges (CON-010)', () => {
  const day = (d: number) => NOW - d * 864e5;
  it('counts a streak ending today or yesterday', () => {
    expect(streak([{ at: day(0) }, { at: day(1) }, { at: day(2) }, { at: day(4) }], NOW)).toBe(3);
    expect(streak([{ at: day(1) }, { at: day(2) }], NOW)).toBe(2);
    expect(streak([{ at: day(3) }], NOW)).toBe(0);
  });
  it('finds the longest run', () => expect(bestStreak([0, 1, 2, 5, 6].map((d) => ({ at: day(d) })))).toBe(3));
  it('earns First to Pray and Answered Prayer Witness', () => {
    const b = badges([{ pid: 'a', at: NOW, cc: 'ZA', first: true }], 1, NOW);
    expect(b.find((x) => x.id === 'first')!.earned).toBe(true);
    expect(b.find((x) => x.id === 'witness')!.earned).toBe(true);
    expect(b.find((x) => x.id === 'streak7')!.earned).toBe(false);
  });
});

describe('notices (CON-060)', () => {
  it('reports only new prayers since last look', () => {
    const out = prayerNotices({ a: 2 }, [{ id: 'a', prayed: 5, body: 'Job interview' }, { id: 'b', prayed: 1, body: 'Exams' }, { id: 'c', prayed: 0, body: 'x' }]);
    expect(out.map((n) => n.title)).toEqual(['3 people just prayed for you', 'Someone just prayed for you']);
  });
});

describe('Prayer Room slots (CON-008)', () => {
  it('names hours in UTC and round-trips', () => {
    expect(slotId(NOW + 1234)).toBe('2026122012');
    expect(slotStart('2026122012')).toBe(NOW);
    expect(nextSlots(NOW + 60_000, 3)).toEqual(['2026122012', '2026122013', '2026122014']);
  });
  it('finds empty hours and reminders due', () => {
    expect(gaps(['a', 'b'], { a: 2 })).toEqual(['b']);
    expect(dueReminders(['2026122012', '2026122013'], [], NOW + 60_000)).toEqual(['2026122012']);
    expect(dueReminders(['2026122012'], ['2026122012'], NOW + 60_000)).toEqual([]);
  });
});
