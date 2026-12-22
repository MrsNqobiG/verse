// Lining versions up verse by verse (BIB-006, BIB-022 to BIB-024): each row is a verse of the version being read, and every
// other version shows the same words, whatever number it gives them.
import { refLabel, usfm, type Verse, type VersionId } from '../bible';
import { hasBook, nearest, short } from './catalog';
import { gapReason, toNative, toStandard, type Spot } from './numbering';

export type Cell = { text: string; /** Set when this version numbers the verse differently. */ at?: string } | { gap: string };
/** Where the verse of version `from` stands in version `to`, in `to`'s own numbering. */
export function sameVerse(from: VersionId, to: VersionId, s: Spot): Spot[] {
  if (from === to) return [s];
  const seen = new Set<string>(); const out: Spot[] = [];
  for (const std of toStandard(from, s)) for (const n of toNative(to, std)) { const k = `${n.chapter}:${n.verse}`; if (!seen.has(k)) { seen.add(k); out.push(n); } }
  return out;
}
/** The chapters of `to` needed to stand beside one chapter of `from`. */
export function chaptersBeside(from: VersionId, to: VersionId, book: string, chapter: number, verses: number[]): number[] {
  if (!hasBook(to, book)) return [];
  return [...new Set(verses.flatMap((verse) => sameVerse(from, to, { book, chapter, verse }).map((s) => s.chapter)))].filter((c) => nearest(to, book, c) === c).sort((a, b) => a - b);
}
/** One version's words for one verse of another. `get` returns a loaded chapter of `to`. */
export function cellFor(from: VersionId, to: VersionId, s: Spot, get: (chapter: number) => Verse[] | undefined): Cell {
  const spots = sameVerse(from, to, s), name = short(to);
  if (!hasBook(to, s.book)) return { gap: gapReason(to, s, name) };
  const text = spots.map((n) => get(n.chapter)?.find((v) => v.verse === n.verse)?.text ?? '').filter(Boolean).join(' ');
  if (!text) return { gap: gapReason(to, toStandard(from, s)[0], name) };
  const moved = spots[0].chapter !== s.chapter || spots[0].verse !== s.verse;
  return moved ? { text, at: `${spots[0].chapter}:${spots[0].verse}` } : { text };
}
/** Verses this chapter of the standard numbering has that the version leaves out, so the gap can be shown (BIB-024). */
export function leftOut(v: VersionId, book: string, chapter: number, have: number[], doubt: string[]): number[] {
  const last = Math.max(0, ...have), pre = `${usfm(book)} ${chapter}:`;
  return doubt.filter((d) => d.startsWith(pre)).map((d) => +d.slice(pre.length)).filter((n) => !have.includes(n) && n <= last + 1 && hasBook(v, book));
}
export const spotLabel = (s: Spot) => refLabel(s);
