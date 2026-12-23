// "Tell the story" (BIB-034, BIB-037): your own words against every section of the Berean Standard Bible, by meaning.
// The sections were turned into numbers once by scripts/build-passages.mjs; only the question is worked out on the phone.
import { stem, tokens } from './fuzzy';
import { STOP } from './stop';

export type Part = [string, number, number, number, string];
export type Index = { size: number; model: string; parts: Part[]; vecs: Int8Array; words?: Set<string>[]; rare?: Map<string, number> };
export type Found = { code: string; chapter: number; verse: number; verseEnd: number; title: string; score: number };
const telling = (t: string) => new Set(tokens(t).filter((w) => !STOP.has(w)).map(stem));

/** How well a heading's own words fit what was asked, 0 to 1. */
export function titleFit(title: string, q: Set<string>): number { const t = telling(title); if (!t.size || !q.size) return 0; let n = 0; for (const w of t) if (q.has(w)) n++; return n / Math.min(t.size, q.size); }

/** Unpack the words of every section, and how telling each word is: one found in few sections says more. */
export function unpackWords(vocab: string[], nums: Uint16Array): { words: Set<string>[]; rare: Map<string, number> } {
  const words: Set<string>[] = [], seen = new Map<string, number>();
  for (let i = 0; i < nums.length;) { const n = nums[i++], set = new Set<string>(); for (const end = i + n; i < end; i++) { const w = vocab[nums[i]]; set.add(w); seen.set(w, (seen.get(w) ?? 0) + 1); } words.push(set); }
  return { words, rare: new Map([...seen].map(([w, n]) => [w, Math.log(1 + words.length / (1 + n))])) };
}

/** Best sections for a question, by its words and their headings; with `vec`, by meaning too. The weights were chosen on 16
 *  retold stories and checked on 16 others: the right place came first for 20 of the 32 and in the top eight for 30. */
export function rankStories(ix: Index, question: string, vec: ArrayLike<number> | null, limit = 8): Found[] {
  const q = telling(question), out: Found[] = []; const weigh = (w: string) => ix.rare?.get(w) ?? Math.log(1 + ix.parts.length);
  let all = 0; for (const w of q) all += weigh(w);
  ix.parts.forEach(([code, chapter, verse, verseEnd, title], i) => {
    const fit = titleFit(title, q), has = ix.words?.[i]; let said = 0;
    if (has && all) { for (const w of q) if (has.has(w)) said += weigh(w); said /= all; }
    let score = Math.max(fit, said);
    if (vec) { let dot = 0; for (let k = 0, at = i * ix.size; k < ix.size; k++) dot += ix.vecs[at + k] * vec[k]; score = dot / 254 + fit * 0.12 + said * 0.35; }
    else if (fit && said) score += 0.2 * Math.min(fit, said);
    if (score > (vec ? 0.3 : 0.5)) out.push({ code, chapter, verse, verseEnd, title, score });
  });
  return out.sort((a, b) => b.score - a.score).slice(0, limit);
}
