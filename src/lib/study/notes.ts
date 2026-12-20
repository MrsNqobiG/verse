// Manuscript differences, translation choices and quotations (STU-042, STU-045), from the Berean Standard Bible's own
// footnotes (public domain, via the Free Use Bible API). Verse writes none of this: it sorts the translators' notes.
// A footnote can hold several parts ("Or when You are judged; Psalm 51:4 (see also LXX)"), so each part is sorted on its own.
import { BOOKS, matchBook, usfm } from '../bible';
import { cachedJson } from './original';

export const NOTES_SOURCE = 'Notes: the Berean Standard Bible translators\u2019 footnotes (public domain).';

export type NoteKind = 'manuscript' | 'translation' | 'quote' | 'note';
export type Cite = { book: string; chapter: number; verse: number; endVerse?: number };
export type Note = { verse: number; kind: NoteKind; text: string; cites: Cite[]; citedIn: boolean };

/** Sigla the BSB uses for manuscripts and editions: Masoretic Text, Septuagint, Dead Sea Scrolls, Samaritan Pentateuch,
 * Byzantine, Textus Receptus, Westcott and Hort, Editio Critica Maior, Nestle-Aland, SBL Greek New Testament. */
const MSS = /manuscript|\b(MT|LXX|DSS|SP|BYZ|TR|WH|ECM|NA|NE|SBL|Vulgate|Syriac|Samaritan|Targum|Qere|Kethiv)\b/;
const CHOICE = /^(Or|Literally|That is|Hebrew|Greek|Aramaic|Possibly|Probably|Perhaps|Meaning|Cited|The Hebrew|The Greek|Or possibly)\b/;
const REF = /((?:[123] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)?) (\d+):(\d+)(?:[–-](\d+))?/g;

/** Bible references named in a piece of note text. */
export function citesIn(text: string): Cite[] {
  const out: Cite[] = [];
  for (const m of text.matchAll(REF)) {
    const book = matchBook(m[1])[0];
    if (!book || +m[2] > (BOOKS.find(([b]) => b === book)?.[1] ?? 0)) continue;
    out.push({ book, chapter: +m[2], verse: +m[3], endVerse: m[4] ? +m[4] : undefined });
  }
  return out;
}

/** Sort one part of a footnote. Quotations name a passage first ("Hosea 11:1", "See Micah 5:2") or say "Cited in". */
export function classify(part: string): { kind: NoteKind; cites: Cite[]; citedIn: boolean } {
  const p = part.trim();
  const cites = citesIn(p);
  const citedIn = /^Cited in\b/i.test(p) || /;?\s*cited in\b/i.test(p);
  // "See Micah 5:2" points to a passage without saying it is quoted, so it stays a plain note.
  if (cites.length && (citedIn || /^((?:[123] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)?) \d+:\d+/.test(p))) return { kind: 'quote', cites, citedIn };
  if (MSS.test(p)) return { kind: 'manuscript', cites, citedIn: false };
  if (CHOICE.test(p)) return { kind: 'translation', cites, citedIn: false };
  return { kind: 'note', cites, citedIn: false };
}

export function splitNote(verse: number, text: string): Note[] {
  return text.split(/;\s+(?=[A-Z]|cited in\b)/).map((part) => ({ verse, text: part.trim().replace(/\.$/, ''), ...classify(part) }));
}

/** Every footnote part in a chapter, keyed by verse. */
export async function chapterNotes(book: string, chapter: number): Promise<Record<number, Note[]>> {
  const d = await cachedJson<{ chapter: { footnotes?: { text: string; reference: { chapter: number; verse?: number } }[] } }>(`/BSB/${usfm(book)}/${chapter}.json`);
  const out: Record<number, Note[]> = {};
  for (const f of d.chapter.footnotes ?? []) {
    const v = f.reference.verse ?? 0;
    (out[v] ??= []).push(...splitNote(v, f.text));
  }
  return out;
}

export const KIND_LABEL: Record<NoteKind, string> = { manuscript: 'Manuscripts', translation: 'Translation choice', quote: 'Quotation', note: 'Note' };

// Connections labels (STU-045). The spec's four: Quotes, Parallels, Shared themes, and "fulfilment" only where the
// Bible itself says so. Quotation comes from the translators' footnotes, never from guessing at similar wording.
export type LinkKind = 'fulfilment' | 'quote' | 'parallel' | 'theme';
export const LINK_LABEL: Record<LinkKind, string> = { fulfilment: 'Fulfilment', quote: 'Quotation', parallel: 'Parallel account', theme: 'Shared theme' };
type Spot = { book: string; chapter: number; verse: number; endVerse?: number };
const GOSPELS = new Set(['Matthew', 'Mark', 'Luke', 'John']);
const KINGS = new Set(['1 Samuel', '2 Samuel', '1 Kings', '2 Kings']);
const CHRONICLES = new Set(['1 Chronicles', '2 Chronicles']);
const overlaps = (a: Spot, b: Spot) => a.book === b.book && a.chapter === b.chapter && a.verse <= (b.endVerse ?? b.verse) && b.verse <= (a.endVerse ?? a.verse);

/** Does a footnote on one verse say it quotes, or is quoted in, the other? */
export const quotes = (notes: Note[], other: Spot) => notes.some((n) => n.kind === 'quote' && n.cites.some((c) => overlaps(c, other)));

/** Label one link. `notes` are the footnotes on either end; `says` is the wording of the quoting verse and the one before it. */
export function linkKind(from: Spot, to: Spot, notes: Note[], says: string): LinkKind {
  if (quotes(notes, to) || quotes(notes, from)) return /fulfil/i.test(says) ? 'fulfilment' : 'quote';
  if (from.book !== to.book && ((GOSPELS.has(from.book) && GOSPELS.has(to.book)) || (KINGS.has(from.book) && CHRONICLES.has(to.book)) || (CHRONICLES.has(from.book) && KINGS.has(to.book)))) return 'parallel';
  return 'theme';
}
