// The data files Study ships with (public/data/study, built by scripts/data-study.mjs). Each is fetched once, when a
// screen first needs it.
import { BOOKS } from '../bible';
import type { Chapter } from './plans';

const mem = new Map<string, Promise<unknown>>();
export function studyData<T>(file: string): Promise<T> {
  if (!mem.has(file)) {
    const p = fetch(`${import.meta.env.BASE_URL}data/study/${file}`).then((r) => { if (!r.ok) throw new Error('missing'); return r.json(); });
    p.catch(() => mem.delete(file)); mem.set(file, p);
  }
  return mem.get(file) as Promise<T>;
}

// Verses travel as numbers: book (0 to 65) * 1,000,000 + chapter * 1,000 + verse, the same as the concordance.
const BOOK_IX = new Map(BOOKS.map(([b], i) => [b, i]));
export const encode = (book: string, chapter: number, verse = 0) => (BOOK_IX.get(book) ?? 0) * 1e6 + chapter * 1e3 + verse;
export const chapterOf = (n: number) => Math.floor(n / 1000);
/** One reading from a pair of verse numbers. A passage that crosses chapters becomes one reading per chapter. */
export function readings(a: number, z: number, versesIn: (book: string, chapter: number) => number): Chapter[] {
  const book = BOOKS[Math.floor(a / 1e6)][0], c1 = chapterOf(a) % 1000, c2 = chapterOf(z) % 1000, out: Chapter[] = [];
  for (let c = c1; c <= c2; c++) {
    const from = c === c1 ? a % 1000 : 1, last = versesIn(book, c), to = c === c2 ? z % 1000 : last;
    out.push(from <= 1 && to >= last ? { book, chapter: c } : { book, chapter: c, from: Math.max(1, from), to });
  }
  return out;
}

export type Headings = Record<string, Record<string, [number, string][]>>;
export const loadHeadings = () => studyData<Headings>('headings.json');
export const HEADINGS_SOURCE = 'Section headings: Berean Standard Bible (public domain).';

/** Book facts (STU-015, STU-041), adapted from Tyndale Open Study Notes. */
export type BookFacts = { purpose?: string; author?: string; date?: string; setting?: string };
export const loadBooks = () => studyData<Record<string, BookFacts>>('books.json');
// The wording Tyndale asks for on adapted work, with the licence.
export const BOOKS_SOURCE = 'Adapted from Tyndale Open Study Notes. The original work by Tyndale House Publishers is available for free at http://www.tyndaleopenresources.com. Shared under CC BY-SA 4.0.';
