import { useEffect, useRef } from 'react';
import { useAccount } from '../lib/useAccount';
import { usePersist } from '../lib/store';
import { NO_PLACE } from '../lib/connect/wall';
import { countryName } from '../lib/connect/countries';
import { notify } from '../ui/kit';
import type { MyPlace } from '../screens/connect/common';

/** Listens for finished games and focus sessions and counts them, only for someone who has a player card and has left
 *  the board (or the study total) on. Everyone else sends nothing. Turning on discreet mode takes the flag off (DISC-001).
 *  It also finishes any card change whose board rows didn't follow, at each start and whenever the signal comes back.
 *  COST_FLAG: one read per start for signed-in people. */
export default function ArenaBoot() {
  const user = useAccount(), uid = user?.uid;
  const [place] = usePersist<MyPlace>('connect-place', { ...NO_PLACE, discreet: false });
  // Whose card this phone last saw, and whether its country was confirmed hidden. With no signal we can't ask, and
  // someone who never joined, or is already hidden, shouldn't be worried about it.
  const [joined, setJoined] = usePersist<{ uid: string; hidden: boolean }>('arena-joined', { uid: '', hidden: false });
  const known = useRef(joined);
  const queue = useRef(Promise.resolve());
  useEffect(() => {
    if (!uid) return;
    // One at a time, and a failure never blocks the next. A lost point is not retried: we can't always tell whether the
    // first try got through, and counting it twice would be worse. So we say it plainly instead.
    const then = (f: () => Promise<unknown>, lost: () => string | false) => { queue.current = queue.current.then(f).then(() => {}, () => { const say = known.current.uid === uid && lost(); if (say) notify(say); }); };
    const know = (is: boolean, hidden: boolean) => { known.current = { uid: is ? uid : '', hidden }; setJoined(known.current); };
    const load = async () => { const A = await import('../lib/arena/cloud'), c = await A.getCard(uid); know(!!c, !!c && place.discreet && !c.cc && !!c.hide && !c.tidy); return { A, c }; };
    const game = (e: Event) => {
      if ((e as CustomEvent<{ computer?: boolean } | null>).detail?.computer) return; // practice never counts
      const id = new URLSearchParams(location.search).get('game'); // the shelf's id, which is the board's
      if (id) then(async () => {
        const { A, c } = await load();
        if (c && await A.postSolo(uid, c, id)) notify(c.cc ? `+1 point for you and ${countryName(c.cc)}.` : '+1 point on the leaderboard.');
      }, () => "We couldn't confirm your leaderboard point for that game. Check your signal before the next one.");
    };
    const study = (e: Event) => {
      const min = Number((e as CustomEvent<{ minutes?: number }>).detail?.minutes);
      if (min > 0) then(async () => { const { A, c } = await load(); if (c) await A.postStudy(uid, c, min); }, () => "We couldn't confirm those minutes for your country. Your own record is safe on this phone.");
    };
    const mend = () => then(async () => {
      const hidHere = known.current.uid === uid && known.current.hidden, { A, c } = await load();
      if (!c) return;
      let now: typeof c | null = c;
      if (place.discreet && (c.cc || !c.hide)) now = await A.saveCard(uid, c, { cc: '', hide: true }); // `hide` stops a phone that isn't discreet putting it back
      else if (!place.discreet && hidHere && c.hide) now = await A.saveCard(uid, c, { hide: false }); // discreet mode was turned off on this phone
      else if (c.tidy) now = await A.tidyRows(uid);
      if (place.discreet && now?.cc) throw new Error('Another phone chose a country meanwhile');
      know(!!now, place.discreet && !!now);
    }, () => place.discreet && !known.current.hidden && "Your country may still be showing in the Arena. We'll hide it when you're back online.");
    mend();
    window.addEventListener('verse-game-done', game); window.addEventListener('verse-study-done', study); window.addEventListener('online', mend);
    return () => { window.removeEventListener('verse-game-done', game); window.removeEventListener('verse-study-done', study); window.removeEventListener('online', mend); };
  }, [uid, place.discreet]);
  return null;
}
