// Which word is being read (BIB-013). The phone's own voice says so as it goes. Heart only hands back sound, so her words are
// placed by listening for her pauses: a pause is pinned to the punctuation it belongs to, and the words between two pauses
// share that time by how long they take to say. Words are counted, not measured in letters, so the same count finds them on
// the page. Recorded narrators give neither, so those still follow verse by verse.

/** The words of a text, split the same way here and on the page. Paragraph marks are never read out. */
export const wordsIn = (text: string) => [...text.matchAll(/[^\s¶]+/g)].map((m) => ({ word: m[0], at: m.index, end: m.index + m[0].length }));
/** The word a voice has reached, from its place in the text. -1 before the first. */
export const wordAt = (text: string, charIndex: number) => { const w = wordsIn(text); let i = w.length - 1; while (i >= 0 && w[i].at > charIndex) i--; return i; };

/** Roughly how long a word takes to say: a beat per vowel sound, and a little for being a word at all. */
const beats = (w: string) => 0.6 + 2 * (w.match(/\d/g) ?? []).length + Math.max(1, (w.toLowerCase().replace(/e\b/, '').match(/[aeiouy]+/g) ?? []).length);
const STOPS = /[.,;:!?—–][”’"')\]]*$/;

/** The silences inside a recording, and where the voice starts and stops, in seconds. */
export function silences(pcm: Float32Array, rate: number, least = 0.11): { from: number; to: number; gaps: [number, number][] } {
  const step = Math.max(1, Math.round(rate * 0.02)), loud: number[] = [];
  for (let i = 0; i < pcm.length; i += step) { let e = 0; const n = Math.min(step, pcm.length - i); for (let j = 0; j < n; j++) e += pcm[i + j] ** 2; loud.push(Math.sqrt(e / n)); }
  const floor = Math.max(0.0015, loud.reduce((a, b) => Math.max(a, b), 0) * 0.05), on = loud.map((x) => x > floor), first = on.indexOf(true), last = on.lastIndexOf(true), s = step / rate;
  if (first < 0) return { from: 0, to: pcm.length / rate, gaps: [] };
  const gaps: [number, number][] = [];
  for (let i = first; i <= last; i++) if (!on[i]) { let j = i; while (!on[j]) j++; if ((j - i) * s >= least) gaps.push([i * s, j * s]); i = j; }
  return { from: first * s, to: Math.min(pcm.length / rate, (last + 1) * s), gaps };
}

/** When each word starts, in seconds from the beginning of the recording. */
export function wordStarts(text: string, pcm: Float32Array, rate: number): number[] {
  const words = wordsIn(text); if (!words.length) return [];
  const { from, to, gaps } = silences(pcm, rate), cost = words.map((w) => beats(w.word)), all = cost.reduce((a, b) => a + b, 0);
  const talking = to - from - gaps.reduce((a, [x, y]) => a + y - x, 0);
  // Where each stop should fall if she spoke evenly, counting only the time she is talking.
  const stops: { after: number; at: number }[] = []; let sum = 0;
  words.forEach((w, i) => { sum += cost[i]; if (i < words.length - 1 && STOPS.test(w.word)) stops.push({ after: i, at: (sum / all) * talking }); });
  let quiet = 0; const rests = gaps.map(([a, b]) => { const at = a - from - quiet; quiet += b - a; return { a, b, at }; });
  // Pair pauses with stops in order, leaving out whichever fit nothing: least total distance, a second at most.
  const FAR = 1, best = Array.from({ length: stops.length + 1 }, () => new Array<number>(rests.length + 1).fill(0));
  for (let i = stops.length - 1; i >= 0; i--) for (let j = rests.length - 1; j >= 0; j--) best[i][j] = Math.max(best[i + 1][j], best[i][j + 1], FAR - Math.abs(stops[i].at - rests[j].at) + best[i + 1][j + 1]);
  const pins: { after: number; a: number; b: number }[] = [];
  for (let i = 0, j = 0; i < stops.length && j < rests.length;) { if (best[i][j] === best[i + 1][j]) i++; else if (best[i][j] === best[i][j + 1]) j++; else { pins.push({ after: stops[i].after, a: rests[j].a, b: rests[j].b }); i++; j++; } }
  const out: number[] = []; let i = 0, t = from;
  for (const p of [...pins, { after: words.length - 1, a: to, b: to }]) {
    const part = cost.slice(i, p.after + 1), whole = part.reduce((a, b) => a + b, 0), long = p.a - t; let done = 0;
    for (const c of part) { out.push(t + (done / whole) * long); done += c; }
    i = p.after + 1; t = p.b;
  }
  return out;
}

/** Says when each word is reached, by a clock of what has been heard so far. Asked each time, so a busy phone skips a word
 *  instead of falling behind. Hands back a way to stop. */
export function followWords(at: number[], heard: () => number, say: (word: number) => void): () => void {
  let tick: ReturnType<typeof setTimeout> | undefined;
  const from = (first: number) => {
    const now = heard(); let w = first; while (w + 1 < at.length && at[w + 1] <= now) w++;
    const reached = at[w] <= now; if (reached) say(w);
    const next = reached ? w + 1 : w; if (next < at.length) tick = setTimeout(() => from(next), Math.max(15, (at[next] - now) * 1000));
  };
  if (at.length) from(0);
  return () => clearTimeout(tick);
}

// ── On the page. The word is painted with the browser's own highlighter, so nothing in the text is moved or rebuilt and
// screen readers hear no change. Older browsers without it keep the verse highlight.
const NAME = 'spoken';
const paints = () => typeof CSS !== 'undefined' && 'highlights' in CSS && typeof Highlight !== 'undefined';
/** The nth word inside an element, wherever the red letters or line breaks split it. */
export function wordRange(el: Node, n: number): Range | null {
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), nodes: { node: Text; at: number }[] = []; let text = '';
  while (walk.nextNode()) { const node = walk.currentNode as Text; nodes.push({ node, at: text.length }); text += node.data; }
  const w = wordsIn(text)[n]; if (!w) return null;
  const find = (i: number) => { let k = nodes.length - 1; while (nodes[k].at > i) k--; return nodes[k]; };
  const a = find(w.at), b = find(w.end - 1), r = document.createRange(); r.setStart(a.node, w.at - a.at); r.setEnd(b.node, w.end - b.at); return r;
}
export function paintWord(el: Node | null | undefined, n: number) {
  if (!paints()) return; const r = el && n >= 0 ? wordRange(el, n) : null;
  if (r) CSS.highlights.set(NAME, new Highlight(r)); else CSS.highlights.delete(NAME);
}
export const clearWord = () => { if (paints()) CSS.highlights.delete(NAME); };
