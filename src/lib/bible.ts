// Scripture comes ONLY from the corpus (brief §2.2). Text is served free, no key, by the Free Use Bible API
// (bible.helloao.org, 1,500+ translations, MIT; each translation's own licence is listed in VERSIONS) and cached
// on device so reading works offline. bible-api.com stays as a fallback for the original six versions.
import { loadChapter } from './offlineBible';
import { aoSegs, bibleApi, freeUse, readThrough, segText, type AoPiece, type ChapterText } from './scripture/provider';
export const BOOKS: [string, number][] = [
  ['Genesis', 50], ['Exodus', 40], ['Leviticus', 27], ['Numbers', 36], ['Deuteronomy', 34], ['Joshua', 24], ['Judges', 21], ['Ruth', 4],
  ['1 Samuel', 31], ['2 Samuel', 24], ['1 Kings', 22], ['2 Kings', 25], ['1 Chronicles', 29], ['2 Chronicles', 36], ['Ezra', 10], ['Nehemiah', 13],
  ['Esther', 10], ['Job', 42], ['Psalms', 150], ['Proverbs', 31], ['Ecclesiastes', 12], ['Song of Solomon', 8], ['Isaiah', 66], ['Jeremiah', 52],
  ['Lamentations', 5], ['Ezekiel', 48], ['Daniel', 12], ['Hosea', 14], ['Joel', 3], ['Amos', 9], ['Obadiah', 1], ['Jonah', 4], ['Micah', 7],
  ['Nahum', 3], ['Habakkuk', 3], ['Zephaniah', 3], ['Haggai', 2], ['Zechariah', 14], ['Malachi', 4],
  ['Matthew', 28], ['Mark', 16], ['Luke', 24], ['John', 21], ['Acts', 28], ['Romans', 16], ['1 Corinthians', 16], ['2 Corinthians', 13],
  ['Galatians', 6], ['Ephesians', 6], ['Philippians', 4], ['Colossians', 4], ['1 Thessalonians', 5], ['2 Thessalonians', 3], ['1 Timothy', 6],
  ['2 Timothy', 4], ['Titus', 3], ['Philemon', 1], ['Hebrews', 13], ['James', 5], ['1 Peter', 5], ['2 Peter', 3], ['1 John', 5], ['2 John', 1],
  ['3 John', 1], ['Jude', 1], ['Revelation', 22],
];
// [id, short, full name, Free Use Bible API id, bible-api.com fallback id, licence note]
export const VERSIONS = [
  ['kjv', 'KJV', 'King James Version', 'eng_kjv', 'kjv', 'Public domain'],
  ['bsb', 'BSB', 'Berean Standard Bible', 'BSB', '', 'Public domain'],
  ['web', 'WEB', 'World English Bible', 'ENGWEBP', 'web', 'Public domain'],
  ['bbe', 'BBE', 'Bible in Basic English', 'eng_bbe', 'bbe', 'Public domain'],
  ['asv', 'ASV', 'American Standard Version', 'eng_asv', 'asv', 'Public domain'],
  ['ylt', 'YLT', "Young's Literal Translation", 'eng_ylt', 'ylt', 'Public domain'],
  ['dra', 'DRA', 'Douay-Rheims', 'eng_dra', 'dra', 'Public domain'],
  ['darby', 'DBY', 'Darby', 'eng_dby', 'darby', 'Public domain'],
  ['lsv', 'LSV', 'Literal Standard Version', 'eng_lsv', '', '\u00a9 2020 Covenant Press, CC BY-SA 4.0'],
  ['fbv', 'FBV', 'Free Bible Version', 'eng_fbv', '', '\u00a9 2018 Dr. Jonathan Gallagher, CC BY-SA 4.0'],
  ['tsn', 'TSN', 'Setswana: Open Tswana Living New Testament', 'tsn_bib', '', '\u00a9 1993 Biblica, Inc., CC BY-SA 4.0. New Testament only'],
  ['gnv', 'GNV', 'Geneva Bible, 1599', 'eng_gnv', '', 'Public domain'],
  ['tnt', 'TYN', 'Tyndale New Testament, 1534', 'eng_tnt', '', 'Public domain. New Testament only'],
  ['webu', 'WEB+', 'World English Bible with the Deuterocanon', 'eng_webu', '', 'Public domain'],
  ['kja', 'KJV+', 'King James Version with the Apocrypha', 'eng_kja', '', 'Public domain'],
  ['wlc', 'WLC', 'Hebrew: Westminster Leningrad Codex', 'hbo_wlc', '', 'Public domain. Old Testament only'],
  ['byz', 'BYZ', 'Greek: Byzantine Text', 'grc_byz', '', 'Public domain. New Testament only'],
  ['lsg', 'LSG', 'Louis Segond 1910', 'fra_lsg', '', 'Public domain'],
  ['vbl', 'VBL', 'Versión Biblia Libre', 'spa_vbl', '', '© 2025 Jonathan Gallagher, CC BY-SA 4.0'],
  ['blj', 'BLJ', 'B\u00edblia Livre', 'por_blj', '', '\u00a9 2018 Diego Santos, Mario S\u00e9rgio and Marco Teles, CC BY'],
  ['l12', 'LUT', 'Luther 1912', 'deu_l12', '', 'Public domain'],
  ['swh', 'SWA', 'Biblia Takatifu, Unlocked Literal Bible', 'swh_ulb', '', '\u00a9 2019 Door43 World Missions Community, CC BY-SA 4.0'],
  ['sna', 'SHO', 'Biblica Open Shona Contemporary Bible', 'sna_bib', '', '\u00a9 2005, 2018 Biblica, Inc., CC BY-SA 4.0'],
  ['nya', 'CHI', 'Biblica Open Chichewa Contemporary Bible', 'nya_bib', '', '\u00a9 2002, 2016 Biblica, Inc., CC BY-SA 4.0'],
  ['nde', 'NDE', 'Biblica Open Ndebele Contemporary Bible', 'nde_bib', '', '\u00a9 2003, 2006, 2022 Biblica, Inc., CC BY-SA 4.0'],
  ['vdv', 'AVD', 'Van Dyck', 'arb_vdv', '', 'Public domain'],
  ['syn', 'SYN', 'Russian Synodal Bible', 'rus_syn', '', 'Public domain'],
] as const;
/** Books some traditions read beside the 66 (BIB-005), with their USFM codes. Which ones show is the reader's choice: scripture/catalog.ts. */
export const EXTRA_BOOKS: [string, string][] = [
  ['Tobit', 'TOB'], ['Judith', 'JDT'], ['Esther (Greek)', 'ESG'], ['Wisdom of Solomon', 'WIS'], ['Sirach', 'SIR'], ['Baruch', 'BAR'],
  ['Prayer of Azariah', 'S3Y'], ['Susanna', 'SUS'], ['Bel and the Dragon', 'BEL'], ['Daniel (Greek)', 'DAG'], ['1 Maccabees', '1MA'], ['2 Maccabees', '2MA'],
  ['3 Maccabees', '3MA'], ['4 Maccabees', '4MA'], ['1 Esdras', '1ES'], ['2 Esdras', '2ES'], ['Prayer of Manasseh', 'MAN'], ['Psalm 151', 'PS2'],
];
// USFM book codes, same order as BOOKS.
const USFM = 'GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV'.split(' ');
export const usfm = (book: string) => USFM[BOOKS.findIndex(([b]) => b === book)] ?? EXTRA_BOOKS.find(([b]) => b === book)?.[1] ?? '';
/** The book a USFM code stands for. */
export const bookOf = (code: string): string | undefined => BOOKS[USFM.indexOf(code)]?.[0] ?? EXTRA_BOOKS.find(([, c]) => c === code)?.[0];
export type VersionId = (typeof VERSIONS)[number][0];

const EXTRA: Record<string, string> = {
  gn: 'Genesis', ex: 'Exodus', lv: 'Leviticus', nm: 'Numbers', dt: 'Deuteronomy', jsh: 'Joshua', jdg: 'Judges', jg: 'Judges', rth: 'Ruth',
  ps: 'Psalms', psa: 'Psalms', psalm: 'Psalms', pss: 'Psalms', pr: 'Proverbs', prv: 'Proverbs', ec: 'Ecclesiastes', qoh: 'Ecclesiastes',
  song: 'Song of Solomon', sos: 'Song of Solomon', sng: 'Song of Solomon', songofsongs: 'Song of Solomon', canticles: 'Song of Solomon',
  ezk: 'Ezekiel', jl: 'Joel', ob: 'Obadiah', jnh: 'Jonah', hb: 'Habakkuk', zp: 'Zephaniah', hg: 'Haggai', zc: 'Zechariah', ml: 'Malachi',
  mt: 'Matthew', mk: 'Mark', mrk: 'Mark', lk: 'Luke', jn: 'John', jhn: 'John', ac: 'Acts', rm: 'Romans', php: 'Philippians', phil: 'Philippians',
  phm: 'Philemon', philem: 'Philemon', jas: 'James', jm: 'James', jud: 'Jude', jude: 'Jude', rv: 'Revelation', revelations: 'Revelation',
};
const norm = (s: string) => s.toLowerCase().replace(/\b(iii|ii|i)\b(?=\s*[a-z])/g, (m) => String(m.length)).replace(/(first|1st)\s*/g, '1').replace(/(second|2nd)\s*/g, '2').replace(/(third|3rd)\s*/g, '3').replace(/[^a-z0-9]/g, '');

/** All books a typed name could mean, best first. */
export function matchBook(raw: string): string[] {
  const k = norm(raw);
  if (!k) return [];
  const num = /^[123]/.test(k) ? k[0] : '';
  const rest = num ? k.slice(1) : k;
  const exact = BOOKS.find(([b]) => norm(b) === k) ?? (EXTRA[rest] && BOOKS.find(([b]) => b === (num ? `${num} ${EXTRA[rest]}` : EXTRA[rest])));
  if (exact) return [exact[0]];
  return BOOKS.filter(([b]) => { const n = norm(b); return n.startsWith(k) || (num && n.startsWith(num) && n.slice(1).replace(/^(?=.)/, '').startsWith(rest) && rest.length > 0); }).map(([b]) => b);
}

export type Ref = { book: string; chapter: number; verse?: number; verseEnd?: number };
/** "John 3:16", "jn3 16", "Jn 3 16", "1 cor 13:4-7", "Psalm 23" → candidate references, best first. `extra` adds the books
 *  a reader's tradition has beside the 66, with their chapter counts. */
export function parseRef(input: string, extra: [string, number][] = []): Ref[] {
  const m = input.trim().match(/^((?:[123]|i{1,3}|first|second|third)?\s*[a-z][a-z .]*?)\s*(\d+)(?:\s*[:.\s]\s*(\d+)(?:\s*[-–]\s*(\d+))?)?\s*$/i);
  if (!m) return [];
  const chapter = +m[2], verse = m[3] ? +m[3] : undefined, verseEnd = m[4] ? +m[4] : undefined;
  const typed = norm(m[1]);
  const found = [...matchBook(m[1]).map((b) => [b, BOOKS.find(([n]) => n === b)![1]] as [string, number]), ...extra.filter(([b]) => typed.length > 1 && norm(b).startsWith(typed))];
  return found.filter(([, n]) => chapter >= 1 && chapter <= n).map(([book]) => ({ book, chapter, verse, verseEnd }));
}
export const refLabel = (r: Ref) => `${r.book === 'Psalms' && r.chapter ? 'Psalm' : r.book} ${r.chapter}${r.verse ? ':' + r.verse + (r.verseEnd ? '–' + r.verseEnd : '') : ''}`;

export type Verse = { verse: number; text: string };
const mem = new Map<string, Promise<ChapterText>>();
/** A chapter with its headings, paragraphs and red letters, in this version's own numbering. The phone's copy answers first. */
export function getChapterText(book: string, chapter: number, v: VersionId = 'kjv'): Promise<ChapterText> {
  const key = `${v}:${book}:${chapter}`;
  if (mem.has(key)) return mem.get(key)!;
  const ver = VERSIONS.find(([id]) => id === v) ?? VERSIONS[0], code = usfm(book);
  const p = loadChapter(v, book, chapter).then((kept) => kept ?? readThrough(`${v}/${code}/${chapter}`, [
    { provider: freeUse, source: { ref: ver[3], usfm: code, chapter } },
    ...(ver[4] ? [{ provider: bibleApi(book), source: { ref: ver[4], usfm: code, chapter } }] : []),
  ])).catch((e): ChapterText => {
    // A chapter kept by an older build, before headings were stored: still readable with no signal.
    const old = localStorage.getItem(`verse:bible:${v}:${book}:${chapter}`); if (!old) throw e;
    return { blocks: (JSON.parse(old) as Verse[]).map((x) => ({ k: 'v' as const, n: x.verse, segs: [{ t: x.text }] })) };
  }).then((t) => {
    if (t.audio && Object.keys(t.audio).length) try { localStorage.setItem(`verse:audio:${ver[3]}:${book}:${chapter}`, JSON.stringify(t.audio)); } catch { /* optional */ }
    return t;
  });
  p.catch(() => mem.delete(key));
  mem.set(key, p);
  return p;
}
export const versesOf = (t: ChapterText): Verse[] => t.blocks.flatMap((b) => (b.k === 'v' ? [{ verse: b.n, text: segText(b.segs) }] : []));
/** Just the verses. */
export const getChapter = (book: string, chapter: number, v: VersionId = 'kjv'): Promise<Verse[]> => getChapterText(book, chapter, v).then(versesOf);

/** Flatten one Free Use Bible API verse: keep text, drop footnote markers. */
export const aoText = (content: AoPiece[]) => segText(aoSegs(content));
/** Human narrators of the Berean Standard Bible recordings (public domain), in the order Verse prefers them. */
export const NARRATORS = [['souer', 'Bob Souer', 'Warm and unhurried'], ['hays', 'Barry Hays', 'Deep and steady'], ['david', 'David', 'Clear and bright']] as const;
/** Recorded human narration for a chapter, when the translation has it (KJV and BSB do). Known once the chapter has loaded. */
export function chapterAudio(v: VersionId, book: string, chapter: number): string | null {
  const ver = VERSIONS.find(([id]) => id === v); if (!ver) return null;
  const raw = localStorage.getItem(`verse:audio:${ver[3]}:${book}:${chapter}`); if (!raw) return null;
  if (!raw.startsWith('{')) return raw; // saved by an older build
  try {
    const links = JSON.parse(raw) as Record<string, string>;
    let pref = 'souer'; try { pref = JSON.parse(localStorage.getItem('verse:narrator') ?? '"souer"'); } catch { /* default */ }
    return links[pref] ?? NARRATORS.map(([n]) => links[n]).find(Boolean) ?? Object.values(links)[0] ?? null;
  } catch { return null; }
}

/** Verse checker core (brief §2.2): a quoted fragment must appear in the cited verse, punctuation/case/italics-brackets normalised. */
export const normText = (s: string) => s.toLowerCase().replace(/[[\]]/g, '').replace(/[’‘]/g, "'").replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
/** An ellipsis (… or ...) marks an omission: each part must appear, in order. */
export function quoteMatches(fragment: string, verseText: string) {
  const v = normText(verseText); let at = 0;
  for (const part of fragment.split(/…|\.\.\./).map(normText).filter(Boolean)) { const i = v.indexOf(part, at); if (i < 0) return false; at = i + part.length; }
  return true;
}
