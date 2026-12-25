import { useEffect, useRef, useState } from 'react';
import { needsIn, type Need } from './notice';

/** What was noticed, in which of the things being written, and how to put it away. */
export type Care = { need?: Need; at: number; away: () => void; /** Judge exactly what was sent, whatever the box says by the time it has gone. */ sent: (words: string) => void };

// Put away once, the same card stays away for ten minutes on every screen, then may come back for new words.
const away: Partial<Record<Need, number>> = {};
/** Every place that may be holding a card: putting one away puts it away in all of them. */
const holders = new Set<(n: Need) => void>();
const putAway = (n: Need) => { away[n] = Date.now() + 600_000; holders.forEach((drop) => drop(n)); };
/** Whether the last tap through to Get help was about being hurt. In memory only: an address stays in the phone's history
 *  for whoever picks it up next, and can be sent to our host on a reload (SUP-009, LEG-001). */
export const lastTap: { hurt: boolean } = { hurt: false };

/** Watches what someone is writing for words that sound like danger (SUP-009). Give it every box on the screen, each on its
 *  own, and keep it in the part of the screen that stays: then the card outlasts the box, until it's put away. */
export function useCare(text: string | string[]): Care {
  const parts = typeof text === 'string' ? [text] : text;
  const [cards, setCards] = useState<Partial<Record<Need, number>>>({}), last = useRef<string[]>([]);
  const all = JSON.stringify(parts);
  useEffect(() => {
    const drop = (n: Need) => setCards((c) => ({ ...c, [n]: undefined }));
    holders.add(drop);
    return () => { holders.delete(drop); };
  }, []);
  const judge = (words: string[]) => {
    const needs = words.map(needsIn);
    // Each kind is kept with the box it came from, and the most dangerous shows. Putting that one away brings up the other.
    for (const n of ['self', 'hurt'] as const) {
      const at = needs.findIndex((x) => x.includes(n));
      if (at >= 0 && Date.now() > (away[n] ?? 0)) setCards((c) => (c[n] === undefined ? { ...c, [n]: at } : c));
    }
  };
  useEffect(() => {
    const now = JSON.parse(all) as string[];
    // Words that were sent or closed before the pause below are judged as they were.
    const before = last.current; last.current = now;
    if (before.some((t, i) => t.trim() && !now[i]?.trim())) judge(before);
    if (!now.some((t) => t.trim())) return;
    const id = setTimeout(() => { judge(now); last.current = []; }, 700); // a pause, so half a sentence isn't judged. Judged once, it's done
    return () => clearTimeout(id);
  }, [all]);
  const need = cards.self !== undefined ? 'self' : cards.hurt !== undefined ? 'hurt' : undefined;
  return { need, at: (need && cards[need]) ?? 0, away: () => { if (need) putAway(need); }, sent: (words) => judge([words]) };
}
