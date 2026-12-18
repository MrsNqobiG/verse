import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { SubHeader } from '../components/TopActions';
import { usePersist } from '../lib/store';

export type Note = { id: string; title: string; body: string; to: string; at: string };

/** Notifications inbox. Nothing is invented: it only lists things that really happened on this device. */
export default function Notifications() {
  const go = useNavigate();
  const [items] = usePersist<Note[]>('inbox', []);
  const [, setUnread] = usePersist<number>('unread', 0);
  useEffect(() => setUnread(0), []);
  return <div className="page bg-twilight" style={{ minHeight: '100dvh' }}><div className="page-inner">
    <SubHeader title="NOTIFICATIONS" />
    {items.length === 0 ? <section className="glass set-card empty">
      <h2>All quiet</h2>
      <p className="set-hint">Reminders you turn on in You will land here, and nothing else will.</p>
      <div className="set-actions"><button className="btn-ghost" onClick={() => go('/you')}>Reminder settings</button></div>
    </section> : <ul className="note-list">{items.map((n) =>
      <li key={n.id}><button className="glass set-card note" onClick={() => go(n.to)}><span className="set-label">{n.title}</span><span className="set-hint">{n.body}</span><span className="set-hint">{n.at}</span></button></li>)}</ul>}
  </div></div>;
}
