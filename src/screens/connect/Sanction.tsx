import { useEffect, useState } from 'react';
import { Flag } from 'lucide-react';
import { mySanction, type Sanction } from '../../lib/chat';

/** SAFE-005: tell people plainly when a moderator has acted on their account. Used by the chat and by Study together. */
export function useSanction(uid: string | undefined) {
  const [s, setS] = useState<Sanction | null>(null);
  useEffect(() => { let live = true; setS(null); if (uid) void mySanction(uid).then((x) => { if (live) setS(x); }); return () => { live = false; }; }, [uid]);
  return s;
}
export function SanctionNote({ s }: { s: Sanction | null }) {
  if (!s || s.kind === 'lifted' || (s.kind === 'suspend' && (s.until ?? 0) < Date.now())) return null;
  const why = s.reason ? ` Reason: ${s.reason}` : '';
  return <p className="note-card" role="status"><Flag size={16} aria-hidden="true" />{s.kind === 'warn'
    ? `A moderator sent you a warning about something in chat.${why}`
    : s.kind === 'suspend' ? `Your chat is paused until ${new Date(s.until!).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}.${why}`
    : `Your chat has been closed by the Verse team.${why}`}</p>;
}
