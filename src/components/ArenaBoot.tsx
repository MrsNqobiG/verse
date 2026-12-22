import { useEffect, useRef } from 'react';
import { useAccount } from '../lib/useAccount';
import { usePersist } from '../lib/store';
import { NO_PLACE } from '../lib/connect/wall';
import { countryName } from '../lib/connect/countries';
import { notify } from '../ui/kit';
import type { MyPlace } from '../screens/connect/common';

/** Listens for finished games and focus sessions and counts them, only for someone who has a player card and has left
 *  the board (or the study total) on. Everyone else sends nothing. Turning on discreet mode takes the flag off (DISC-001). */
export default function ArenaBoot() {
  const user = useAccount(), uid = user?.uid;
  const [place] = usePersist<MyPlace>('connect-place', { ...NO_PLACE, discreet: false });
  const queue = useRef(Promise.resolve());
  useEffect(() => {
    if (!uid) return;
    const then = (f: () => Promise<unknown>) => { queue.current = queue.current.then(f).then(() => {}, () => {}); }; // a lost point is never worth an error message
    const game = () => {
      const id = new URLSearchParams(location.search).get('game');
      if (id) then(async () => {
        const A = await import('../lib/arena/cloud'), c = await A.getCard(uid);
        if (c && await A.postSolo(uid, c, id)) notify(c.cc ? `+1 point for you and ${countryName(c.cc)}.` : '+1 point on the leaderboard.');
      });
    };
    const study = (e: Event) => {
      const min = Number((e as CustomEvent<{ minutes?: number }>).detail?.minutes);
      if (min > 0) then(async () => { const A = await import('../lib/arena/cloud'), c = await A.getCard(uid); if (c) await A.postStudy(uid, c, min); });
    };
    window.addEventListener('verse-game-done', game); window.addEventListener('verse-study-done', study);
    return () => { window.removeEventListener('verse-game-done', game); window.removeEventListener('verse-study-done', study); };
  }, [uid]);
  useEffect(() => {
    if (!uid || !place.discreet) return;
    let live = true;
    (async () => { const A = await import('../lib/arena/cloud'), c = await A.getCard(uid); if (live && c?.cc) await A.saveCard(uid, c, { cc: '' }); })()
      .catch(() => notify("Your country is still showing in the Arena. We'll hide it when you're back online."));
    return () => { live = false; };
  }, [uid, place.discreet]);
  return null;
}
