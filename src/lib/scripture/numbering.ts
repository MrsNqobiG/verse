// Verse numbering across traditions (BIB-006, BIB-024). "Standard" is the KJV's numbering, which most English Bibles share.
// numbering.json lists where a version differs: TVTMS, STEPBible.org (Tyndale House, Cambridge), CC BY 4.0,
// checked against each version's own text by scripts/build-versification.mjs.
// Highlights, notes, bookmarks and links are kept in standard numbering, so one made in Douay-Rheims Psalm 22 is on
// everyone else's Psalm 23.
import { bookOf, usfm, type VersionId } from '../bible';
import data from './numbering.json';
import { hasBook } from './catalog';

export type Spot = { book: string; chapter: number; verse: number };
type Run = [string, number, number, number, number, number] | [string, number, number, [number, number][]];
type Maps = { out: Map<string, [number, number][]>; back: Map<string, [number, number][]> };
/** New Testament verses some early manuscripts leave out (from the same table). */
export const DOUBT = data.doubt as string[];
export const NUMBERING_SOURCE = 'Verse numbering: STEPBible.org, Tyndale House Cambridge (CC BY 4.0)';

const maps = new Map<VersionId, Maps>();
const k = (code: string, c: number, v: number) => `${code}${c}:${v}`;
function mapFor(v: VersionId): Maps {
  const have = maps.get(v); if (have) return have;
  const out: Maps['out'] = new Map(), back: Maps['back'] = new Map();
  const add = (code: string, c: number, vs: number, to: [number, number][]) => {
    out.set(k(code, c, vs), to);
    for (const [tc, tv] of to) back.set(k(code, tc, tv), [...(back.get(k(code, tc, tv)) ?? []), [c, vs]]);
  };
  for (const r of (data.versions as unknown as Record<string, Run[]>)[v] ?? []) {
    if (r.length === 4) add(r[0], r[1], r[2], r[3]);
    else for (let i = 0; i <= r[3] - r[2]; i++) add(r[0], r[1], r[2] + i, [[r[4], r[5] + i]]);
  }
  const m = { out, back }; maps.set(v, m); return m;
}
const spots = (book: string, l: [number, number][]): Spot[] => l.map(([chapter, verse]) => ({ book, chapter, verse }));

/** Where this version prints a verse of the standard numbering. More than one when it splits the verse. */
export function toNative(v: VersionId, s: Spot): Spot[] {
  const hit = mapFor(v).out.get(k(usfm(s.book), s.chapter, s.verse));
  return hit ? spots(s.book, hit) : [s];
}
/** The standard reference for a verse as this version numbers it. A psalm's title printed as its own verse belongs to
 *  the first verse that follows it. */
export function toStandard(v: VersionId, s: Spot): Spot[] {
  const m = mapFor(v), code = usfm(s.book); if (!m.out.size) return [s];
  for (let verse = s.verse; verse <= s.verse + 2; verse++) {
    const hit = m.back.get(k(code, s.chapter, verse)); if (hit) return spots(s.book, hit);
    if (!m.out.has(k(code, s.chapter, verse))) return [{ ...s, verse }];
  }
  return [s];
}
/** Does this version number this verse differently? */
export const renumbers = (v: VersionId, s: Spot) => mapFor(v).out.has(k(usfm(s.book), s.chapter, s.verse));
/** Which chapter to open in version `to` when a reader moves from version `from`: Psalm 22 in Douay is Psalm 23 in KJV. */
export function carry(from: VersionId, to: VersionId, s: Spot): Spot { return toNative(to, toStandard(from, s)[0])[0]; }

/** The other way a typed reference could be meant: "Psalm 22" read as this version's own number (BIB-031, BIB-030). */
export function otherReading(v: VersionId, s: Spot): Spot | null {
  const std = toStandard(v, s)[0]; return std.chapter === s.chapter && std.verse === s.verse ? null : std;
}

/** Why a version has nothing at this verse, in words people can use. */
export function gapReason(v: VersionId, s: Spot, name: string): string {
  if (!hasBook(v, s.book)) return `${name} doesn't include ${s.book}.`;
  if ((data.doubt as string[]).includes(`${usfm(s.book)} ${s.chapter}:${s.verse}`)) return `Not in ${name}. Some early manuscripts leave this verse out, and ${name} follows them.`;
  return `Not in ${name} as a separate verse. It may be joined to the one before.`;
}
export { bookOf };
