// Podcasts (MED-030): Apple's Christianity chart for your country, Apple's search, and episodes from the show's own
// feed. Follows stay on this device. Episode audio plays straight from the publisher, in the browser's own player.
import { useEffect, useState } from 'react';
import { ExternalLink, Headphones, Heart, Search } from 'lucide-react';
import { Sheet, notify, tap } from '../../ui/kit';
import { usePersist } from '../../lib/store';
import { chart, episodes, FEEDS_URL, search, type Show } from '../../lib/content/podcasts';
import { duration, type Feed } from '../../lib/content/rss';

const OFFLINE = 'Podcasts didn\'t load. Check your connection and try again.';
const day = (t: number) => t ? new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '';

export function Podcasts({ cc }: { cc: string }) {
  const [top, setTop] = useState<Show[] | null>(null);
  const [q, setQ] = useState('');
  const [found, setFound] = useState<Show[] | null>(null);
  const [follows, setFollows] = usePersist<Show[]>('content-podcasts', []);
  const [open, setOpen] = useState<Show | null>(null);
  useEffect(() => { chart(cc).then(setTop).catch(() => { setTop([]); notify(OFFLINE); }); }, [cc]);
  const find = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!q.trim()) { setFound(null); return; }
    try { setFound(await search(q, cc || 'US')); } catch { notify(OFFLINE); }
  };
  const list = found ?? top;
  return <section className="pod" aria-labelledby="pod-h">
    <h2 id="pod-h" className="rail-head"><Headphones size={18} aria-hidden="true" /> Podcasts</h2>
    <form className="pod-search" role="search" onSubmit={find}>
      <input className="field2" type="search" aria-label="Search Christian podcasts" placeholder="Search shows" value={q} onChange={(e) => { setQ(e.target.value); if (!e.target.value) setFound(null); }} />
      <button className="ibtn" aria-label="Search"><Search size={18} /></button>
    </form>
    {follows.length > 0 && !found && <>
      <h3 className="pod-sub">Following</h3>
      <div className="pod-list">{follows.map((s) => <ShowRow key={s.id} s={s} onOpen={() => { tap(); setOpen(s); }} />)}</div>
    </>}
    <h3 className="pod-sub">{found ? `Results for "${q.trim()}"` : 'Top Christian podcasts'}</h3>
    {list === null ? <p className="hint" role="status">Loading…</p>
      : list.length === 0 ? <p className="empty-card">{found ? 'No shows found. Try another word.' : 'The chart is empty right now.'}</p>
      : <div className="pod-list">{list.map((s) => <ShowRow key={s.id} s={s} onOpen={() => { tap(); setOpen(s); }} />)}</div>}
    <p className="credits">Shows and artwork from Apple Podcasts. Episodes come from each show's own feed.</p>
    <ShowSheet show={open} onClose={() => setOpen(null)} following={!!open && follows.some((f) => f.id === open.id)}
      toggle={(s) => setFollows(follows.some((f) => f.id === s.id) ? follows.filter((f) => f.id !== s.id) : [s, ...follows].slice(0, 50))} />
  </section>;
}

function ShowRow({ s, onOpen }: { s: Show; onOpen: () => void }) {
  return <button className="pod-row" onClick={onOpen}>
    {s.image ? <img src={s.image} alt="" width={56} height={56} loading="lazy" /> : <span className="pod-ph" aria-hidden="true"><Headphones size={22} /></span>}
    <span><b>{s.title}</b><span>{s.by}</span></span>
  </button>;
}

function ShowSheet({ show, onClose, following, toggle }: { show: Show | null; onClose: () => void; following: boolean; toggle: (s: Show) => void }) {
  const [feed, setFeed] = useState<Feed | null | 'error'>(null);
  const [playing, setPlaying] = useState('');
  useEffect(() => {
    setFeed(null); setPlaying('');
    if (show && FEEDS_URL) episodes(show.id).then(setFeed).catch(() => setFeed('error'));
  }, [show?.id]);
  return <Sheet open={!!show} onClose={onClose} title={show?.title ?? 'Podcast'} icon={Headphones} tall>
    {show && <div className="stack pod-show">
      <p className="row-sub">{show.by}</p>
      <div className="set-actions">
        <button className="btn-ghost" aria-pressed={following} onClick={() => toggle(show)}><Heart size={16} aria-hidden="true" fill={following ? 'currentColor' : 'none'} />{following ? 'Following' : 'Follow'}</button>
        <a className="btn-ghost" href={show.apple} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} aria-hidden="true" />Apple Podcasts</a>
      </div>
      {!FEEDS_URL ? <p className="note-card">Episodes play here once the Verse feeds service is switched on. Until then, open the show in Apple Podcasts.</p>
        : feed === null ? <p className="hint" role="status">Loading episodes…</p>
        : feed === 'error' ? <p className="note-card" role="alert">This show's feed didn't load. Try again later, or open it in Apple Podcasts.</p>
        : feed.episodes.length === 0 ? <p className="empty-card">No episodes to play in this feed.</p>
        : <ol className="pod-eps">{feed.episodes.map((ep) => <li key={ep.id}>
            <button className="pod-ep" aria-expanded={playing === ep.id} onClick={() => setPlaying(playing === ep.id ? '' : ep.id)}>
              <b>{ep.title}</b><span>{[day(ep.date), duration(ep.seconds)].filter(Boolean).join(' · ')}</span>
            </button>
            {playing === ep.id && <div className="pod-play">
              {/* eslint-disable-next-line jsx-a11y/media-has-caption -- podcast feeds carry no caption tracks; the summary sits under the player */}
              <audio controls autoPlay preload="none" src={ep.audio} aria-label={`Play ${ep.title}`} />
              {ep.summary && <p className="row-sub">{ep.summary}</p>}
            </div>}
          </li>)}</ol>}
    </div>}
  </Sheet>;
}
