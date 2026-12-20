// Original languages and Connections (STU-014, STU-042, STU-045). All data is free and openly licensed, served by the
// Free Use Bible API (bible.helloao.org), which the reader already uses. Nothing here is written by Verse:
// - Berean Standard Bible interlinear: Hebrew, Aramaic and Greek word by word, Strong's numbers, parsing. Public domain.
// - STEPBible Brief Lexicons (TBESH, TBESG), STEPBible.org / Tyndale House, Cambridge. CC BY 4.0.
// - OpenBible.info cross references (open-cross-ref), ranked by reader votes. CC BY 4.0.
// Everything is cached on the device after the first look, so it keeps working offline.
import { BOOKS, usfm } from '../bible';

const API = 'https://bible.helloao.org/api';
const CACHE = 'verse-study-data-v1';

export const INTERLINEAR_SOURCE = 'Word by word: Berean Standard Bible interlinear (public domain).';
export const LEXICON_SOURCE = 'Definitions: STEPBible Brief Lexicons, STEPBible.org and Tyndale House, Cambridge (CC BY 4.0).';
export const CROSSREF_SOURCE = 'Connections: OpenBible.info cross references, ranked by reader votes (CC BY 4.0).';

const mem = new Map<string, Promise<unknown>>();
/** GET JSON once, keep it in memory and in the Cache API so it works offline afterwards. */
export function cachedJson<T>(path: string): Promise<T> {
  if (mem.has(path)) return mem.get(path) as Promise<T>;
  const url = API + path;
  const p = (async () => {
    const store = typeof caches !== 'undefined' ? await caches.open(CACHE).catch(() => null) : null;
    const hit = await store?.match(url);
    if (hit) return hit.json() as Promise<T>;
    const res = await fetch(url);
    if (!res.ok) throw new Error(res.status === 429 ? 'busy' : 'missing');
    await store?.put(url, res.clone()).catch(() => undefined);
    return res.json() as Promise<T>;
  })();
  p.catch(() => mem.delete(path));
  mem.set(path, p);
  return p;
}

export type Lang = 'hebrew' | 'aramaic' | 'greek';
export type Word = { pos: number; text: string; translit: string; parsing: string; parsingFull: string; strongs: string; gloss: string; language: Lang };
type RawWord = { pos: number; language: Lang; text: string; transliteration: string; parsing?: string; parsingFull?: string; strongs?: string; gloss?: string };

/** The chapter word by word, keyed by verse number. Words are in original-language order. */
export async function interlinear(book: string, chapter: number): Promise<Record<number, Word[]>> {
  const d = await cachedJson<{ chapter: { content: { verse: number; words: RawWord[] }[] } }>(`/d/bsb-interlinear/${usfm(book)}/${chapter}.json`);
  const out: Record<number, Word[]> = {};
  for (const v of d.chapter.content) out[v.verse] = v.words.map((w) => ({
    pos: w.pos, text: w.text, translit: w.transliteration, parsing: w.parsing ?? '', parsingFull: w.parsingFull ?? '',
    strongs: w.strongs ?? '', gloss: (w.gloss ?? '').trim(), language: w.language,
  }));
  return out;
}

/** BCP 47 tags so screen readers and fonts treat each language properly. */
export const langTag = (l: Lang) => (l === 'greek' ? 'grc' : l === 'aramaic' ? 'arc' : 'hbo');
export const isRtl = (l: Lang) => l !== 'greek';
export const langName = (l: Lang) => (l === 'greek' ? 'Greek' : l === 'aramaic' ? 'Aramaic' : 'Hebrew');

export type Entry = { id: string; lemma: string; translit: string; partOfSpeech: string; gloss: string; definition: string };
/** Strong's numbers sometimes carry a letter (H1254a); the brief lexicon is keyed by the base number. */
export const strongsKey = (s: string) => {
  const m = /^([GH])0*(\d+)/i.exec(s.trim());
  return m ? `${m[1].toUpperCase()}${m[2].padStart(4, '0')}` : '';
};
export async function lexicon(strongs: string): Promise<Entry | null> {
  const id = strongsKey(strongs);
  if (!id) return null;
  const d = await cachedJson<{ entry?: { senses?: { id: string; lemma: string; transliteration: string; partOfSpeech: string; gloss: string; definition: string }[] } }>(`/d/stepbible-lexicon/lexicon/${id}.json`);
  const s = d.entry?.senses?.[0];
  return s ? { id, lemma: s.lemma, translit: s.transliteration, partOfSpeech: s.partOfSpeech, gloss: s.gloss, definition: s.definition } : null;
}

/** The lexicon writes "__1." for numbered senses and "__(a)" for sub-points; turn that into readable paragraphs. */
export function definitionParagraphs(def: string): string[] {
  const lines = def.replace(/\r/g, '').split(/\n+/).map((l) => l.replace(/\s+/g, ' ').trim()).filter((l) => l && l !== '†');
  // The headword, part of speech and short gloss come as separate short lines before the first numbered sense: one line.
  const sense = (l: string) => /^(__|[IVX]+\.|\d+\.|\()/.test(l);
  const first = lines.findIndex(sense);
  const head = first < 0 ? [] : lines.slice(0, first);
  const rest = first < 0 ? lines : lines.slice(first);
  return [...(head.length ? [head.join(' ')] : []), ...rest.map((l) => l.replace(/^__/, ''))];
}

/** Book codes used inside lexicon references ("Jhn.1:1", "1Co.15:24"), mapped to Verse's book names. */
const SHORT: Record<string, string> = {
  gen: 'Genesis', exo: 'Exodus', lev: 'Leviticus', num: 'Numbers', deu: 'Deuteronomy', jos: 'Joshua', jdg: 'Judges', rut: 'Ruth',
  '1sa': '1 Samuel', '2sa': '2 Samuel', '1ki': '1 Kings', '2ki': '2 Kings', '1ch': '1 Chronicles', '2ch': '2 Chronicles', ezr: 'Ezra',
  neh: 'Nehemiah', est: 'Esther', job: 'Job', psa: 'Psalms', pro: 'Proverbs', ecc: 'Ecclesiastes', sng: 'Song of Solomon', isa: 'Isaiah',
  jer: 'Jeremiah', lam: 'Lamentations', ezk: 'Ezekiel', eze: 'Ezekiel', dan: 'Daniel', hos: 'Hosea', jol: 'Joel', amo: 'Amos', oba: 'Obadiah',
  jon: 'Jonah', mic: 'Micah', nam: 'Nahum', nah: 'Nahum', hab: 'Habakkuk', zep: 'Zephaniah', hag: 'Haggai', zec: 'Zechariah', mal: 'Malachi',
  mat: 'Matthew', mrk: 'Mark', mar: 'Mark', luk: 'Luke', jhn: 'John', joh: 'John', act: 'Acts', rom: 'Romans', '1co': '1 Corinthians',
  '2co': '2 Corinthians', gal: 'Galatians', eph: 'Ephesians', php: 'Philippians', phi: 'Philippians', col: 'Colossians',
  '1th': '1 Thessalonians', '2th': '2 Thessalonians', '1ti': '1 Timothy', '2ti': '2 Timothy', tit: 'Titus', phm: 'Philemon', heb: 'Hebrews',
  jas: 'James', '1pe': '1 Peter', '2pe': '2 Peter', '1jn': '1 John', '2jn': '2 John', '3jn': '3 John', jud: 'Jude', rev: 'Revelation',
};
export type Piece = string | { ref: string; label: string };
/** Split a definition line so references like "Jhn.1:1-2" become tappable links to that verse. */
export function linkRefs(line: string): Piece[] {
  const out: Piece[] = []; let last = 0;
  for (const m of line.matchAll(/\b([123]?[A-Z][a-z]{1,2})\.(\d+):(\d+)(?:-(\d+))?/g)) {
    const book = SHORT[m[1].toLowerCase()];
    if (!book || !BOOKS.some(([b, n]) => b === book && +m[2] <= n)) continue;
    if (m.index! > last) out.push(line.slice(last, m.index));
    out.push({ ref: `${book} ${m[2]}:${m[3]}`, label: m[0] });
    last = m.index! + m[0].length;
  }
  if (last < line.length) out.push(line.slice(last));
  return out;
}

export type Link = { book: string; chapter: number; verse: number; endVerse?: number; votes: number };
const BOOK_OF = new Map(BOOKS.map(([b]) => [usfm(b), b]));
/** Cross references for each verse of a chapter, strongest first (STU-045). */
export async function connections(book: string, chapter: number): Promise<Record<number, Link[]>> {
  const d = await cachedJson<{ chapter: { content: { verse: number; references: { book: string; chapter: number; verse: number; endVerse?: number; score: number }[] }[] } }>(`/d/open-cross-ref/${usfm(book)}/${chapter}.json`);
  const out: Record<number, Link[]> = {};
  for (const v of d.chapter.content) out[v.verse] = v.references
    .filter((r) => BOOK_OF.has(r.book) && r.score > 0) // votes of zero or below mean readers rejected the link
    .map((r) => ({ book: BOOK_OF.get(r.book)!, chapter: r.chapter, verse: r.verse, endVerse: r.endVerse, votes: r.score }))
    .sort((a, b) => b.votes - a.votes);
  return out;
}
export const linkLabel = (l: Pick<Link, 'book' | 'chapter' | 'verse' | 'endVerse'>) =>
  `${l.book === 'Psalms' ? 'Psalm' : l.book} ${l.chapter}:${l.verse}${l.endVerse && l.endVerse !== l.verse ? `–${l.endVerse}` : ''}`;
/** OpenBible counts reader votes; turn them into words people understand. */
export const strength = (votes: number) => (votes >= 100 ? 'Strong link' : votes >= 25 ? 'Clear link' : 'Worth a look');

// Every occurrence (STU-014): an index built from the same interlinear by scripts/build-concordance.mjs and shipped with
// the app in public/data/concordance, so it works offline. One small file per hundred Strong's numbers.
export const CONCORDANCE_SOURCE = 'Every occurrence: counted from the Berean Standard Bible interlinear (public domain).';
export type Occurrences = { count: number; verses: { book: string; chapter: number; verse: number }[]; renderings: [string, number][] };
const shards = new Map<string, Promise<Record<string, { n: number; r: number[]; g: [string, number][] }>>>();
export const decodeRef = (r: number) => ({ book: BOOKS[Math.floor(r / 1e6)][0], chapter: Math.floor(r / 1e3) % 1000, verse: r % 1000 });
export async function occurrences(strongs: string): Promise<Occurrences | null> {
  const id = strongsKey(strongs);
  if (!id) return null;
  const shard = id.slice(0, 3);
  if (!shards.has(shard)) {
    const p = fetch(`${import.meta.env.BASE_URL}data/concordance/${shard}.json`).then((r) => { if (!r.ok) throw new Error('missing'); return r.json(); });
    p.catch(() => shards.delete(shard));
    shards.set(shard, p);
  }
  const e = (await shards.get(shard)!)[id];
  return e ? { count: e.n, verses: e.r.map(decodeRef), renderings: e.g } : null;
}
