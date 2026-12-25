import { useEffect, useRef, useState } from 'react';
import { noticed, type Need } from './notice';

/** What was noticed, in which of the things being written, and how to put it away. */
export type Care = { need?: Need; at: number; away: () => void };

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
  const [found, setFound] = useState<{ need: Need; at: number }>(), last = useRef<string[]>([]);
  const all = JSON.stringify(parts);
  useEffect(() => {
    const drop = (n: Need) => setFound((f) => (f?.need === n ? undefined : f));
    holders.add(drop);
    return () => { holders.delete(drop); };
  }, []);
  useEffect(() => {
    const now = JSON.parse(all) as string[];
    const judge = (words: string[]) => {
      const needs = words.map(noticed), need = (['self', 'hurt'] as const).find((n) => needs.includes(n) && Date.now() > (away[n] ?? 0));
      // It stays where it is, unless something more dangerous turns up.
      if (need) setFound((f) => (f && (f.need === need || f.need === 'self') ? f : { need, at: needs.indexOf(need) }));
    };
    // Words that were sent or closed before the pause below are judged as they were.
    const before = last.current; last.current = now;
    if (before.some((t, i) => t.trim() && !now[i]?.trim())) judge(before);
    if (!now.some((t) => t.trim())) return;
    const id = setTimeout(() => { judge(now); last.current = []; }, 700); // a pause, so half a sentence isn't judged. Judged once, it's done
    return () => clearTimeout(id);
  }, [all]);
  return { need: found?.need, at: found?.at ?? 0, away: () => { if (found) putAway(found.need); } };
}
