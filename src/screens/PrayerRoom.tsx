import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Tip } from '../ui/Tip';
import { usePersist } from '../lib/store';
import { play } from '../lib/sound';
import { notify, TitleBar } from '../ui/kit';
import { gaps, nextSlots, slotLabel, slotStart } from '../lib/connect/room';
import { joinSlot, leaveSlot, roomCounts } from '../lib/connect/cloud';
import { CommunityGate, OFFLINE, useCommunity } from './connect/common';

// 24/7 Prayer Room (CON-008): sign up for an hour so that somewhere in the world someone is always praying.
// Reminders are in-app for now (RoomReminders below); push comes with the planned Cloudflare Worker.
export default function PrayerRoom() {
  const go = useNavigate();
  const c = useCommunity();
  const ready = c.state === 'ready' ? c : null;
  const [ids, setIds] = useState(() => nextSlots(Date.now(), 24));
  const [counts, setCounts] = useState<Record<string, number> | null>(null);
  const [mine, setMine] = usePersist<string[]>('room-mine', []);
  const [busy, setBusy] = useState('');
  useEffect(() => {
    if (!ready) return;
    const now = nextSlots(Date.now(), 24); setIds(now);
    roomCounts(now).then(setCounts).catch(() => { setCounts({}); notify(OFFLINE); });
  }, [ready?.uid]);
  const empty = counts ? gaps(ids, counts).length : 0;
  const toggle = async (id: string) => {
    if (!ready || busy) return;
    setBusy(id);
    const on = mine.includes(id);
    try {
      if (on) { await leaveSlot(ready.uid, id); setMine(mine.filter((x) => x !== id)); setCounts((c) => c && { ...c, [id]: Math.max(0, (c[id] ?? 1) - 1) }); }
      else { const added = await joinSlot(ready.uid, id); play('success'); setMine([...mine.filter((x) => slotStart(x) + 36e5 > Date.now()), id]); if (added) setCounts((c) => c && { ...c, [id]: (c[id] ?? 0) + 1 }); notify(`You're in for ${slotLabel(id)}. Verse will remind you here when it starts.`); }
    } catch { notify(OFFLINE); } finally { setBusy(''); }
  };
  return <div className="scr"><div className="scr-in">
    <TitleBar title="Prayer Room" info="Take an hour. Somebody in another time zone has the next one. Between us, the room is never empty." lead={<button className="ibtn" aria-label="Back" onClick={() => go('/connect')}><ArrowLeft size={20} /></button>} />
    {!ready ? <CommunityGate c={c} what="the Prayer Room" /> : counts === null ? <p className="hint" role="status">Loading…</p> : <>
      <div className="day-lights" role="img" aria-label={`${ids.length - empty} of the next ${ids.length} hours have someone praying.`}>{ids.map((id) => <i key={id} data-on={(counts[id] ?? 0) > 0} data-mine={mine.includes(id)} />)}</div>
      <div className="day-ends"><span>Now</span><span>{empty ? `${empty} hour${empty === 1 ? '' : 's'} still dark` : 'Every hour is lit'} <Tip about="these hours" text="A lit hour has someone praying in it, and a white one is yours. Times are in your time zone. Only counts are shown, never names." /></span><span>+24 h</span></div>
      <ul className="slot-list">{ids.map((id) => {
        const on = mine.includes(id), n = counts[id] ?? 0, now = slotStart(id) <= Date.now();
        return <li key={id} className={`slot${on ? ' mine' : ''}`}>
          <span className="when">{now ? 'Now · ' : ''}{slotLabel(id)}<br /><span className="n">{n ? `${n} praying` : 'Nobody yet'}</span></span>
          <button className={on ? 'btn-ghost' : 'btn-sunset'} style={{ padding: '0 16px' }} disabled={busy === id} aria-pressed={on} onClick={() => toggle(id)}>{on ? 'Leave' : 'Take it'}</button>
        </li>;
      })}</ul>
    </>}
  </div></div>;
}
