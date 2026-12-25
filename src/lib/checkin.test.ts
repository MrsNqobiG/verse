import { describe, expect, it } from 'vitest';
import { asText, flip, hasOlder, heavyFortnight, put, tidy, week, ymd, type CheckIns } from './checkin';

const NOW = new Date(2026, 11, 25, 23, 30);
const back = (n: number) => ymd(new Date(2026, 11, 25 - n));
const days = (ns: number[], word = 'Weary'): CheckIns => Object.fromEntries(ns.map((n) => [back(n), { word }]));

describe('check-ins (CHK-)', () => {
  it('uses the day where the person is', () => { expect(ymd(new Date(2026, 0, 3, 0, 5))).toBe('2026-01-03'); });
  it('drops anything that is not one of our own words', () => {
    expect(tidy({ '2026-12-25': { word: 'Weary', energy: 'x', mind: ['Work', 'nope'], feelings: 'Low' }, bad: { word: 'Still' }, '2026-12-24': { word: '<b>' }, '2026-12-23': null })).toEqual({ '2026-12-25': { word: 'Weary', mind: ['Work'] } });
    for (const x of [null, 'x', 3, []]) expect(tidy(x)).toEqual({});
  });
  it('adds to a day, takes an answer off again, and lets an empty day go', () => {
    let a = put({}, back(0), { word: 'Still' }, NOW); a = put(a, back(0), { energy: 'Low' }, NOW);
    expect(a[back(0)]).toEqual({ word: 'Still', energy: 'Low' });
    a = put(a, back(0), { energy: undefined, word: undefined }, NOW); expect(a).toEqual({});
    expect(flip(flip([], 'Low'), 'Low')).toEqual([]);
  });
  it('lets go of days older than a year', () => { expect(Object.keys(put(days([366, 367]), back(0), { word: 'Still' }, NOW)).sort()).toEqual([back(366), back(0)]); });
  it('shows seven days, and knows if there is an earlier week', () => {
    expect(week({}, NOW).map((d) => d.day)).toEqual([0, 1, 2, 3, 4, 5, 6].map(back));
    expect(hasOlder(days([6]), NOW, 0)).toBe(false); expect(hasOlder(days([7]), NOW, 0)).toBe(true);
  });
  it('mentions two heavy weeks only when they were (CHK-012)', () => {
    expect(heavyFortnight(days([0, 2, 5, 7, 9, 12]), NOW)).toBe(true);
    expect(heavyFortnight(days([0, 1, 2, 3, 4, 5, 6]), NOW)).toBe(false); // one bad week
    expect(heavyFortnight(days([0, 6, 12]), NOW)).toBe(false); // too few to say
    expect(heavyFortnight({ ...days([0, 2, 5, 7, 9, 12]), [back(0)]: { word: 'Joyful' } }, NOW)).toBe(false); // today is better
    expect(heavyFortnight({ ...days([0, 2, 5, 7, 9, 12]), ...days([1, 3], 'Grateful') }, NOW)).toBe(false); // a mixed fortnight
    expect(heavyFortnight(Object.fromEntries([0, 2, 5, 7, 9, 12].map((n) => [back(n), { energy: 'Low', sleep: 'Badly' }])), NOW)).toBe(false); // tired isn't low
    expect(heavyFortnight({}, NOW)).toBe(false);
  });
  it('writes the history out in plain words, newest first', () => {
    expect(asText({ '2026-12-24': { word: 'Still' }, '2026-12-25': { word: 'Weary', feelings: ['Low'], sleep: 'Badly', mind: ['Work', 'Money'] } })).toBe('My check-ins\n\n2026-12-25\nWeary, Low\nSlept: badly\nOn your mind: work, money\n\n2026-12-24\nStill\n');
  });
});
