// What each version holds and how it may be used (BIB-001, BIB-003, BIB-004, BIB-005). catalog.json is built from the Free Use
// Bible API's own records by scripts/build-bible-data.mjs, so licences and book lists are never typed from memory.
import { BOOKS, EXTRA_BOOKS, VERSIONS, bookOf, usfm, type VersionId } from '../bible';
import data from './catalog.json';

export type Info = {
  id: string; lang: string; dir: string; langName: string; publicDomain: boolean; attribution: boolean; commercial?: boolean; url: string;
  headings: boolean; red: boolean; missing?: string[]; chapters?: Record<string, number>; extra?: Record<string, number>; first?: Record<string, number>;
};
export const info = (v: VersionId) => (data as unknown as Record<VersionId, Info>)[v];
export const versionName = (v: VersionId) => VERSIONS.find(([id]) => id === v) ?? VERSIONS[0];
export const short = (v: VersionId) => versionName(v)[1];

/** The last chapter this version prints for a book. 0 when it doesn't have the book. */
export function chaptersOf(v: VersionId, book: string): number {
  const i = info(v), code = usfm(book); if (!code) return 0;
  if (i.extra?.[code]) return i.extra[code];
  if (i.missing?.includes(code)) return 0;
  return i.chapters?.[code] ?? BOOKS.find(([b]) => b === book)?.[1] ?? 0;
}
/** The first one: 1, except where a version prints only the later chapters (Greek Esther in the KJV starts at 10). */
export const firstChapter = (v: VersionId, book: string) => info(v).first?.[usfm(book)] ?? 1;
/** The nearest chapter this version really has. */
export const nearest = (v: VersionId, book: string, chapter: number) => Math.max(firstChapter(v, book), Math.min(chapter, chaptersOf(v, book) || chapter));
export const hasBook = (v: VersionId, book: string) => chaptersOf(v, book) > 0;

/** BIB-004: matching by meaning, sound or half-remembered words runs only on public-domain text, unless a publisher has
 *  said yes in writing. Add a version here only with that permission on file (LEGAL_REVIEW). */
const PERMITTED: VersionId[] = [];
export const mayMatch = (v: VersionId) => info(v).publicDomain || PERMITTED.includes(v);

export type Canon = 'protestant' | 'catholic' | 'orthodox';
export const CANONS: [Canon, string, string][] = [
  ['protestant', 'Protestant', '66 books'],
  ['catholic', 'Catholic', '73 books, with Tobit, Judith, Wisdom, Sirach, Baruch, 1 and 2 Maccabees, and longer Esther and Daniel'],
  ['orthodox', 'Orthodox', 'The Catholic books plus 3 Maccabees, 1 Esdras, the Prayer of Manasseh and Psalm 151'],
];
// Who receives which books: the World English Bible's own introductions to them (public domain, ebible.org/web).
const CATHOLIC = ['TOB', 'JDT', 'ESG', 'WIS', 'SIR', 'BAR', 'S3Y', 'SUS', 'BEL', 'DAG', '1MA', '2MA'];
const ORTHODOX = ['3MA', '1ES', 'MAN', 'PS2'];
export const CANON_SOURCE = 'Which churches receive which books: introductions in the World English Bible (public domain). Slavonic and Ethiopian Bibles hold more.';
/** The extra books a tradition reads, in the order the versions print them. The app lists them; it never decides (BIB-005). */
export function extraBooks(c: Canon): string[] {
  const want = c === 'protestant' ? [] : c === 'catholic' ? CATHOLIC : [...CATHOLIC, ...ORTHODOX];
  return EXTRA_BOOKS.filter(([, code]) => want.includes(code)).map(([b]) => b);
}
/** A version that has this book: the one being read if it does, or the first in the list that does. */
export const versionWith = (book: string, now: VersionId): VersionId | undefined => (hasBook(now, book) ? now : (['webu', 'kja', 'dra'] as VersionId[]).concat(VERSIONS.map(([id]) => id)).find((v) => hasBook(v, book)));

/** The next or previous chapter in this version, stepping over books it doesn't have and round the end. */
export function stepChapter(v: VersionId, book: string, chapter: number, d: 1 | -1, canon: Canon): { book: string; chapter: number } {
  const n = chaptersOf(v, book); if (chapter + d >= firstChapter(v, book) && chapter + d <= n) return { book, chapter: chapter + d };
  const list = BOOKS.map(([b]) => b); list.splice(39, 0, ...extraBooks(canon));
  const has = list.filter((b) => hasBook(v, b)); const at = has.indexOf(book);
  const next = has[(at + d + has.length) % has.length] ?? has[0];
  return { book: next, chapter: d > 0 ? firstChapter(v, next) : chaptersOf(v, next) };
}

/** Notice printed under the text (BIB-003). */
export function notice(v: VersionId): { name: string; licence: string; url: string } { const [, , name, , , licence] = versionName(v); return { name, licence, url: info(v).url }; }

/** Versions grouped by language for the pickers, English first and then in the list's own order. */
export function byLanguage(): [string, VersionId[]][] {
  const m = new Map<string, VersionId[]>();
  for (const [id] of VERSIONS) { const l = LANG[info(id).lang] ?? info(id).langName; m.set(l, [...(m.get(l) ?? []), id]); }
  return [...m];
}
const LANG: Record<string, string> = { hbo: 'Hebrew (Old Testament)', grc: 'Greek (New Testament)', tsn: 'Setswana', swh: 'Kiswahili', nya: 'Chichewa', nde: 'isiNdebele (North)', sna: 'Shona', arb: 'Arabic' };
/** BCP 47 tag, so screen readers and fonts treat each language properly. */
const TAG: Record<string, string> = { eng: 'en', hbo: 'he', grc: 'el', fra: 'fr', spa: 'es', por: 'pt', deu: 'de', swh: 'sw', arb: 'ar', rus: 'ru', tsn: 'tn', sna: 'sn', nya: 'ny', nde: 'nd' };
export const langTag = (v: VersionId) => TAG[info(v).lang] ?? info(v).lang;
export { bookOf };
