import { useCallback, useEffect, useState } from 'react';
import { finishAll, onUnfinished, unfinished } from '../../lib/study/leaving';
import { tap } from '../../ui/kit';

/** STU-102: the last look after leaving a group didn't get through. Says so, and offers to look again. */
export function Leftovers({ uid }: { uid: string }) {
  const [list, setList] = useState(() => unfinished(uid)), [busy, setBusy] = useState(true);
  const look = useCallback(async () => { setBusy(true); await finishAll(uid); setList(unfinished(uid)); setBusy(false); }, [uid]);
  useEffect(() => onUnfinished(() => setList(unfinished(uid))), [uid]);
  useEffect(() => { if (unfinished(uid).length) void look(); }, [uid, look]);
  if (!list.length) return null;
  const from = list.map((x) => x.name).join(', ');
  return <div className="note-card" role="status">
    <p>{busy ? `Checking that nothing of yours stayed behind in ${from}…` : `We couldn't check that everything of yours is gone from Study together in ${from}. Check your connection, then let us look once more.`}</p>
    <button className="btn quiet" disabled={busy} onClick={() => { tap(); void look(); }}>Check again</button>
  </div>;
}
