// The lots mechanic (GAM-002, Appendix A.1): a hand of lots replaces dice everywhere. "The lot is cast into the lap;
// but the whole disposing thereof is of the LORD" (Proverbs 16:33, KJV).
// Fair and auditable: every game takes a seed, every draw is logged, and the same seed replays the same draws.
// For online rooms the host publishes sha256(seed) before play and the seed after (commit-reveal), so anyone can
// re-run the log and check nothing was swapped.

/** mulberry32: small, fast, good enough for games. Not for secrets. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const newSeed = () => (typeof crypto !== 'undefined' && crypto.getRandomValues ? crypto.getRandomValues(new Uint32Array(1))[0] : Math.floor(Math.random() * 2 ** 32));
/** Today's seed, the same on every phone: daily puzzles (Versle, Tribes, Patience of Job). */
export const daySeed = (d = new Date()) => { const s = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export type Draw<T> = { n: number; value: T; who?: string };
/** A seeded bag of lots with a public log of every draw. */
export class Lots {
  readonly seed: number;
  readonly log: Draw<unknown>[] = [];
  private r: () => number;
  constructor(seed = newSeed()) { this.seed = seed; this.r = rng(seed); }
  /** A number in [0, 1). Counts as a draw only through draw/pick/shuffle. */
  next() { return this.r(); }
  int(max: number) { return Math.floor(this.r() * max); }
  /** Draw one lot from the hand: every value equally likely. */
  draw<T>(values: readonly T[], who?: string): T { const value = values[this.int(values.length)]; this.log.push({ n: this.log.length + 1, value, who }); return value; }
  /** Draw several lots at once (Manna draws six). */
  drawMany<T>(values: readonly T[], k: number, who?: string): T[] { return Array.from({ length: k }, () => this.draw(values, who)); }
  /** Fisher–Yates, seeded. */
  private mix<T>(xs: readonly T[]): T[] { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = this.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  /** A new array in a random order. Logged as one draw: the whole order. */
  shuffle<T>(xs: readonly T[]): T[] { const value = this.mix(xs); this.log.push({ n: this.log.length + 1, value }); return value; }
  /** `k` different values, each logged as its own draw. */
  pick<T>(xs: readonly T[], k: number): T[] { const got = this.mix(xs).slice(0, k); for (const value of got) this.log.push({ n: this.log.length + 1, value }); return got; }
}
export const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
/** The lot values most board games use: 1 to 6, like a die, drawn as straws. */
export const SIX = range(1, 6);

/** Commit-reveal for online play: publish commit(seed) first, the seed at the end. */
export async function commit(seed: number): Promise<string> {
  const bytes = new TextEncoder().encode(`verse-lots:${seed}`);
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
export const verifyCommit = async (seed: number, hash: string) => (await commit(seed)) === hash;
