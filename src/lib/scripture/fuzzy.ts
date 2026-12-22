// "Say it": find a verse from half-remembered words in any wording (BIB-033), and verses being read aloud (BIB-036).
// An index of word stems over public-domain Bibles on the phone (BIB-004). Rare words count for more, and words in the
// right order count for more again. Plain arithmetic: no model, no network.
export type Doc = { v: string; book: string; chapter: number; verse: number; text: string };
export type Match = Doc & { score: number; /** 0 to 1: how much of what was said is in this verse. */ cover: number };

const SMALL = new Set('a an and are as at be but by for from had has have he her him his i in into is it its me my not of on or our shall she so that the their them then there they this to unto upon us was we were which who will with ye you your thou thee thy o'.split(' '));
/** Older English forms are brought to today's, so "believeth on" finds "believes in". */
const OLD: Record<string, string> = { hath: 'have', doth: 'do', saith: 'say', spake: 'speak', spoke: 'speak', begat: 'father', begotten: 'only', gave: 'give', given: 'give', giveth: 'give', art: 'are', cometh: 'come', came: 'come', loved: 'love', dwelt: 'dwell', lieth: 'lie', maketh: 'make', made: 'make', leadeth: 'lead', led: 'lead', wept: 'weep', brethren: 'brother', brothers: 'brother' };
export function stem(word: string): string {
  const w = OLD[word] ?? word;
  if (w.length <= 3) return w;
  return w.replace(/'s$/, '').replace(/(ies|ieth|ied)$/, 'y').replace(/(sses)$/, 'ss').replace(/(eth|est|ing|edst|ed)$/, (m, _g, i: number) => (i >= 3 ? '' : m)).replace(/([^s])s$/, '$1').replace(/e$/, '').replace(/([bdgklmnprt])\1$/, '$1');
}
export const tokens = (t: string) => t.toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z' ]+/g, ' ').split(/\s+/).map((w) => w.replace(/^'+|'+$/g, '')).filter(Boolean);
const keys = (t: string) => tokens(t).map(stem);
const smallStems = new Set([...SMALL].map(stem));

export class Fuzzy {
  private docs: Doc[] = []; private words: string[][] = []; private post = new Map<string, number[]>();
  add(docs: Doc[]) {
    for (const d of docs) { const i = this.docs.length, w = keys(d.text); this.docs.push(d); this.words.push(w); for (const k of new Set(w)) { const p = this.post.get(k); if (p) p.push(i); else this.post.set(k, [i]); } }
  }
  get size() { return this.docs.length; }
  private idf(k: string) { const n = this.post.get(k)?.length ?? 0; return n ? Math.log(1 + this.docs.length / n) * (smallStems.has(k) ? 0.25 : 1) : 0; }
  /** Best verses for what was said, best first, one entry per verse with its closest wording. */
  search(said: string, limit = 12): Match[] {
    const q = keys(said); if (!q.length || !this.docs.length) return [];
    const uniq = [...new Set(q)], weight = new Map(uniq.map((k) => [k, this.idf(k)]));
    // A word no verse has still counts against the match, at the weight of a rare word, so chatter never scores highly.
    const total = uniq.reduce((n, k) => n + (weight.get(k) || (smallStems.has(k) ? 0.5 : Math.log(1 + this.docs.length) * 0.6)), 0);
    const score = new Map<number, number>();
    const strong = uniq.filter((k) => !smallStems.has(k));
    for (const k of strong.length ? strong : uniq) for (const i of this.post.get(k) ?? []) score.set(i, (score.get(i) ?? 0) + weight.get(k)!);
    const first = [...score].sort((a, b) => b[1] - a[1]).slice(0, 400);
    const scored = first.map(([i]) => {
      const w = this.words[i], have = new Set(w); let got = 0; for (const k of uniq) if (have.has(k)) got += weight.get(k)!;
      const cover = total ? got / total : 0, order = run(q, w), tight = Math.min(1, q.length / Math.max(1, w.length));
      return { ...this.docs[i], cover, score: cover * 0.62 + order * 0.3 + tight * cover * 0.08 };
    }).sort((a, b) => b.score - a.score);
    const seen = new Set<string>(), out: Match[] = [];
    for (const m of scored) { const k = `${m.book}${m.chapter}:${m.verse}`; if (seen.has(k)) continue; seen.add(k); out.push(m); if (out.length >= limit) break; }
    return out.filter((m) => m.score >= 0.18);
  }
}
/** Share of what was said that appears in order in the verse (longest common subsequence). */
export function run(q: string[], w: string[]): number {
  let prev = new Array(w.length + 1).fill(0);
  for (const a of q) { const cur = [0]; for (let j = 1; j <= w.length; j++) cur[j] = a === w[j - 1] ? prev[j - 1] + 1 : Math.max(prev[j], cur[j - 1]); prev = cur; }
  return q.length ? prev[w.length] / q.length : 0;
}
/** Sure enough to list as heard in a sermon: several telling words, most of them in the verse, in order. */
export const heardWell = (said: string, m: Match, next?: Match) => {
  const telling = new Set(keys(said).filter((k) => !smallStems.has(k)));
  const order = run(keys(said), keys(m.text));
  return telling.size >= 4 && m.cover >= 0.62 && order >= 0.55 && (!next || m.score - next.score > 0.015 || m.cover >= 0.85);
};
