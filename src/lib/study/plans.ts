// Reading plans (STU-011). Each day is a list of chapters; every chapter opens in Study with the same lenses.
// Plans move forward when you read, never by the calendar: no streaks, no "you're behind" (humane-progress research, 2026-12-16).
import { BOOKS } from '../bible';

export type Chapter = { book: string; chapter: number };
export type Plan = { id: string; title: string; blurb: string; days: Chapter[][] };

const chaptersOf = (from: string, to: string): Chapter[] => {
  const a = BOOKS.findIndex(([b]) => b === from), z = BOOKS.findIndex(([b]) => b === to);
  return BOOKS.slice(a, z + 1).flatMap(([book, n]) => Array.from({ length: n }, (_, i) => ({ book, chapter: i + 1 })));
};
/** Split chapters into `days` near-equal days, in order. */
export const split = (list: Chapter[], days: number): Chapter[][] =>
  Array.from({ length: days }, (_, d) => list.slice(Math.round((d * list.length) / days), Math.round(((d + 1) * list.length) / days)));

export const PLANS: Plan[] = [
  { id: 'bible-year', title: 'The whole Bible in a year', blurb: 'Genesis to Revelation, straight through. Three or four chapters a day.', days: split(chaptersOf('Genesis', 'Revelation'), 365) },
  { id: 'nt-90', title: 'New Testament in 90 days', blurb: 'Matthew to Revelation in about three months.', days: split(chaptersOf('Matthew', 'Revelation'), 90) },
  { id: 'gospels-30', title: 'The four Gospels in 30 days', blurb: 'The life of Jesus four times over, three chapters a day.', days: split(chaptersOf('Matthew', 'John'), 30) },
  { id: 'proverbs-31', title: 'Proverbs a day', blurb: 'One chapter for each day of the month.', days: split(chaptersOf('Proverbs', 'Proverbs'), 31) },
  { id: 'psalms-30', title: 'Psalms in a month', blurb: 'Five psalms a day for thirty days.', days: split(chaptersOf('Psalms', 'Psalms'), 30) },
  { id: 'genesis-50', title: 'Genesis, one family at a time', blurb: 'Fifty days through the families of Genesis, one chapter a day.', days: split(chaptersOf('Genesis', 'Genesis'), 50) },
];
export const planById = (id: string | null) => PLANS.find((p) => p.id === id);
export const dayLabel = (day: Chapter[]) => {
  if (!day.length) return '';
  const a = day[0], z = day[day.length - 1];
  return a.book === z.book ? (a.chapter === z.chapter ? `${a.book} ${a.chapter}` : `${a.book} ${a.chapter}–${z.chapter}`) : `${a.book} ${a.chapter} – ${z.book} ${z.chapter}`;
};
/** The next unread day, or null when the plan is finished. */
export const nextDay = (plan: Plan, done: number[]) => { const i = plan.days.findIndex((_, d) => !done.includes(d)); return i < 0 ? null : i; };
