// Podcasts (MED-030): Apple's Christianity chart for your country, Apple's search, and episodes from the show's own
// feed. Follows are backed up only if the person turned that on; what they listen to never leaves the phone.
// Episode audio comes straight from the publisher, through one player (components/PodBar.tsx).
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ExternalLink, Headphones, Heart, ListPlus, Pause, Play, Search, Share2 } from 'lucide-react';
import { shareEpisode } from '../../components/PodBar';
import { podPlayer, usePod } from '../../lib/content/podPlayer';
import { clock, keyOf, queued, readLink, type Item } from '../../lib/content/podQueue';
import { Sheet, notify, tap } from '../../ui/kit';
import { usePersist } from '../../lib/store';
import { chart, episodes, FEEDS_URL, lookup, search, type Show } from '../../lib/content/podcasts';
import { duration, type Episode, type Feed } from '../../lib/content/rss';

const OFFLINE = 'Podcasts didn\'t load. Check your connection and try again.';
const day = (t: number) => t ? new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '';

export function Podcasts({ cc }: { cc: string }) {
  const [top, setTop] = useState<Show[] | null>(null);
  const [q, setQ] = useState('');
  const [found, setFound] = useState<Show[] | null>(null);
  const [follows, setFollows] = usePersist<Show[]>('content-podcasts', []);
  const [open, setOpen] = useState<Show | null>(null);
  const [link, setLink] = useState<{ ep: string; t: number } | null>(null); // the episode a shared link points to
  const [params, setParams] = useSearchParams();
  const pod = usePod(), later = pod.now && pod.status === 'idle' ? pod.now : null;
  useEffect(() => {
    const l = readLink(params); if (!l) return;
    setParams({}, { replace: true });
    lookup(l.show).then((s) => { if (s) { setLink(l); setOpen(s); } else notify("That show isn't in Apple's directory any more."); }).catch(() => notify(OFFLINE));
  }, [params]);
  const see = (s: Show) => { tap(); setLink(null); setOpen(s); };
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
    {later && !found && <>
      <h3 className="pod-sub">Carry on listening</h3>
      <button className="pod-row" onClick={() => { tap(); podPlayer().play(later); }}>
        {later.show.image ? <img src={later.show.image} alt="" width={56} height={56} /> : <span className="pod-ph" aria-hidden="true"><Headphones size={22} /></span>}
        <span><b>{later.ep.title}</b><span>{pod.at[keyOf(later)] ? `${later.show.title}, from ${clock(pod.at[keyOf(later)].t)}` : later.show.title}</span></span>
        <Play size={20} aria-hidden="true" />
      </button>
    </>}
    {follows.length > 0 && !found && <>
      <h3 className="pod-sub">Following</h3>
      <div className="pod-list">{follows.map((s) => <ShowRow key={s.id} s={s} onOpen={() => see(s)} />)}</div>
    </>}
    <h3 className="pod-sub">{found ? `Results for "${q.trim()}"` : 'Top Christian podcasts'}</h3>
    {list === null ? <p className="hint" role="status">Loading…</p>
      : list.length === 0 ? <p className="empty-card">{found ? 'No shows found. Try another word.' : 'The chart is empty right now.'}</p>
      : <div className="pod-list">{list.map((s) => <ShowRow key={s.id} s={s} onOpen={() => see(s)} />)}</div>}
    <p className="credits">Shows and artwork from Apple Podcasts. Episodes come from each show's own feed.</p>
    <ShowSheet show={open} link={link} onClose={() => setOpen(null)} following={!!open && follows.some((f) => f.id === open.id)}
      toggle={(s) => setFollows(follows.some((f) => f.id === s.id) ? follows.filter((f) => f.id !== s.id) : [s, ...follows].slice(0, 50))} />
  </section>;
}

function ShowRow({ s, onOpen }: { s: Show; onOpen: () => void }) {
  return <button className="pod-row" onClick={onOpen}>
    {s.image ? <img src={s.image} alt="" width={56} height={56} loading="lazy" /> : <span className="pod-ph" aria-hidden="true"><Headphones size={22} /></span>}
    <span><b>{s.title}</b><span>{s.by}</span></span>
  </button>;
}

function ShowSheet({ show, link, onClose, following, toggle }: { show: Show | null; link: { ep: string; t: number } | null; onClose: () => void; following: boolean; toggle: (s: Show) => void }) {
  const [feed, setFeed] = useState<Feed | null | 'error'>(null);
  const [wide, setWide] = useState('');
  useEffect(() => {
    setFeed(null); setWide(link?.ep ?? ''); let live = true;
    if (show && FEEDS_URL) episodes(show.id).then((f) => { if (live) setFeed(f); }).catch(() => { if (live) setFeed('error'); });
    return () => { live = false; };
  }, [show?.id]);
  const sent = link && feed && feed !== 'error' ? feed.episodes.find((e) => e.id === link.ep) : undefined;
  const row = (ep: Episode, from?: number) => <EpisodeRow key={ep.id} item={{ show: { id: show!.id, title: show!.title, image: show!.image }, ep }} from={from}
    open={wide === ep.id} toggle={() => setWide(wide === ep.id ? '' : ep.id)} />;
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
        : <>
            {sent && <><h3 className="pod-sub">Shared with you</h3><ol className="pod-eps">{row(sent, link!.t)}</ol><h3 className="pod-sub">All episodes</h3></>}
            {link?.ep && !sent && <p className="note-card">The episode you were sent isn't among this show's newest any more. Look for it in Apple Podcasts.</p>}
            <ol className="pod-eps">{feed.episodes.filter((e) => e !== sent).map((e) => row(e))}</ol>
          </>}
    </div>}
  </Sheet>;
}

function EpisodeRow({ item, from, open, toggle }: { item: Item; from?: number; open: boolean; toggle: () => void }) {
  const s = usePod(), p = podPlayer(), { ep } = item, key = keyOf(item);
  // A shared moment is owed once: the first tap goes there, even if this episode is already on. Then it's plain play and pause.
  const [paid, setPaid] = useState<number>(), owed = from !== undefined && paid !== from;
  const mine = !!s.now && keyOf(s.now) === key && s.status !== 'idle', playing = mine && !owed && (s.status === 'playing' || s.status === 'loading');
  const place = owed ? from : mine ? 0 : s.at[key]?.t ?? 0, waiting = queued(s, item);
  const go = () => { tap(); if (owed) { setPaid(from); p.play(item, from); } else if (mine) p.toggle(); else p.play(item); };
  return <li>
    <div className="pod-line">
      <button className="pod-ep" aria-expanded={open} onClick={toggle}><b>{ep.title}</b>
        <span>{[day(ep.date), duration(ep.seconds), place ? `from ${clock(place)}` : ''].filter(Boolean).join(', ')}</span></button>
      <button className="ibtn" aria-label={playing ? `Pause ${ep.title}` : place ? `Play ${ep.title} from ${clock(place)}` : `Play ${ep.title}`} onClick={go}>{playing ? <Pause size={20} /> : <Play size={20} />}</button>
    </div>
    {mine && s.status === 'failed' && <p className="note-card" role="alert">This episode didn't load. Check your connection, then press play to try again.</p>}
    {open && <div className="pod-play">
      {ep.summary && <p className="row-sub">{ep.summary}</p>}
      <div className="set-actions">
        {!mine && <button className="btn-ghost" aria-pressed={waiting} onClick={() => { tap(); if (waiting) p.remove(key); else p.add(item); }}><ListPlus size={16} aria-hidden="true" />{waiting ? 'In your queue' : 'Add to queue'}</button>}
        <button className="btn-ghost" onClick={() => void shareEpisode(item)}><Share2 size={16} aria-hidden="true" />Share</button>
      </div>
    </div>}
  </li>;
}
