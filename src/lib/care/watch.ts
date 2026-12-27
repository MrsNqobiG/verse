import { needsIn, type Need } from './notice';

// Putting a card away keeps it away for ten minutes: on that screen whatever they write, and on every other screen for the same
// words. New words somewhere else still bring it up. Only the sentences that brought it up are held, in memory, and they
// go when the ten minutes are up whether or not anyone writes again.
const TEN = 600_000;
let answered: { need: Need; line: string; until: number }[] = [];
const expire = () => { answered = answered.filter((a) => a.until > Date.now()); };
/** For tests: how many sentences are held. */
export const held = () => answered.length;
const linesOf = (t: string) => t.split(/[.!?\n]+/).map((x) => x.trim().toLowerCase()).filter(Boolean);
/** The sentences that sound like danger of this kind, and none of the rest. */
const behind = (n: Need, words: string) => linesOf(words).filter((l) => needsIn(l).includes(n));
/** Whether there is danger of this kind in these words beyond what a card was already put away for. */
function isNew(n: Need, words: string): boolean {
  expire();
  const known = new Set(answered.filter((a) => a.need === n).map((a) => a.line));
  return !known.size || needsIn(linesOf(words).filter((l) => !known.has(l)).join('. ')).includes(n);
}
/** Every place that may be holding a card: putting one away puts it away wherever it came from the same words. */
const holders = new Set<(n: Need) => void>();
/** The kinds of danger noticed, each with the number of the box it came from. */
export type Cards = Partial<Record<Need, number>>;

/** Watches one screen's writing, and calls `show` when its cards change (SUP-009). Nothing here is ever stored. */
export function careWatch(show: (c: Cards) => void) {
  const why: Partial<Record<Need, string[]>> = {}, quiet: Partial<Record<Need, number>> = {}; // the sentences behind each card showing, and how long this screen leaves that kind alone
  let cards: Cards = {}, waiting: string[] = [], from = '', timer: ReturnType<typeof setTimeout> | undefined;
  const set = (n: Need, at?: number) => { if (at === undefined) delete why[n]; if (cards[n] !== at) { cards = { ...cards, [n]: at }; show(cards); } };
  const drop = (n: Need) => { if (cards[n] !== undefined && !isNew(n, (why[n] ?? []).join('. '))) set(n); };
  const judge = (words: string[]) => {
    const needs = words.map(needsIn);
    // Each kind is kept with the box it came from, and the most dangerous shows. Putting that one away brings up the other.
    for (const n of ['self', 'hurt'] as const) {
      if (cards[n] !== undefined || Date.now() <= (quiet[n] ?? 0)) continue;
      const at = needs.findIndex((x, i) => x.includes(n) && isNew(n, words[i]));
      if (at >= 0) { why[n] = behind(n, words[at]); set(n, at); }
    }
  };
  return {
    /** Starts hearing about cards put away elsewhere. Call what it returns when the screen goes. */
    open() { holders.add(drop); return () => { holders.delete(drop); clearTimeout(timer); }; },
    /** What the boxes say now, and which page they belong to. */
    write(now: string[], page = '') {
      clearTimeout(timer);
      // Words that were sent, closed or swapped for another page's before the pause below are judged as they were.
      const before = waiting, left = page !== from; waiting = now; from = page;
      if (left || before.some((t, i) => t.trim() && !now[i]?.trim())) judge(before);
      if (now.some((t) => t.trim())) timer = setTimeout(() => { judge(now); waiting = []; }, 700); // a pause, so half a sentence isn't judged. Judged once, it's done
    },
    judge,
    putAway(n: Need) {
      const until = Date.now() + TEN; quiet[n] = until;
      answered.push(...(why[n] ?? []).map((line) => ({ need: n, line, until }))); setTimeout(expire, TEN);
      set(n); holders.forEach((d) => d(n));
    },
  };
}
