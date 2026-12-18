// Reading plans and the planner engine.
// STU-090 standard plans · STU-091 build your own · STU-092 time estimates · STU-097 missed days · STU-098 busy week.
// Data model per spec section 10: a Plan is ordered items plus estimates; a UserPlan is the person's schedule,
// progress and adjustments. Days are worked out from words, so a heavy chapter (Psalm 119) gets a day of its own
// and light ones are grouped. Progress is kept per chapter, so it survives reordering.
import { BOOKS } from '../bible';
import { KJV_WORDS } from './wordcounts';

export type Chapter = { book: string; chapter: number };
export type PlanDef = {
  id: string; title: string; blurb: string;
  kind: 'standard' | 'challenge' | 'custom';
  items: Chapter[]; days: number;
  /** STU-090: speed plans are labelled "big picture read-through". */
  bigPicture?: boolean;
};

const CH: Chapter[] = BOOKS.flatMap(([book, n]) => Array.from({ length: n }, (_, i) => ({ book, chapter: i + 1 })));
const START = new Map<string, number>();
CH.forEach((c, i) => { if (c.chapter === 1) START.set(c.book, i); });
export const key = (c: Chapter) => `${c.book} ${c.chapter}`;
export const words = (c: Chapter) => KJV_WORDS[(START.get(c.book) ?? 0) + c.chapter - 1] ?? 0;
export const chaptersOf = (from: string, to = from): Chapter[] => CH.slice(START.get(from), (START.get(to) ?? 0) + (BOOKS.find(([b]) => b === to)?.[1] ?? 0));

/** Split chapters into `days` days of near-equal reading, in order. No day is ever empty. */
export function split(list: Chapter[], days: number): Chapter[][] {
  const n = Math.max(1, Math.min(days, list.length));
  const total = list.reduce((s, c) => s + words(c), 0);
  const out: Chapter[][] = [];
  let i = 0, acc = 0;
  for (let d = 0; d < n; d++) {
    const left = n - d - 1;
    const target = (total * (d + 1)) / n;
    const day: Chapter[] = [list[i]]; acc += words(list[i]); i++;
    // keep adding while it brings the running total closer to this day's target, leaving a chapter for every day left
    while (i < list.length - left && Math.abs(acc + words(list[i]) - target) <= Math.abs(acc - target)) { day.push(list[i]); acc += words(list[i]); i++; }
    if (d === n - 1) while (i < list.length) { day.push(list[i]); acc += words(list[i]); i++; }
    out.push(day);
  }
  return out;
}

// STU-092. Reading speed in words a minute. 215 is what the spec's own estimates assume
// (KJV ≈ 780,000 words: a year at ~10 minutes a day).
export const PACES = [['Unhurried', 160], ['Steady', 215], ['Brisk', 270]] as const;
export const DEFAULT_WPM = 215;
export const minutes = (day: Chapter[], wpm = DEFAULT_WPM) => day.reduce((s, c) => s + words(c), 0) / wpm;
export const fmtMin = (m: number) => (m < 1 ? 'under a minute' : m < 90 ? `${Math.round(m)} min` : `${(Math.round(m / 6) / 10).toString()} hours`);

const WHOLE = chaptersOf('Genesis', 'Revelation');
export const STANDARD: PlanDef[] = [
  { id: 'bible-year', kind: 'standard', title: 'The Bible in a year', blurb: 'Genesis to Revelation at an easy pace.', items: WHOLE, days: 365 },
  { id: 'bible-6m', kind: 'standard', title: 'The Bible in 6 months', blurb: 'Genesis to Revelation, twice the pace of a year.', items: WHOLE, days: 182 },
  { id: 'bible-3m', kind: 'standard', title: 'The Bible in 3 months', blurb: 'Genesis to Revelation in one season.', items: WHOLE, days: 91, bigPicture: true },
  { id: 'bible-30', kind: 'standard', title: 'The Bible in 30 days', blurb: 'The whole story in one month.', items: WHOLE, days: 30, bigPicture: true },
  { id: 'proverbs-31', kind: 'standard', title: 'Proverbs a day', blurb: 'One chapter for each day of the month.', items: chaptersOf('Proverbs'), days: 31 },
];
// STU-103. "Mark in 30 days" needs verse-range readings (Mark has 16 chapters); it waits for those.
export const CHALLENGES: PlanDef[] = [
  { id: 'psalms-30', kind: 'challenge', title: 'Psalms in a month', blurb: 'All 150 psalms in 30 days.', items: chaptersOf('Psalms'), days: 30 },
];
export const BIG_PICTURE_NOTE = 'A big picture read-through: you see the whole story fast. Pair it with a slower study track, like one book at a time, to dig in.';

// ---------------------------------------------------------------- the person's plan (UserPlan)

export type Day = string; // YYYY-MM-DD, local
export type UserPlan = {
  start: Day;
  /** Weekdays off, 0 = Sunday. */
  rest: number[];
  /** Chapters read in this plan ("Genesis 1"). */
  read: string[];
  /** Custom order of days (STU-091 reorder/swap). */
  order?: number[];
  paused?: boolean;
  /** From `date` on, the schedule restarts at day `day` (after moving the end date, resuming or catching up). */
  anchor?: { date: Day; day: number };
  /** STU-097 spread: the next `count` reading days each carry a share of `extra` days. */
  spread?: { count: number; extra: number };
  /** STU-098: between these dates, a reading every other reading day. */
  busy?: { from: Day; to: Day };
};

const pad = (n: number) => String(n).padStart(2, '0');
export const toDay = (d: Date): Day => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromDay = (s: Day) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const addDays = (s: Day, n: number): Day => { const d = fromDay(s); d.setDate(d.getDate() + n); return toDay(d); };
export const weekday = (s: Day) => fromDay(s).getDay();

export const daysOf = (p: PlanDef, up?: UserPlan): Chapter[][] => {
  const base = split(p.items, p.days);
  return up?.order && up.order.length === base.length ? up.order.map((i) => base[i]) : base;
};
export const isRead = (day: Chapter[], up?: UserPlan) => !!up && day.every((c) => up.read.includes(key(c)));
export const firstUnread = (days: Chapter[][], up?: UserPlan) => { const i = days.findIndex((d) => !isRead(d, up)); return i < 0 ? null : i; };

/** The date each day falls on. Days before the anchor were scheduled earlier and are reported as null. */
export function schedule(days: number, up: UserPlan): (Day | null)[] {
  const out: (Day | null)[] = Array(days).fill(null);
  let date = up.anchor?.date ?? up.start, i = up.anchor?.day ?? 0, n = 0, busyFlip = false;
  const rest = up.rest.length >= 7 ? [] : up.rest;
  for (let guard = 0; i < days && guard < 5000; guard++, date = addDays(date, 1)) {
    if (rest.includes(weekday(date))) continue;
    if (up.busy && date >= up.busy.from && date <= up.busy.to) { busyFlip = !busyFlip; if (!busyFlip) continue; }
    let take = 1;
    if (up.spread && n < up.spread.count) take += Math.floor(((n + 1) * up.spread.extra) / up.spread.count) - Math.floor((n * up.spread.extra) / up.spread.count);
    for (let k = 0; k < take && i < days; k++) out[i++] = date;
    n++;
  }
  return out;
}

export type Status = { today: number[]; behind: number; next: number | null; ends: Day | null };
/** Where the person is today. `behind` counts unread days whose date has passed; it is never shown as a list. */
export function status(days: Chapter[][], up: UserPlan, today: Day): Status {
  const next = firstUnread(days, up);
  if (up.paused) return { today: [], behind: 0, next, ends: null };
  const when = schedule(days.length, up);
  const todayIx: number[] = []; let behind = 0;
  when.forEach((d, i) => {
    if (isRead(days[i], up)) return;
    if (d === null || d < today) behind++;
    else if (d === today) todayIx.push(i);
  });
  return { today: todayIx, behind, next, ends: when[when.length - 1] ?? null };
}

/** STU-097: pick up missed readings. 'spread' shares them over the next week of reading days and keeps the
 *  end date; 'move' starts again from today and moves the end date out. */
export function catchUp(days: Chapter[][], up: UserPlan, today: Day, how: 'spread' | 'move'): UserPlan {
  const from = firstUnread(days, up) ?? 0;
  const { behind } = status(days, up, today);
  return { ...up, anchor: { date: today, day: from }, spread: how === 'spread' && behind > 0 ? { count: 7, extra: behind } : undefined };
}
/** STU-098: a lighter week from today: a reading every other reading day; the end date moves out. */
export const busyWeek = (up: UserPlan, today: Day): UserPlan => ({ ...up, busy: { from: today, to: addDays(today, 6) } });
export const pause = (up: UserPlan): UserPlan => ({ ...up, paused: true });
export const resume = (days: Chapter[][], up: UserPlan, today: Day): UserPlan => ({ ...up, paused: false, spread: undefined, anchor: { date: today, day: firstUnread(days, up) ?? 0 } });
export const markRead = (day: Chapter[], up: UserPlan, read = true): UserPlan => {
  const ks = day.map(key);
  return { ...up, read: read ? [...new Set([...up.read, ...ks])] : up.read.filter((k) => !ks.includes(k)) };
};
/** Move a day earlier or later (tap alternative to dragging, ACC-006). */
export function move(p: PlanDef, up: UserPlan, from: number, to: number): UserPlan {
  const order = up.order?.length === p.days ? [...up.order] : split(p.items, p.days).map((_, i) => i);
  if (to < 0 || to >= order.length) return up;
  const [x] = order.splice(from, 1); order.splice(to, 0, x);
  return { ...up, order };
}
export const newUserPlan = (today: Day, rest: number[] = []): UserPlan => ({ start: today, rest, read: [] });

// ---------------------------------------------------------------- build your own (STU-091)

export type Goal = { kind: 'bible' | 'ot' | 'nt' | 'books'; from?: string; to?: string };
export const goalItems = (g: Goal): Chapter[] =>
  g.kind === 'bible' ? WHOLE : g.kind === 'ot' ? chaptersOf('Genesis', 'Malachi') : g.kind === 'nt' ? chaptersOf('Matthew', 'Revelation')
    : chaptersOf(g.from ?? 'Genesis', g.to && (START.get(g.to) ?? 0) >= (START.get(g.from ?? 'Genesis') ?? 0) ? g.to : g.from ?? 'Genesis');
export const goalLabel = (g: Goal) =>
  g.kind === 'bible' ? 'The whole Bible' : g.kind === 'ot' ? 'The Old Testament' : g.kind === 'nt' ? 'The New Testament'
    : !g.to || g.to === g.from ? g.from ?? 'Genesis' : `${g.from} to ${g.to}`;
/** How many reading days a goal takes at `mins` a day. */
export const daysFor = (items: Chapter[], mins: number, wpm = DEFAULT_WPM) =>
  Math.max(1, Math.min(items.length, Math.round(items.reduce((s, c) => s + words(c), 0) / (mins * wpm))));
export function buildPlan(g: Goal, mins: number, wpm = DEFAULT_WPM, title?: string): PlanDef {
  const items = goalItems(g);
  return { id: `mine-${Date.now().toString(36)}`, kind: 'custom', title: title?.trim() || goalLabel(g), blurb: `About ${mins} minutes a reading day.`, items, days: daysFor(items, mins, wpm) };
}
/** The date a plan would end if started today with these rest days. */
export const endDate = (days: number, rest: number[], today: Day) => schedule(days, newUserPlan(today, rest))[days - 1] ?? today;

// ---------------------------------------------------------------- labels

export const dayLabel = (day: Chapter[]) => {
  if (!day.length) return '';
  const a = day[0], z = day[day.length - 1];
  const name = (b: string, one: boolean) => (b === 'Psalms' && one ? 'Psalm' : b);
  return a.book === z.book ? (a.chapter === z.chapter ? `${name(a.book, true)} ${a.chapter}` : `${a.book} ${a.chapter}–${z.chapter}`) : `${a.book} ${a.chapter} – ${z.book} ${z.chapter}`;
};
export const niceDate = (s: Day, today: Day) =>
  s === today ? 'today' : s === addDays(today, 1) ? 'tomorrow' : fromDay(s).toLocaleDateString('en-ZA', { day: 'numeric', month: 'long', ...(s.slice(0, 4) !== today.slice(0, 4) ? { year: 'numeric' } : {}) });
export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** One-time move from the first version, which kept day numbers under the key "plans". */
export function migrateOld(old: Record<string, number[]> | undefined, today: Day): Record<string, UserPlan> {
  const out: Record<string, UserPlan> = {};
  const oldSplit = (list: Chapter[], n: number) => Array.from({ length: n }, (_, d) => list.slice(Math.round((d * list.length) / n), Math.round(((d + 1) * list.length) / n)));
  const kept: [string, Chapter[], number][] = [['bible-year', WHOLE, 365], ['proverbs-31', chaptersOf('Proverbs'), 31], ['psalms-30', chaptersOf('Psalms'), 30]];
  for (const [id, items, n] of kept) {
    const done = old?.[id];
    if (!done?.length) continue;
    const days = oldSplit(items, n);
    out[id] = { ...newUserPlan(today), read: done.flatMap((d) => (days[d] ?? []).map(key)) };
  }
  return out;
}
