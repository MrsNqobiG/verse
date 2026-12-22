// Live listening (BIB-036): what a speaker says goes in as text, verses come out with the time they were heard.
import type { Ref } from '../bible';
import { heardWell, tokens, type Match } from './fuzzy';
import { spokenRefs } from './spoken';

export type Heard = { ref: Ref; at: number; how: 'named' | 'read'; words: string; version?: string };
export const WINDOW = 22;
/** Overlapping stretches of speech to look up: a reading rarely starts and stops where the recogniser does. */
export function windows(words: string[], size = WINDOW, step = 8): string[] {
  if (words.length <= size) return words.length >= 5 ? [words.join(' ')] : [];
  const out: string[] = []; for (let i = 0; i < words.length; i += step) { const w = words.slice(i, i + size); if (w.length < 8) break; out.push(w.join(' ')); if (i + size >= words.length) break; }
  return out;
}
const key = (r: Ref) => `${r.book} ${r.chapter}:${r.verse ?? ''}`;

export class Sermon {
  list: Heard[] = []; private tail: string[] = [];
  constructor(private find: (said: string) => Promise<Match[]>, private start = Date.now()) {}
  /** Add one finished piece of speech. Returns the verses that are new. */
  async hear(said: string, now = Date.now()): Promise<Heard[]> {
    const at = Math.max(0, now - this.start), fresh: Heard[] = [];
    const add = (h: Heard) => { if (!this.seen(h)) { this.list.push(h); fresh.push(h); } };
    for (const ref of spokenRefs(said)) add({ ref, at, how: 'named', words: said });
    const words = [...this.tail, ...tokens(said)]; this.tail = words.slice(-10);
    for (const w of windows(words)) {
      const [m, next] = await this.find(w);
      if (m && heardWell(w, m, next)) add({ ref: { book: m.book, chapter: m.chapter, verse: m.verse }, at, how: 'read', words: m.text, version: m.v });
    }
    return fresh;
  }
  /** The same verse again within three minutes is the same reading. Naming a chapter, then reading it, lists both. */
  private seen(h: Heard) { return this.list.some((x) => key(x.ref) === key(h.ref) && h.at - x.at < 180_000); }
}
export const clock = (ms: number) => { const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(s % 60).padStart(2, '0')}`; };
