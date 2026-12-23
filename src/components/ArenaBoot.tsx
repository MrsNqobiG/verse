import { useEffect, useRef } from 'react';
import { useAccount } from '../lib/useAccount';
import { usePersist } from '../lib/store';
import { NO_PLACE } from '../lib/connect/wall';
import { countryName } from '../lib/connect/countries';
import { cardFix, NO_RELEASE, staysHidden, type Release } from '../lib/arena/discreet';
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
  const [released, setReleased] = usePersist<Release>('arena-release', NO_RELEASE);
  const known = useRef(joined);
  const queue = useRef(Promise.resolve());
  useEffect(() => {
    if (!uid) return;
    const letGo = !place.discreet && released.uid === uid;
    if (released.uid) setReleased(NO_RELEASE); // spent now, by this run alone
    // One at a time, and a failure never blocks the next. A lost point is not retried: we can't always tell whether the
    // first try got through, and counting it twice would be worse. So we say it plainly instead.
    const then = (f: () => Promise<unknown>, lost: () => string | false) => { queue.current = queue.current.then(f).then(() => {}, () => { const say = known.current.uid === uid && lost(); if (say) notify(say); }); };
    const know = (is: boolean, hidden: boolean) => { known.current = { uid: is ? uid : '', hidden }; setJoined(known.current); };
    const hidden = () => known.current.uid === uid && known.current.hidden;
    const load = async () => { const A = await import('../lib/arena/cloud'), c = await A.getCard(uid); know(!!c, staysHidden(place, hidden(), c)); return { A, c }; };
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
      const before = hidden(), { A, c } = await load();
      if (!c) return;
      let now: typeof c | null = c;
      const fix = cardFix(place, before, c, letGo);
      if (fix) now = await A.saveCard(uid, c, fix); // `hide` stops a phone that isn't discreet putting the country back
      else if (c.tidy) now = await A.tidyRows(uid);
      if (place.discreet && now?.cc) throw new Error('Another phone chose a country meanwhile');
      know(!!now, staysHidden(place, before, now));
    }, () => place.discreet ? !known.current.hidden && "Your country may still be showing in the Arena. We'll hide it when you're back online."
      : letGo && 'Your country is still hidden in the Arena. To show it again, choose it on your player card there.');
    mend();
    window.addEventListener('verse-game-done', game); window.addEventListener('verse-study-done', study); window.addEventListener('online', mend);
    return () => { window.removeEventListener('verse-game-done', game); window.removeEventListener('verse-study-done', study); window.removeEventListener('online', mend); };
  }, [uid, place.discreet, released.uid]);
  return null;
}
