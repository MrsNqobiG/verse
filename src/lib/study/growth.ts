// Progress that means something (STU-101, STU-110 to STU-114), kept kindly (STU-105, STU-120, STU-123, STU-124).
// The log stays on the phone and holds what was done, not how it compares with anyone.
import type { Day } from './plans';

export type Activity = { day: Day; at: number; ref: string; mins: number; kind: 'session' | 'reading' | 'cards' | 'map' | 'journal' | 'topic' | 'rest'; connections?: number; questions?: number; cards?: number; skill?: Skill };
export type Skill = 'grouping' | 'connecting' | 'mapping' | 'judging';
export const SKILLS: { id: Skill; name: string; how: string; needs: number }[] = [
  { id: 'grouping', name: 'Grouping', how: 'Put what belongs together, together.', needs: 0 }, { id: 'connecting', name: 'Connecting', how: 'Say how two things are linked, and why.', needs: 3 },
  { id: 'mapping', name: 'Mapping', how: 'Draw the whole passage on one page.', needs: 3 }, { id: 'judging', name: 'Judging', how: 'Decide what carries the rest.', needs: 3 },
];
/** STU-111: a skill opens after a few goes at the one before. Opening a later one early is always allowed; this only suggests. */
export function openSkills(log: Activity[]): Skill[] {
  const n = (s: Skill) => log.filter((a) => a.skill === s).length, out: Skill[] = ['grouping'];
  for (let i = 1; i < SKILLS.length; i++) { if (n(SKILLS[i - 1].id) < SKILLS[i].needs) break; out.push(SKILLS[i].id); }
  return out;
}
const day = (d: Day) => { const [y, m, k] = d.split('-').map(Number); return Date.UTC(y, m - 1, k) / 864e5; };
/** STU-113: something you used to practise and haven't for three weeks. */
export const refresher = (log: Activity[], today: Day): Skill | null => {
  let pick: Skill | null = null, oldest = 21;
  for (const s of SKILLS) { const last = log.filter((a) => a.skill === s.id).map((a) => day(a.day)); if (!last.length) continue; const gap = day(today) - Math.max(...last); if (gap >= oldest) { oldest = gap; pick = s.id; } }
  return pick;
};
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** STU-101: "Studied Romans 8 · 25 min · mapped 12 connections · 3 questions · 5 cards". */
export function logLine(a: Activity): string {
  if (a.kind === 'rest') return 'Rested';
  const verb = { session: 'Studied', reading: 'Read', cards: 'Practised cards from', map: 'Mapped', journal: 'Wrote about', topic: 'Explored' }[a.kind];
  return [`${verb} ${a.ref}`, a.mins >= 1 ? `${Math.round(a.mins)} min` : '', a.connections ? `mapped ${plural(a.connections, 'connection')}` : '', a.questions ? plural(a.questions, 'question') : '', a.cards ? plural(a.cards, 'card') : ''].filter(Boolean).join(' · ');
}
/** How many of the last days had something in them. Rest days count, and up to two quiet days a week are simply forgiven
 *  (STU-105 grace days, STU-124). It never says a streak broke. */
export function rhythm(log: Activity[], today: Day): { days: number; resting: boolean } {
  const have = new Set(log.map((a) => a.day)); let n = 0, grace: number[] = [];
  for (let i = 0; i < 3660; i++) {
    const d = new Date((day(today) - i) * 864e5).toISOString().slice(0, 10);
    if (have.has(d)) { n++; continue; }
    if (i === 0) continue; // today isn't over
    grace = grace.filter((g) => g > i - 7); if (grace.length >= 2) break; grace.push(i);
  }
  return { days: n, resting: log.some((a) => a.day === today && a.kind === 'rest') };
}
/** STU-123: hours every day for a week while check-ins are low. A suggestion to rest, once, never a warning. */
export function needsRest(log: Activity[], low: Day[], today: Day): boolean {
  const last = (n: number) => Array.from({ length: n }, (_, i) => new Date((day(today) - i) * 864e5).toISOString().slice(0, 10));
  const heavy = last(7).filter((d) => log.filter((a) => a.day === d && a.kind !== 'rest').reduce((s, a) => s + a.mins, 0) >= 120).length;
  return heavy >= 5 && last(7).filter((d) => low.includes(d)).length >= 2;
}
/** The days of the last week someone checked in Weary, Stretched or Restless on Today. Read on the phone, sent nowhere. */
export const LOW_MOODS = [2, 6, 7];
export const lowDays = (mood: (dateString: string) => unknown, now: Date): Day[] => Array.from({ length: 7 }, (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - i))
  .filter((d) => LOW_MOODS.includes(mood(d.toDateString()) as number)).map((d) => new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())).toISOString().slice(0, 10));
/** STU-114: real learning, counted. */
export function learned(log: Activity[], extra: { cardsKnown: number; maps: number; connections: number; chaptersRead: string[] }) {
  return { cardsKnown: extra.cardsKnown, maps: extra.maps, connections: extra.connections, books: new Set(extra.chaptersRead.map((c) => c.replace(/ \d+(:.*)?$/, ''))).size, sessions: log.filter((a) => a.kind === 'session').length };
}
/** STU-103: Your Year in the Word, from this phone's own log. */
export function yearRecap(log: Activity[], year: string) {
  const own = log.filter((a) => a.day.startsWith(year) && a.kind !== 'rest'), books = new Map<string, number>(), months = Array<number>(12).fill(0);
  for (const a of own) { const b = /^(.*?) \d/.exec(a.ref)?.[1] ?? a.ref; books.set(b, (books.get(b) ?? 0) + 1); months[Number(a.day.slice(5, 7)) - 1]++; }
  const top = [...books].sort((a, b) => b[1] - a[1]);
  return { days: new Set(own.map((a) => a.day)).size, books: books.size, topBook: top[0]?.[0] ?? null, connections: own.reduce((s, a) => s + (a.connections ?? 0), 0), questions: own.reduce((s, a) => s + (a.questions ?? 0), 0), rest: log.filter((a) => a.day.startsWith(year) && a.kind === 'rest').length, months };
}
/** The week a day falls in, as its Monday: weekly reflections are kept by this (STU-112). */
export const weekOf = (d: Day): Day => { const n = day(d), w = (new Date(n * 864e5).getUTCDay() + 6) % 7; return new Date((n - w) * 864e5).toISOString().slice(0, 10); };
export const REFLECT = ['What helped you study this week?', 'What will you try next?'] as const;
/** Keep the log small: two years, newest last. */
export const trim = (log: Activity[], today: Day) => log.filter((a) => day(today) - day(a.day) <= 740);
