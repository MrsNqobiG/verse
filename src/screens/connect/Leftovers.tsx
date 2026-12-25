import { useCallback, useEffect, useRef, useState } from 'react';
import { answer, finishAll } from '../../lib/study/leaving';
import { onUnfinished, unfinished, type Unfinished } from '../../lib/study/leavingNotes';
import { notify, tap } from '../../ui/kit';

/** STU-102: what is left to do after leaving a group. A last look that didn't get through says so and offers another. If
 *  there is something newer than the leave, the person decides about it. */
export function Leftovers({ uid }: { uid: string }) {
  const [list, setList] = useState(() => unfinished(uid)), [busy, setBusy] = useState(true), running = useRef(0);
  const [names, setNames] = useState<Record<string, string>>({}); // looked up, not kept on the phone
  const look = useCallback(async () => { running.current++; setBusy(true); await finishAll(uid); setList(unfinished(uid)); if (!--running.current) setBusy(false); }, [uid]);
  // One look for each new one, also when it turns up while this screen is open. After that it's up to the person.
  useEffect(() => {
    const seen = new Set<string>();
    const check = () => {
      const now = unfinished(uid), fresh = now.filter((x) => !seen.has(x.try));
      setList(now); fresh.forEach((x) => seen.add(x.try)); if (fresh.length) void look();
      for (const { gid } of fresh) import('../../lib/chat').then((c) => c.getGroup(gid)).then((g) => { if (g) setNames((n) => ({ ...n, [gid]: g.name })); }).catch(() => {});
    };
    check(); return onUnfinished(check);
  }, [uid, look]);
  const name = (gid: string) => names[gid] ?? 'a group you left';
  const say = async (x: Unfinished, all: boolean) => {
    running.current++; setBusy(true);
    try { if (await answer(x, all) === 'back') notify("You're in that group again, so nothing was deleted. You can delete things there yourself."); }
    catch { notify("That didn't go through. Check your connection and try again."); }
    setList(unfinished(uid)); if (!--running.current) setBusy(false);
  };
  const waiting = list.filter((x) => !x.upTo), from = waiting.map((x) => name(x.gid)).join(', ');
  return <>
    {waiting.length > 0 && <div className="note-card" role="status">
      <p>{busy ? `Checking that nothing of yours stayed behind in ${from}…` : `We couldn't check that everything of yours is gone from Study together in ${from}. Check your connection, then let us look once more.`}</p>
      <button className="btn quiet" disabled={busy} onClick={() => { tap(); void look(); }}>Check again</button>
    </div>}
    {list.filter((x) => x.upTo).map((x) => <div key={x.gid} className="note-card" role="status">
      <p>{`We deleted your Study things in ${name(x.gid)}, like you asked. But something of yours there is newer than that. You may have added it on another phone just before you were out, or later, if you went back. Should it go too?`}</p>
      <div className="set-actions">
        <button className="btn quiet" disabled={busy} onClick={() => { tap(); void say(x, true); }}>Delete it too</button>
        <button className="btn quiet" disabled={busy} onClick={() => { tap(); void say(x, false); }}>Leave it there</button>
      </div>
    </div>)}
  </>;
}
