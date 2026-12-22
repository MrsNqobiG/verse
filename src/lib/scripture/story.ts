// "Tell the story" (BIB-034, BIB-037): your own words against every section of the Berean Standard Bible, by meaning.
// The sections were turned into numbers once by scripts/build-passages.mjs; only the question is worked out on the phone.
import { stem, tokens } from './fuzzy';

export type Part = [string, number, number, number, string];
export type Index = { size: number; model: string; parts: Part[]; vecs: Int8Array };
export type Found = { code: string; chapter: number; verse: number; verseEnd: number; title: string; score: number };
const STOP = new Set('a an and the of to in on for by with who what when where that is was are were be his her he she it they guy man woman one story about bible jesus god'.split(' '));
const telling = (t: string) => new Set(tokens(t).filter((w) => !STOP.has(w)).map(stem));

/** How well a heading's own words fit what was asked, 0 to 1. */
export function titleFit(title: string, q: Set<string>): number { const t = telling(title); if (!t.size || !q.size) return 0; let n = 0; for (const w of t) if (q.has(w)) n++; return n / Math.min(t.size, q.size); }

/** Best sections for a question. With `vec` they are ranked by meaning, helped by the heading's words; without it, by the
 *  heading's words alone, which works before the model is on the phone. */
export function rankStories(ix: Index, question: string, vec: ArrayLike<number> | null, limit = 8): Found[] {
  const q = telling(question), out: Found[] = [];
  ix.parts.forEach(([code, chapter, verse, verseEnd, title], i) => {
    const fit = titleFit(title, q); let score = fit;
    if (vec) { let dot = 0; for (let k = 0, at = i * ix.size; k < ix.size; k++) dot += ix.vecs[at + k] * vec[k]; score = dot / 254 + fit * 0.12; }
    if (score > (vec ? 0.22 : 0.34)) out.push({ code, chapter, verse, verseEnd, title, score });
  });
  return out.sort((a, b) => b.score - a.score).slice(0, limit);
}
