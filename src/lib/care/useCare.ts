import { useEffect, useState } from 'react';
import type { Need } from './notice';
import { careWatch, type Cards } from './watch';

/** What was noticed, in which of the things being written, and how to put it away. */
export type Care = { need?: Need; at: number; away: () => void; /** Judge exactly what was sent, whatever the box says by the time it has gone. */ sent: (words: string) => void };

/** Whether the last tap through to Get help was about being hurt. In memory only: an address stays in the phone's history
 *  for whoever picks it up next, and can be sent to our host on a reload (SUP-009, LEG-001). */
export const lastTap: { hurt: boolean } = { hurt: false };

/** Watches what someone is writing for words that sound like danger (SUP-009). Give it every box on the screen, each on its
 *  own, and keep it in the part of the screen that stays: then the card outlasts the box, until it's put away. Where the same
 *  boxes serve one page after another, say which `page` it is, so the last words on one aren't lost to the next. */
export function useCare(text: string | string[], page = ''): Care {
  const [cards, setCards] = useState<Cards>({}), [watch] = useState(() => careWatch(setCards));
  const all = JSON.stringify(typeof text === 'string' ? [text] : text);
  useEffect(() => watch.open(), [watch]);
  useEffect(() => watch.write(JSON.parse(all) as string[], page), [all, page, watch]);
  const need = cards.self !== undefined ? 'self' : cards.hurt !== undefined ? 'hurt' : undefined;
  return { need, at: (need && cards[need]) ?? 0, away: () => { if (need) watch.putAway(need); }, sent: (words) => watch.judge([words]) };
}
