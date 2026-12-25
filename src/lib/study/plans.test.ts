import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BOOKS } from '../bible';
import { NOTED, notesFor } from './passages';
import { pct, tickStep, yr } from './world';
import { KJV_WORDS } from './wordcounts';
import {
  STANDARD, CHALLENGES, split, daysOf, minutes, words, chaptersOf, dayLabel, schedule, status, catchUp, busyWeek,
  pause, resume, markRead, move, newUserPlan, buildPlan, daysFor, goalItems, endDate, addDays, migrateOld, key, type UserPlan,
  versesIn, packPlan, unpackPlan, formatOf, measuredPace, started, goalLabel, isRead, firstUnread, fmtMin, toDay, weekday, niceDate,
} from './plans';
import { sprint, threadPlan, type Theme } from './themes';

const T = '2027-01-04'; // a Monday
const plan = (id: string) => [...STANDARD, ...CHALLENGES].find((p) => p.id === id)!;

describe('word counts (STU-092)', () => {
  it('line up with the chapters', () => {
    expect(KJV_WORDS.length).toBe(BOOKS.reduce((n, [, c]) => n + c, 0));
    expect(words({ book: 'Psalms', chapter: 117 })).toBeLessThan(40);   // the shortest chapter
    expect(words({ book: 'Psalms', chapter: 119 })).toBeGreaterThan(2000); // the longest
    expect(words({ book: 'Revelation', chapter: 22 })).toBeGreaterThan(300);
    const total = KJV_WORDS.reduce((a, b) => a + b, 0);
    expect(total).toBeGreaterThan(770_000); expect(total).toBeLessThan(800_000); // spec: KJV ≈ 780,000
  });
});

describe('standard plans (STU-090)', () => {
  it("match the spec's daily times at a steady pace", () => {
    const avg = (id: string) => { const d = daysOf(plan(id)); return d.reduce((s, x) => s + minutes(x), 0) / d.length; };
    expect(avg('bible-year')).toBeGreaterThan(9); expect(avg('bible-year')).toBeLessThan(11.5);
    expect(avg('bible-6m')).toBeGreaterThan(18); expect(avg('bible-6m')).toBeLessThan(22);
    expect(avg('bible-3m')).toBeGreaterThan(38); expect(avg('bible-3m')).toBeLessThan(46);
    expect(avg('bible-30')).toBeGreaterThan(110); expect(avg('bible-30')).toBeLessThan(130);
  });
  it('cover every chapter once, in order, with no empty days', () => {
    for (const p of [...STANDARD, ...CHALLENGES]) {
      const d = daysOf(p);
      expect(d.length).toBe(p.days);
      expect(d.every((x) => x.length > 0)).toBe(true);
      expect(d.flat()).toEqual(p.items);
    }
  });
  it('label the speed plans as a big picture read-through', () => {
    expect(STANDARD.filter((p) => p.bigPicture).map((p) => p.id)).toEqual(['bible-3m', 'bible-30']);
  });
  it('split by words, so Psalm 119 is a day on its own in Psalms in a month', () => {
    expect(daysOf(plan('psalms-30')).find((d) => d.some((c) => c.chapter === 119))).toEqual([{ book: 'Psalms', chapter: 119 }]);
  });
  it('never leave a day empty when there are fewer chapters than days', () => {
    const d = split(chaptersOf('Mark'), 30);
    expect(d.length).toBe(16); expect(d.every((x) => x.length === 1)).toBe(true);
    expect(dayLabel(d[0])).toBe('Mark 1');
  });
});

describe('schedule', () => {
  const days = daysOf(plan('proverbs-31'));
  it('skips rest days', () => {
    const s = schedule(days.length, newUserPlan(T, [0])); // Sundays off
    expect(s[0]).toBe(T); expect(s[6]).toBe(addDays(T, 7)); // Sunday the 10th is skipped
  });
  it('shows a missed day as behind, never as a list, and catching up by moving the end date', () => {
    const up = newUserPlan(T);
    const later = addDays(T, 3);
    const st = status(days, up, later);
    expect(st.behind).toBe(3); expect(st.today).toEqual([3]);
    const moved = catchUp(days, up, later, 'move');
    const st2 = status(days, moved, later);
    expect(st2.behind).toBe(0); expect(st2.today).toEqual([0]);
    expect(st2.ends).toBe(addDays(st.ends!, 3));
  });
  it('spreads missed days over a week and keeps the end date', () => {
    const up = newUserPlan(T); const later = addDays(T, 3);
    const end = status(days, up, later).ends;
    const spread = catchUp(days, up, later, 'spread');
    const st = status(days, spread, later);
    expect(st.behind).toBe(0); expect(st.ends).toBe(end);
    const week = schedule(days.length, spread).filter((d) => d !== null && d >= later && d <= addDays(later, 6));
    expect(week.length).toBe(7 + 3); // a week of readings plus the three missed ones
  });
  it('a busy week halves the pace and moves the end date', () => {
    const up = newUserPlan(T);
    const busy = busyWeek(up, T);
    const s = schedule(days.length, busy);
    expect(s[0]).toBe(T); expect(s[1]).toBe(addDays(T, 2));
    expect(status(days, busy, T).ends! > status(days, up, T).ends!).toBe(true);
  });
  it('pausing hides the schedule; resuming starts again from the next unread day', () => {
    let up: UserPlan = markRead(days[0], newUserPlan(T));
    up = pause(up);
    expect(status(days, up, addDays(T, 20)).behind).toBe(0);
    up = resume(days, up, addDays(T, 20));
    expect(status(days, up, addDays(T, 20)).today).toEqual([1]);
  });
});

describe('build your own (STU-091)', () => {
  it('works out the number of days from minutes a day', () => {
    expect(daysFor(goalItems({ kind: 'bible' }), 10)).toBeGreaterThan(330);
    expect(daysFor(goalItems({ kind: 'bible' }), 10)).toBeLessThan(400);
    const p = buildPlan({ kind: 'books', from: 'Romans', to: 'Galatians' }, 15);
    expect(p.items[0]).toEqual({ book: 'Romans', chapter: 1 }); expect(p.items.at(-1)).toEqual({ book: 'Galatians', chapter: 6 });
    expect(p.title).toBe('Romans to Galatians');
  });
  it('a reversed range falls back to the first book', () => {
    expect(goalItems({ kind: 'books', from: 'John', to: 'Mark' }).every((c) => c.book === 'John')).toBe(true);
  });
  it('reordering keeps progress, because progress is kept per chapter', () => {
    const p = buildPlan({ kind: 'books', from: 'Romans' }, 5);
    let up = markRead(daysOf(p)[0], newUserPlan(T));
    up = move(p, up, 0, 2);
    const d = daysOf(p, up);
    expect(d[2]).toEqual(daysOf(p)[0]);
    expect(d[2].every((c) => up.read.includes(key(c)))).toBe(true);
  });
  it('gives an end date that respects rest days', () => {
    expect(endDate(5, [6, 0], T)).toBe(addDays(T, 4)); // Mon to Fri
    expect(endDate(6, [6, 0], T)).toBe(addDays(T, 7)); // the next Monday
  });
});

describe('moving old progress', () => {
  it('turns old day numbers into chapters', () => {
    const m = migrateOld({ 'proverbs-31': [0, 1], 'gospels-30': [0] }, T);
    expect(m['proverbs-31'].read).toEqual(['Proverbs 1', 'Proverbs 2']);
    expect(m['gospels-30']).toBeUndefined();
  });
});

describe('verse-range readings, challenges and shared plans', () => {
  const M = CHALLENGES.find((c) => c.id === 'mark-30')!;
  it('reads all of Mark once in 30 days, never stopping mid-story', () => {
    const seen = daysOf(M).flat().flatMap((c) => Array.from({ length: c.to! - c.from! + 1 }, (_, i) => `${c.chapter}:${c.from! + i}`));
    expect(daysOf(M)).toHaveLength(30); expect(new Set(seen).size).toBe(seen.length);
    expect(versesIn('John', 21)).toBe(25); for (const [b, c] of [['John', 22], ['John', 0], ['Genesis', 0], ['Revelation', 23], ['Jasher', 1]] as const) expect(versesIn(b, c), b).toBe(0);
    expect(seen).toHaveLength(Array.from({ length: 16 }, (_, i) => versesIn('Mark', i + 1)).reduce((a, b) => a + b, 0));
  });
  it('gives Lent 40 days, Advent 24 and a time-ordered Bible every chapter once', () => {
    expect(daysOf(CHALLENGES.find((c) => c.id === 'lent-40')!)).toHaveLength(40); expect(daysOf(CHALLENGES.find((c) => c.id === 'advent-24')!)).toHaveLength(24);
    const all = daysOf(STANDARD.find((c) => c.id === 'bible-chrono')!); expect(all).toHaveLength(365); expect(new Set(all.flat().map(key)).size).toBe(1189);
  });
  it('names ranges and mixed days plainly', () => {
    expect(key({ book: 'Mark', chapter: 1, from: 1, to: 8 })).toBe('Mark 1:1–8'); expect(dayLabel([{ book: 'Mark', chapter: 1, from: 1, to: 8 }, { book: 'Mark', chapter: 2, from: 1, to: 1 }])).toBe('Mark 1:1–8, 2:1');
    expect(dayLabel([{ book: 'Genesis', chapter: 1 }, { book: 'Psalms', chapter: 23 }])).toBe('Genesis 1, Psalm 23');
  });
  it('copies a plan through a link exactly, and refuses a broken or hostile one', () => {
    for (const p of [M, { ...CHALLENGES[1], format: 'mix' as const }, STANDARD.find((c) => c.id === 'bible-chrono')!]) { const q = unpackPlan(packPlan(p))!; expect(daysOf(q)).toEqual(daysOf(p)); expect(q.title).toBe(p.title); }
    const enc = (x: unknown) => Buffer.from(JSON.stringify(x)).toString('base64url');
    for (const bad of ['', '%%%', enc(null), enc({ t: 'x', d: 0, i: [[0, 1]] }), enc({ t: 'x', d: 1, i: [[5000, 1]] }), enc({ t: 'x', d: 1, i: [[0, 0, 1, 999]] }), enc({ t: 'x', d: 1, i: [[0, 1]], f: [2] }), enc({ t: 'x', d: 1, i: Array(9).fill([0, 1189]) })]) expect(unpackPlan(bad)).toBeNull();
    expect(unpackPlan(enc({ t: '<b>\u202eHi', d: 1, i: [[0, 1]] }))!.title).toBe('bHi');
  });
  it('takes turns reading and listening', () => { const p = { ...M, format: 'mix' as const }; expect([formatOf(p, 0), formatOf(p, 1), formatOf(M, 1)]).toEqual(['read', 'listen', 'read']); });
  it('learns a pace only from believable readings', () => {
    expect(measuredPace([{ words: 200, ms: 60_000 }])).toBeNull();
    expect(measuredPace([{ words: 200, ms: 60_000 }, { words: 210, ms: 60_000 }, { words: 190, ms: 60_000 }, { words: 900, ms: 2_000 }, { words: 200, ms: 3_600_000 }])).toBe(200);
  });
});

describe('starting and sharing safely', () => {
  it('never clears a plan that is already going', () => {
    const going = { a: { ...newUserPlan('2026-12-01'), read: ['Luke 1'] } };
    expect(started(going, 'a', '2026-12-22')).toBe(going); expect(started(going, 'b', '2026-12-22').b).toEqual(newUserPlan('2026-12-22')); expect(started(going, 'b', '2026-12-22').a.read).toEqual(['Luke 1']);
  });
  it('gives two different threads two different ids', () => { const v = (x: number) => threadPlan('T', [1_001_001, 2_002_002, x]).id; expect(v(3_003_003)).not.toBe(v(4_004_004)); expect(v(3_003_003)).toBe(v(3_003_003)); });
  it('keeps every shared link short enough to send, and it reads back the same', () => {
    const themes = JSON.parse(fs.readFileSync('public/data/study/themes.json', 'utf8')) as Theme[];
    const big = [...STANDARD, ...CHALLENGES, ...themes.map((t) => sprint(t, { days: 90, order: 'time' }))];
    for (const p of big) { const code = packPlan(p); expect(code.length, p.title).toBeLessThan(16_000); expect(daysOf(unpackPlan(code)!), p.title).toEqual(daysOf(p)); }
  }, 60_000);
});

describe('small helpers the screens lean on', () => {
  it('names a goal', () => {
    expect(goalLabel({ kind: 'bible' })).toBe('The whole Bible'); expect(goalLabel({ kind: 'nt' })).toBe('The New Testament');
    expect(goalLabel({ kind: 'books', from: 'Ruth', to: 'Ruth' })).toBe('Ruth'); expect(goalLabel({ kind: 'books', from: 'Ruth', to: 'Esther' })).toBe('Ruth to Esther');
  });
  it('knows which day is next', () => {
    const p = plan('bible-year'), days = daysOf(p), up = { ...newUserPlan(T), read: days[0].map(key) };
    expect(isRead(days[0])).toBe(false); expect(isRead(days[0], up)).toBe(true); expect(isRead(days[1], up)).toBe(false);
    expect(firstUnread(days, up)).toBe(1); expect(firstUnread(days, { ...up, read: days.flat().map(key) })).toBeNull();
  });
  it('writes times and dates the way people say them', () => {
    expect([0.4, 25, 90, 120].map(fmtMin)).toEqual(['under a minute', '25 min', '1.5 hours', '2 hours']);
    expect(toDay(new Date(2027, 0, 4, 23, 59))).toBe(T); expect(weekday(T)).toBe(1);
    expect(niceDate(T, T)).toBe('today'); expect(niceDate('2027-01-05', T)).toBe('tomorrow'); expect(niceDate('2027-03-09', T)).not.toMatch(/2027/); expect(niceDate('2028-03-09', T)).toMatch(/2028/);
  });
  it('places years on the timeline, never off the edge', () => {
    expect(yr(-586)).toBe('586 BC'); expect(yr(70)).toBe('AD 70'); expect(pct(-50, [-100, 0])).toBe(50); expect(pct(-900, [-100, 0])).toBe(0); expect(pct(900, [-100, 0])).toBe(100);
    expect(tickStep([0, 40])).toBe(10); expect(tickStep([-4000, 100])).toBe(1000);
  });
  it('finds the hand-written notes for a chapter, or none', () => { expect(notesFor(NOTED[0].book, NOTED[0].chapter)?.title).toBe(NOTED[0].title); expect(notesFor('Philemon', 99)).toBeUndefined(); });
  it('a long plan stays small enough to back up', () => {
    const themes = JSON.parse(fs.readFileSync('public/data/study/themes.json', 'utf8')) as Theme[];
    const size = Math.max(...themes.map((t) => JSON.stringify(sprint(t, { days: 90, order: 'time' })).length));
    expect(size).toBeLessThan(60_000);
  });
});
