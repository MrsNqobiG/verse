import { useEffect } from 'react';
import { usePersist } from '../lib/store';
import { dueReminders, slotLabel, slotStart } from '../lib/connect/room';
import { addNotice } from '../lib/connect/notices';

/** CON-008 reminders while the app is open: when an hour you signed up for starts, a notice lands in your inbox. */
export default function RoomReminders() {
  const [mine, setMine] = usePersist<string[]>('room-mine', []);
  const [told, setTold] = usePersist<string[]>('room-told', []);
  useEffect(() => {
    if (!mine.length) return;
    const tick = () => {
      const due = dueReminders(mine, told);
      due.forEach((id) => addNotice('Your hour in the Prayer Room has started', `${slotLabel(id)}. Pray as the Spirit leads.`, '/connect'));
      const live = mine.filter((id) => slotStart(id) + 36e5 > Date.now());
      if (due.length) setTold([...told.filter((id) => live.includes(id)), ...due]);
      if (live.length !== mine.length) setMine(live);
    };
    tick(); const t = window.setInterval(tick, 30_000);
    return () => window.clearInterval(t);
  }, [mine, told]);
  return null;
}
