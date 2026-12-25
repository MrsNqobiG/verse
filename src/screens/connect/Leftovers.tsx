import { useCallback, useEffect, useRef, useState } from 'react';
import { finishAll, onUnfinished, unfinished } from '../../lib/study/leaving';
import { tap } from '../../ui/kit';

/** STU-102: the last look after leaving a group didn't get through. Says so, and offers to look again. */
export function Leftovers({ uid }: { uid: string }) {
  const [list, setList] = useState(() => unfinished(uid)), [busy, setBusy] = useState(true), running = useRef(0);
  const look = useCallback(async () => { running.current++; setBusy(true); await finishAll(uid); setList(unfinished(uid)); if (!--running.current) setBusy(false); }, [uid]);
  // One look for each new one, also when it turns up while this screen is open. After that it's up to the person.
  useEffect(() => {
    const seen = new Set<string>();
    const check = () => {
      const now = unfinished(uid), fresh = now.map((x) => `${x.gid} ${x.try}`).filter((k) => !seen.has(k));
      setList(now); fresh.forEach((k) => seen.add(k)); if (fresh.length) void look();
    };
    check(); return onUnfinished(check);
  }, [uid, look]);
  if (!list.length) return null;
  const from = list.map((x) => x.name || 'a group you left').join(', ');
  return <div className="note-card" role="status">
    <p>{busy ? `Checking that nothing of yours stayed behind in ${from}…` : `We couldn't check that everything of yours is gone from Study together in ${from}. Check your connection, then let us look once more.`}</p>
    <button className="btn quiet" disabled={busy} onClick={() => { tap(); void look(); }}>Check again</button>
  </div>;
}
