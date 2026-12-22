// References as people say them (BIB-031, BIB-033, BIB-036): "John three sixteen", "First Corinthians chapter 13 verse 4",
// "Psalm one hundred and nineteen". Used by the mic, voice control and sermon listening.
import { BOOKS, matchBook, type Ref } from '../bible';

const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const small = (w: string) => ONES.indexOf(w);
const tens = (w: string) => { const i = TENS.indexOf(w); return i < 0 ? 0 : (i + 2) * 10; };

/** Turn number words into digits, keeping separately spoken numbers apart: "three sixteen" is 3 16, "twenty three" is 23. */
export function digits(text: string): string {
  const w = text.toLowerCase().replace(/[-–—]/g, ' ').replace(/[^a-z0-9:' ]+/g, ' ').split(/\s+/).filter(Boolean), out: string[] = [];
  for (let i = 0; i < w.length;) {
    let n = -1, at = i;
    const upTo99 = () => { const t = tens(w[at]); if (t) { at++; const o = small(w[at] ?? ''); if (o > 0 && o < 10) { at++; return t + o; } return t; } const s = small(w[at] ?? ''); if (s >= 0) { at++; return s; } return -1; };
    n = upTo99();
    if (w[at] === 'hundred' && (n > 0 || (w[at - 1] === 'a'))) { at++; let h = Math.max(n, 1) * 100; const save = at; if (w[at] === 'and') at++; const rest = upTo99(); if (rest > 0) h += rest; else at = save; n = h; }
    if (n >= 0) { out.push(String(n)); i = at; } else { out.push(w[i]); i++; }
  }
  return out.join(' ').replace(/\ba 100\b/g, '100');
}

const NAMES = BOOKS.map(([b]) => b.toLowerCase().replace(/^[123] /, ''));
const UNIQUE = [...new Set([...NAMES, 'psalm', 'song of songs', 'revelations'])].sort((a, b) => b.length - a.length);
const ORDINAL: Record<string, string> = { first: '1', second: '2', third: '3', '1st': '1', '2nd': '2', '3rd': '3', 1: '1', 2: '2', 3: '3' };
// Said aloud, these are also ordinary words or names, so a bare number after them must come with "chapter" or a verse.
const PLAIN = new Set(['mark', 'john', 'james', 'job', 'acts', 'numbers', 'judges', 'kings', 'peter', 'samuel', 'daniel', 'joel', 'amos', 'ruth', 'esther', 'titus', 'luke', 'matthew', 'joshua']);
const RE = new RegExp(`(?:\\b(first|second|third|1st|2nd|3rd|[123])\\s+)?\\b(${UNIQUE.join('|')})\\b\\s*(chapter\\s+)?(\\d{1,3})(?:\\s*(?::|,|\\s)\\s*(?:and\\s+)?(verses?\\s+|v\\s+)?(\\d{1,3})(?:\\s*(?:to|through|until|and)\\s*(\\d{1,3}))?)?`, 'g');

/** Every reference named in running speech, in order. */
export function spokenRefs(text: string): Ref[] {
  const said = digits(text), out: Ref[] = [];
  for (const m of said.matchAll(RE)) {
    const [, ord, name, chap, c, , v, end] = m;
    const book = matchBook(`${ord ? ORDINAL[ord] + ' ' : ''}${name}`).find((b) => norm(b).endsWith(norm(name === 'psalm' ? 'psalms' : name === 'song of songs' ? 'song of solomon' : name === 'revelations' ? 'revelation' : name))) ?? (ord ? matchBook(name)[0] : undefined);
    const n = BOOKS.find(([b]) => b === book)?.[1]; if (!book || !n) continue;
    let chapter = +c, verse = v ? +v : undefined, verseEnd = end ? +end : undefined;
    // "John 316": recognisers often run chapter and verse together.
    if (chapter > n && !verse) { const s = c; const cut = [1, 2].map((k) => [+s.slice(0, k), +s.slice(k)]).find(([a, b]) => a >= 1 && a <= n && b >= 1 && b <= 176); if (!cut) continue; [chapter, verse] = cut; }
    if (chapter < 1 || chapter > n) continue;
    if (!chap && !verse && PLAIN.has(name) && !ord) continue;
    if (verse !== undefined && (verse < 1 || verse > 176)) verse = undefined;
    if (verseEnd !== undefined && (verse === undefined || verseEnd <= verse)) verseEnd = undefined;
    out.push({ book, chapter, verse, verseEnd });
  }
  return out;
}
const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');
