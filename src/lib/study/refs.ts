// Reference lists such as "Genesis 3:1–6, 3:13; Luke 22:31–34" and "Genesis 29:18–30:2", used across Study.
import { BOOKS } from '../bible';

/** A passage inside one book. Whole chapters have no verses. */
export type Range = { book: string; c1: number; v1?: number; c2: number; v2?: number };
const NAMES = BOOKS.map(([b]) => b);
const chaptersIn = (book: string) => BOOKS.find(([b]) => b === book)?.[1] ?? 0;

/** Every passage in a list, in order. Throws nothing: a part it can't read is left out, so tests compare counts. */
export function parseRanges(list: string): Range[] {
  const out: Range[] = [];
  let book = '', chapter = 0;
  for (const semi of list.split(';')) for (const raw of semi.split(',')) {
    let s = raw.trim().replace(/[–—]/g, '-');
    const named = NAMES.find((n) => s.startsWith(n + ' ')) ?? (s.startsWith('Psalm ') ? 'Psalms' : undefined);
    if (named) { book = named; chapter = 0; s = s.slice(s.startsWith('Psalm ') ? 6 : named.length + 1); }
    if (!book) continue;
    const m = /^(?:(\d+):)?(\d+)(?:-(?:(\d+):)?(\d+))?$/.exec(s);
    if (!m) continue;
    const [, c, a, c2, b] = m;
    if (c) { chapter = Number(c); out.push({ book, c1: chapter, v1: Number(a), c2: c2 ? Number(c2) : chapter, v2: b ? Number(b) : Number(a) }); if (c2) chapter = Number(c2); }
    else if (chapter) out.push({ book, c1: chapter, v1: Number(a), c2: c2 ? Number(c2) : chapter, v2: b ? Number(b) : Number(a) });
    else out.push({ book, c1: Number(a), c2: b ? Number(b) : Number(a) });
  }
  return out.filter((r) => r.c1 >= 1 && r.c2 >= r.c1 && r.c2 <= chaptersIn(r.book));
}
/** How many separate passages a list claims to hold. */
export const countRanges = (list: string) => list.split(/[;,]/).filter((s) => s.trim()).length;

export function rangeLabel(r: Range): string {
  const b = r.book === 'Psalms' ? (r.c1 === r.c2 ? 'Psalm' : 'Psalms') : r.book;
  if (r.v1 === undefined) return `${b} ${r.c1}${r.c2 !== r.c1 ? `–${r.c2}` : ''}`;
  if (r.c1 !== r.c2) return `${b} ${r.c1}:${r.v1}–${r.c2}:${r.v2}`;
  return `${b} ${r.c1}:${r.v1}${r.v2 && r.v2 !== r.v1 ? `–${r.v2}` : ''}`;
}
/** Where the reader should open for a list: the first passage's chapter. */
export const firstChapter = (list: string) => { const r = parseRanges(list)[0]; return r ? `${r.book} ${r.c1}` : ''; };
/** Is this verse inside the passage? */
export const inRange = (r: Range, c: number, v: number) => (c > r.c1 || (c === r.c1 && v >= (r.v1 ?? 1))) && (c < r.c2 || (c === r.c2 && v <= (r.v2 ?? 999)));
