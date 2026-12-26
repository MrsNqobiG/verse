import { needsIn, type Need } from './notice';

// Put away once, the same card stays away for ten minutes on every screen, then may come back for new words.
const away: Partial<Record<Need, number>> = {};
/** Every place that may be holding a card: putting one away puts it away in all of them. */
const holders = new Set<(n: Need) => void>();
/** The kinds of danger noticed, each with the number of the box it came from. */
export type Cards = Partial<Record<Need, number>>;

/** Watches one screen's writing, and calls `show` when its cards change (SUP-009). Nothing here is ever stored. */
export function careWatch(show: (c: Cards) => void) {
  let cards: Cards = {}, waiting: string[] = [], from = '', timer: ReturnType<typeof setTimeout> | undefined;
  const set = (n: Need, at?: number) => { if (cards[n] !== at) { cards = { ...cards, [n]: at }; show(cards); } };
  const drop = (n: Need) => set(n);
  const judge = (words: string[]) => {
    const needs = words.map(needsIn);
    // Each kind is kept with the box it came from, and the most dangerous shows. Putting that one away brings up the other.
    for (const n of ['self', 'hurt'] as const) {
      const at = needs.findIndex((x) => x.includes(n));
      if (at >= 0 && cards[n] === undefined && Date.now() > (away[n] ?? 0)) set(n, at);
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
    putAway(n: Need) { away[n] = Date.now() + 600_000; holders.forEach((d) => d(n)); },
  };
}
