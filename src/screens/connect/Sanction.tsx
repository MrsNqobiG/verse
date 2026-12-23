import { useCallback, useEffect, useState } from 'react';
import { Flag } from 'lucide-react';
import { mySanction, type Sanction } from '../../lib/chat';
import { tap } from '../../ui/kit';

/** What we know about this person's standing. `failed` means the look-up didn't get through, which is not the same as "all clear". */
export type Standing = { s: Sanction | null; failed: boolean; retry: () => void };
const LONGEST = 2 ** 31 - 1; // the longest a browser timer can run, about 24 days

/** SAFE-005: tell people plainly when a moderator has acted on their account. Used by the chat and by Study together. */
export function useSanction(uid: string | undefined): Standing {
  const [s, setS] = useState<Sanction | null>(null), [failed, setFailed] = useState(false), [tries, setTries] = useState(0);
  const retry = useCallback(() => setTries((n) => n + 1), []);
  useEffect(() => {
    let live = true;
    setS(null); setFailed(false);
    if (uid) mySanction(uid).then((x) => { if (live) setS(x); }, () => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [uid, tries]);
  // A pause that runs out while the screen is open ends on time, without anyone having to reopen it.
  useEffect(() => {
    const left = s?.kind === 'suspend' ? (s.until ?? 0) - Date.now() : 0;
    if (left <= 0) return;
    const t = setTimeout(() => setS((x) => x && { ...x }), Math.min(left + 250, LONGEST));
    return () => clearTimeout(t);
  }, [s]);
  return { s, failed, retry };
}
export function SanctionNote({ of: { s, failed, retry } }: { of: Standing }) {
  if (failed) return <div className="note-card" role="status"><p>We couldn't check your chat account just now. Check your connection.</p><button className="btn quiet" onClick={() => { tap(); retry(); }}>Check again</button></div>;
  if (!s || s.kind === 'lifted' || (s.kind === 'suspend' && (s.until ?? 0) < Date.now())) return null;
  const why = s.reason ? ` Reason: ${s.reason}` : '';
  return <p className="note-card" role="status"><Flag size={16} aria-hidden="true" />{s.kind === 'warn'
    ? `A moderator sent you a warning about something in chat.${why}`
    : s.kind === 'suspend' ? `Your chat is paused until ${new Date(s.until!).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}.${why}`
    : `Your chat has been closed by the Verse team.${why}`}</p>;
}
