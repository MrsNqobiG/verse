// Find the verses in a document (STU-019). Everything happens on the phone: the file is never uploaded anywhere.
// References are read as written. Quotes and near quotes are matched against the King James Version the person has
// downloaded, and when more than one verse fits, every candidate is shown.
import { BOOKS, matchBook, normText } from '../bible';

export type Found = { book: string; chapter: number; verse?: number; verseEnd?: number; at: number; text: string };
/** Explicit references: "John 3:16", "1 Cor. 13:4-7", "Rom 8", "Ps 23; 24". */
export function findRefs(doc: string): Found[] {
  const out: Found[] = [], re = /\b((?:[1-3]|I{1,3}|First|Second|Third)\s*)?([A-Z][A-Za-z]*(?:\s+of\s+(?:Solomon|Songs))?)\.?\s+(\d{1,3})(?:\s*[:.]\s*(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?)?(?![\d:])/g;
  for (const m of doc.matchAll(re)) {
    const chapter = Number(m[3]), hits = m[2].length < 2 ? [] : matchBook(`${m[1] ?? ''}${m[2]}`);
    // A bare chapter needs a clear book name: "Mark 5" in the middle of a sentence might be a person and a number, so it
    // still counts, but "Is 5" or "Am 3" does not.
    if (hits.length !== 1 && !(hits.length > 1 && m[4])) continue;
    if (!m[4] && m[2].length < 3) continue;
    const book = hits[0], n = BOOKS.find(([b]) => b === book)?.[1] ?? 0; if (chapter < 1 || chapter > n) continue;
    out.push({ book, chapter, verse: m[4] ? Number(m[4]) : undefined, verseEnd: m[5] ? Number(m[5]) : undefined, at: m.index, text: m[0].trim() });
  }
  return out;
}

export type Corpus = Record<string, string[][]>;
export type Candidate = { book: string; chapter: number; verse: number; score: number };
export type Quote = { snippet: string; at: number; how: 'quoted' | 'close'; candidates: Candidate[] };
const COMMON = new Set('the and of to in that he shall unto for i his a they be is him not them it with all thou thy was god which my me said but ye their have will thee from as are when this out were by you upon up there hath then had into her lord came so we who your an our on at or if no she do us'.split(' '));
const N = 5;
/** Sentences that quote a verse, or come close to one. */
export function findQuotes(doc: string, kjv: Corpus): Quote[] {
  const sentences: { text: string; at: number; words: string[] }[] = [];
  for (const m of doc.matchAll(/[^.!?\n]+[.!?]*/g)) { const words = normText(m[0]).split(' ').filter(Boolean); if (words.length >= N) sentences.push({ text: m[0].trim(), at: m.index, words }); }
  if (!sentences.length) return [];
  const grams = new Map<string, number[]>(), rare = new Map<string, number[]>();
  sentences.forEach((s, i) => {
    for (let k = 0; k + N <= s.words.length; k++) { const g = s.words.slice(k, k + N).join(' '); const l = grams.get(g); if (!l) grams.set(g, [i]); else if (l[l.length - 1] !== i) l.push(i); }
    for (const w of new Set(s.words)) if (!COMMON.has(w) && w.length > 2) { const l = rare.get(w); if (l) l.push(i); else rare.set(w, [i]); }
  });
  const quoted: Candidate[][] = sentences.map(() => []), close: Candidate[][] = sentences.map(() => []);
  for (const [book, chapters] of Object.entries(kjv)) chapters.forEach((vs, ci) => vs.forEach((t, vi) => {
    const w = normText(t).split(' '); if (w.length < N) return;
    const hit = new Map<number, number>();
    for (let k = 0; k + N <= w.length; k++) for (const i of grams.get(w.slice(k, k + N).join(' ')) ?? []) hit.set(i, (hit.get(i) ?? 0) + 1);
    for (const [i, n] of hit) quoted[i].push({ book, chapter: ci + 1, verse: vi + 1, score: n });
    const key = [...new Set(w)].filter((x) => !COMMON.has(x) && x.length > 2); if (key.length < 4) return;
    const share = new Map<number, number>(); for (const x of key) for (const i of rare.get(x) ?? []) share.set(i, (share.get(i) ?? 0) + 1);
    for (const [i, n] of share) if (n >= 4 && n / key.length >= 0.6) close[i].push({ book, chapter: ci + 1, verse: vi + 1, score: n / key.length });
  }));
  return sentences.flatMap((s, i): Quote[] => {
    const best = (l: Candidate[]) => [...l].sort((a, b) => b.score - a.score);
    const q = best(quoted[i]);
    // A few words everybody uses ("and it came to pass that") match dozens of verses and prove nothing.
    if (q.length && (q[0].score >= 2 || q.length <= 3)) { const top = q.filter((c) => c.score >= Math.max(1, q[0].score * 0.6)); if (top.length <= 12) return [{ snippet: s.text, at: s.at, how: 'quoted', candidates: top.slice(0, 5) }]; }
    const c = best(close[i]);
    return c.length ? [{ snippet: s.text, at: s.at, how: 'close', candidates: c.slice(0, 5) }] : [];
  });
}

/** The words of a .docx: a zip whose word/document.xml holds the text. Read with the browser's own tools. */
export async function docxText(buf: ArrayBuffer): Promise<string> {
  const b = new Uint8Array(buf), v = new DataView(buf); let end = -1;
  for (let i = b.length - 22; i >= 0 && i > b.length - 65_600; i--) if (v.getUint32(i, true) === 0x06054b50) { end = i; break; }
  if (end < 0) throw new Error('not-docx');
  let p = v.getUint32(end + 16, true); const count = v.getUint16(end + 10, true), dec = new TextDecoder();
  for (let i = 0; i < count && p + 46 <= b.length && v.getUint32(p, true) === 0x02014b50; i++) {
    const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), n = v.getUint16(p + 28, true), x = v.getUint16(p + 30, true), c = v.getUint16(p + 32, true), local = v.getUint32(p + 42, true);
    if (dec.decode(b.subarray(p + 46, p + 46 + n)) === 'word/document.xml') {
      const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true), data = b.slice(start, start + size);
      const xml = method === 0 ? dec.decode(data) : await inflate(data);
      return xmlText(xml);
    }
    p += 46 + n + x + c;
  }
  throw new Error('not-docx');
}
const MAX_TEXT = 8_000_000;
async function inflate(data: Uint8Array<ArrayBuffer>): Promise<string> {
  const reader = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), dec = new TextDecoder(); let out = '';
  for (;;) { const { done, value } = await reader.read(); if (done) return out + dec.decode(); out += dec.decode(value, { stream: true }); if (out.length > MAX_TEXT) { await reader.cancel(); throw new Error('too-big'); } }
}
/** Word's XML to plain text: a line for each paragraph. */
export const xmlText = (xml: string) => xml.replace(/<w:tab\/>/g, ' ').replace(/<w:br\/?[^>]*>/g, '\n').replace(/<\/w:p>/g, '\n').replace(/<[^>]+>/g, '')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Math.min(0x10ffff, Number(n)))).replace(/&amp;/g, '&').replace(/\n{3,}/g, '\n\n').trim();
