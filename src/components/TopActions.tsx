import { useNavigate } from 'react-router-dom';
import { Avatar } from './Avatar';
import { Icon } from './Icons';
import { usePersist } from '../lib/store';

/** The same three header actions on every main screen: search everything, notifications, and You (profile + settings). */
export default function TopActions({ search = true, bell = true, avatar = true }: { search?: boolean; bell?: boolean; avatar?: boolean }) {
  const go = useNavigate();
  const [unread] = usePersist<number>('unread', 0);
  return <div className="top-actions">
    {search && <button className="icon-btn" aria-label="Search Verse" onClick={() => go('/search')}><Icon n="search" /></button>}
    {bell && <button className="icon-btn bell" aria-label={unread ? `Notifications, ${unread} new` : 'Notifications'} onClick={() => go('/notifications')}><Icon n="bell" />{unread > 0 && <span className="dot" aria-hidden="true" />}</button>}
    {avatar && <button className="avatar-btn" aria-label="You: profile and settings" onClick={() => go('/you')}><Avatar size={52} /></button>}
  </div>;
}

/** Back + title bar for the secondary pages (You, Notifications, Search). */
export function SubHeader({ title }: { title: string }) {
  const go = useNavigate();
  return <header className="sub-hdr">
    <button className="icon-btn" aria-label="Back" onClick={() => (window.history.length > 1 ? go(-1) : go('/today'))}><span aria-hidden="true" style={{ fontSize: 34, lineHeight: 1 }}>‹</span></button>
    <h1 className="title-xl">{title}</h1>
    <span style={{ width: 48 }} />
  </header>;
}
