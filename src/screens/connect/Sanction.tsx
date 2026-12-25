import { useCallback, useEffect, useState } from 'react';
import { Flag } from 'lucide-react';
import { blocks, watchSanction, type Sanction } from '../../lib/chat';
import { tap } from '../../ui/kit';

/** What we know about this person's standing. Until `known`, we're still asking. `failed` means the look-up didn't get
 *  through. Neither is the same as "all clear". */
export type Standing = { s: Sanction | null; known: boolean; failed: boolean; retry: () => void };
/** Nothing new can be posted: a moderator paused them, or we don't know yet that nobody did. */
export const holdsBack = (x: Standing) => !x.known || x.failed || blocks(x.s);
type Answer = Omit<Standing, 'retry'>;
const ASKING: Answer = { s: null, known: false, failed: false };
const LONGEST = 2 ** 31 - 1; // the longest a browser timer can run, about 24 days

/** SAFE-005: tell people plainly when a moderator has acted on their account. Used by the chat and by Study together. */
export function useSanction(uid: string | undefined): Standing {
  const [a, setA] = useState(ASKING), [tries, setTries] = useState(0), { s } = a;
  const retry = useCallback(() => setTries((n) => n + 1), []);
  useEffect(() => {
    let off: (() => void) | undefined, gone = false;
    const no = () => { if (!gone) setA({ s: null, known: true, failed: true }); };
    setA(ASKING);
    if (uid) watchSanction(uid, (x) => { if (!gone) setA({ s: x, known: true, failed: false }); }, no).then((f) => { if (gone) f(); else off = f; }).catch(no);
    return () => { gone = true; off?.(); };
  }, [uid, tries]);
  // A pause that runs out while the screen is open ends on time, without anyone having to reopen it.
  useEffect(() => {
    const left = s?.kind === 'suspend' ? (s.until ?? 0) - Date.now() : 0;
    if (left <= 0) return;
    const t = setTimeout(() => setA((x) => ({ ...x, s: x.s && { ...x.s } })), Math.min(left + 250, LONGEST));
    return () => clearTimeout(t);
  }, [s]);
  return { ...a, retry };
}
export function SanctionNote({ of: { s, known, failed, retry } }: { of: Standing }) {
  if (!known) return <p className="hint" role="status">Checking your chat account…</p>;
  if (failed) return <div className="note-card" role="status"><p>We couldn't check your chat account just now. Check your connection.</p><button className="btn quiet" onClick={() => { tap(); retry(); }}>Check again</button></div>;
  if (!s || s.kind === 'lifted' || (s.kind === 'suspend' && (s.until ?? 0) < Date.now())) return null;
  const why = s.reason ? ` Reason: ${s.reason}` : '';
  return <p className="note-card" role="status"><Flag size={16} aria-hidden="true" />{s.kind === 'warn'
    ? `A moderator sent you a warning about something in chat.${why}`
    : s.kind === 'suspend' ? `Your chat is paused until ${new Date(s.until!).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}.${why}`
    : `Your chat has been closed by the Verse team.${why}`}</p>;
}
