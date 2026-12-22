// Theme plans (STU-060 to STU-063), threads (STU-046) and the theme lens for a longer plan (STU-061).
import { BOOKS } from '../bible';
import { chapterOf, readings, studyData } from './data';
import { DEFAULT_WPM, key, versesIn, words, type Chapter, type PlanDef } from './plans';
import { CHRONO } from './tables';

/** [first verse, how it got in, last verse]. Ways add up: 1 the word is there, 2 named in the text, 4 the topic index. */
export type Passage = [from: number, way: number, to?: number];
export type Theme = { id: string; group: string; title: string; blurb?: string; headsUp?: string; strongs?: string[]; kjv?: string[]; nave?: string[]; p: Passage[] };
export const loadThemes = () => studyData<Theme[]>('themes.json');
export const NAVE_SOURCE = "Topic index: Nave's Topical Dictionary (Orville J. Nave, public domain), from Brady Stephenson (2026), BibleData, https://doi.org/10.5281/zenodo.19539956, CC BY 4.0. Reshaped for this app.";
export const CHRONO_SOURCE = 'Time order: Theographic Bible Metadata, CC BY-SA 4.0.';

/** The "How this plan was built" note (STU-060), in plain words. */
export function howBuilt(t: Theme): string[] {
  const out: string[] = [], n = (w: number) => t.p.filter((p) => p[1] & w).length;
  if (t.strongs) out.push(`Word by word: every verse with ${t.strongs.length === 1 ? 'this original word' : 'these original words'} (${t.strongs.join(', ')}), counted from the Berean Standard Bible interlinear (public domain).`);
  if (t.kjv) out.push(`By the English: every verse where the King James Version says ${t.kjv.join(' or ')}.`);
  if (n(2)) out.push(`Named in the text: ${n(2)} ${n(2) === 1 ? 'passage' : 'passages'} chosen by us because the words are right there in the verse. Our pick is a draft until it's reviewed.`);
  if (t.nave) out.push(`Topic index: what Nave's Topical Dictionary lists under ${t.nave.join(', ')}. Passages marked "in the index" are there because Nave put them there.`);
  return out;
}
export const wayLabel = (way: number) => (way & 2 ? 'Named in the text' : way & 1 ? 'The word is here' : 'In the index');

const CANON: Chapter[] = BOOKS.flatMap(([book, n]) => Array.from({ length: n }, (_, i) => ({ book, chapter: i + 1 })));
const TIME = new Map(CHRONO.map((c, i) => [key(CANON[c]), i]));
const canonAt = new Map(CANON.map((c, i) => [key(c), i]));
const chapKey = (c: Chapter) => `${c.book} ${c.chapter}`;

type Spot = { c: Chapter; hits: number; named: boolean };
/** Every chapter a theme touches, with how many of its verses the theme reaches there. */
function spots(t: Theme): Spot[] {
  const by = new Map<string, { book: string; chapter: number; v: Set<number>; hits: number; named: boolean }>();
  for (const [a, way, z = a] of t.p) for (const r of readings(a, z, versesIn)) {
    const k = chapKey(r); const s = by.get(k) ?? { book: r.book, chapter: r.chapter, v: new Set<number>(), hits: 0, named: false };
    const last = versesIn(r.book, r.chapter);
    for (let v = r.from ?? 1; v <= (r.to ?? last); v++) s.v.add(v);
    s.hits += (way & 2 ? 6 : 0) + (way & 1 ? 2 : 0) + (way & 4 ? 1 : 0); s.named ||= !!(way & 2); by.set(k, s);
  }
  return [...by.values()].map((s) => {
    const last = versesIn(s.book, s.chapter), vs = [...s.v].sort((x, y) => x - y);
    // Read the passage in its setting: from a little before the first verse to a little after the last.
    const from = Math.max(1, vs[0] - 2), to = Math.min(last, vs[vs.length - 1] + 2);
    return { c: from === 1 && to === last ? { book: s.book, chapter: s.chapter } : { book: s.book, chapter: s.chapter, from, to }, hits: s.hits, named: s.named };
  });
}
export type SprintOptions = { days: number; order: 'bible' | 'time'; mins?: number; wpm?: number };
/** A theme sprint (STU-061): the chapters the theme leans on most, up to about `mins` a day, put in Bible or time order. */
export function sprint(t: Theme, o: SprintOptions): PlanDef {
  const wpm = o.wpm ?? DEFAULT_WPM, room = o.days * (o.mins ?? 12) * wpm;
  const all = spots(t), ranked = [...all].sort((a, b) => Number(b.named) - Number(a.named) || b.hits - a.hits || canonAt.get(chapKey(a.c))! - canonAt.get(chapKey(b.c))!);
  const pick: Spot[] = []; let used = 0;
  for (const s of ranked) { if (pick.length >= o.days && used + words(s.c) > room) continue; pick.push(s); used += words(s.c); }
  const rank = o.order === 'time' ? TIME : canonAt;
  const items = pick.map((s) => s.c).sort((a, b) => rank.get(chapKey(a))! - rank.get(chapKey(b))!);
  const days = Math.min(o.days, items.length), fixed: Chapter[][] = []; let i = 0, acc = 0;
  for (let d = 0; d < days; d++) {
    const day = [items[i]]; acc += words(items[i++]);
    while (items.length - i > days - d - 1 && acc + words(items[i]) / 2 <= (used * (d + 1)) / days) { day.push(items[i]); acc += words(items[i++]); }
    fixed.push(day);
  }
  while (i < items.length) fixed[fixed.length - 1].push(items[i++]);
  const left = all.length - pick.length;
  return {
    id: `theme-${t.id}-${o.days}-${o.order}`, kind: 'custom', title: `${t.title}: ${days} days`, blurb: '', items, days, fixed,
    built: [...howBuilt(t), left > 0 ? `This plan reads the ${pick.length} chapters the theme leans on most. ${left} more touch on it.` : `Every chapter the theme touches is in here: ${pick.length} of them.`,
      o.order === 'time' ? 'In time order, from the dates in Theographic Bible Metadata (CC BY-SA 4.0).' : 'In Bible order.'].join(' '),
  };
}
/** A plan through one connected thread (STU-046): the verses you followed, in Bible order, each with a little around it. */
export function threadPlan(title: string, verses: number[]): PlanDef {
  const uniq = [...new Set(verses)].sort((a, b) => a - b);
  const items = uniq.map((n) => { const [r] = readings(n, n, versesIn); const last = versesIn(r.book, r.chapter), v = r.from ?? 1; return { book: r.book, chapter: r.chapter, from: Math.max(1, v - 3), to: Math.min(last, v + 3) }; });
  return { id: `thread-${uniq.map((n) => n.toString(36)).join('-')}`, kind: 'custom', title, blurb: '', items, days: items.length, fixed: items.map((c) => [c]), built: 'A thread you followed through the cross references of OpenBible.info (CC BY 4.0). Each stop has a few verses around it for context.' };
}
/** Where a theme shows up in one chapter (STU-061 theme lens): the verses, or an empty list. */
export function inChapter(t: Theme, book: string, chapter: number): number[] {
  const i = BOOKS.findIndex(([b]) => b === book), k = i * 1000 + chapter, out = new Set<number>();
  for (const [a, , z = a] of t.p) if (chapterOf(a) <= k && chapterOf(z) >= k) for (let v = chapterOf(a) === k ? a % 1000 : 1; v <= (chapterOf(z) === k ? z % 1000 : versesIn(book, chapter)); v++) out.add(v);
  return [...out].sort((a, b) => a - b);
}
/** "3, 7–9, 12": verse numbers in short. */
export function verseList(v: number[]): string {
  const runs: [number, number][] = [];
  for (const n of v) { const l = runs[runs.length - 1]; if (l && n === l[1] + 1) l[1] = n; else runs.push([n, n]); }
  return runs.map(([a, z]) => (a === z ? `${a}` : `${a}–${z}`)).join(', ');
}
