// Character Study (STU-013) and comparing two people (STU-020). Who appears where, the family links and the events come
// from Theographic Bible Metadata; the way they're put side by side is worked out here, not written by hand.
import { decodeRef } from './original';
import { studyData } from './data';

export const PEOPLE_DATA_SOURCE = 'Who appears where, family and events: Theographic Bible Metadata, CC BY-SA 4.0. Reshaped for this app.';
type Rel = [id: string, name: string];
export type Character = { id: string; n: string; g: string; c: number; v: (number | [number, number])[]; f: Rel[]; m: Rel[]; s: Rel[]; w: Rel[]; k: Rel[]; e: [title: string, from: number, to: number][] };
export const loadCharacters = () => studyData<Character[]>('people.json');
export const findCharacters = (all: Character[], q: string) => { const s = q.trim().toLowerCase(); return s ? all.filter((p) => p.n.toLowerCase().includes(s)).sort((a, b) => Number(b.n.toLowerCase().startsWith(s)) - Number(a.n.toLowerCase().startsWith(s)) || b.c - a.c) : all; };

/** "Jacob (Israel)" reads as "Jacob" inside a sentence. */
export const shortName = (p: Pick<Character, 'n'>) => p.n.replace(/ \(.*$/, '');

/** Chapters where they're named most, for "key passages": ranked by count, shown in Bible order. */
export function keyChapters(p: Character, max = 8): { book: string; chapter: number; count: number; first: number }[] {
  const by = new Map<number, { n: number; first: number }>();
  for (const x of p.v) { const [a, z] = Array.isArray(x) ? x : [x, x]; const k = Math.floor(a / 1000), h = by.get(k); if (h) h.n += z - a + 1; else by.set(k, { n: z - a + 1, first: a }); }
  return [...by].sort((a, b) => b[1].n - a[1].n || a[0] - b[0]).slice(0, max).sort((a, b) => a[0] - b[0]).map(([, h]) => { const r = decodeRef(h.first); return { book: r.book, chapter: r.chapter, count: h.n, first: r.verse }; });
}
export const spread = (p: Character) => [...new Set(p.v.map((x) => decodeRef(Array.isArray(x) ? x[0] : x).book))];
export type Compared = { together: { book: string; chapter: number }[]; books: string[]; family: string[] };
/** What two people have in common, from the data only: shared chapters, shared books, and family ties. */
export function compare(a: Character, b: Character): Compared {
  const chaps = (p: Character) => new Set(p.v.map((x) => Math.floor((Array.isArray(x) ? x[0] : x) / 1000)));
  const A = chaps(a), B = chaps(b), books = spread(b);
  const he = b.g === 'M', ties: [keyof Pick<Character, 'f' | 'm' | 's' | 'w' | 'k'>, string][] = [['f', 'father'], ['m', 'mother'], ['s', he ? 'brother' : 'sister'], ['w', he ? 'husband' : 'wife'], ['k', he ? 'son' : 'daughter']];
  return {
    together: [...A].filter((k) => B.has(k)).sort((x, y) => x - y).map((k) => { const r = decodeRef(k * 1000 + 1); return { book: r.book, chapter: r.chapter }; }),
    books: spread(a).filter((x) => books.includes(x)),
    family: ties.filter(([k]) => a[k].some(([id]) => id === b.id)).map(([, how]) => `${shortName(b)} is ${shortName(a)}'s ${how}.`),
  };
}
