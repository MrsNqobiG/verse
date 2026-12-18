import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Clapperboard, Palette } from 'lucide-react';
import { Icon, Mark } from '../components/Icons';
import { Avatar } from '../components/Avatar';
import { Sheet, tap } from '../ui/kit';
import { PAINTINGS, VIDEOS, embed, img, thumb, type Painting, type Video } from '../lib/media';

// Mockup set-2/03, filled with real things: BibleProject films in YouTube's privacy-enhanced player, and
// public-domain paintings of the Gospel stories. Music returns once the artists are chosen (finishing plan, pass 6).
const TABS = ['FOR YOU', 'WATCH', 'ART'] as const;
type Tab = (typeof TABS)[number];

export default function Content() {
  const go = useNavigate();
  const [tab, setTab] = useState<Tab>('FOR YOU');
  const [video, setVideo] = useState<Video | null>(null);
  const [art, setArt] = useState<Painting | null>(null);
  const show = (t: Tab) => tab === 'FOR YOU' || tab === t;
  const [hero, ...films] = VIDEOS;
  const open = (v: Video) => { tap(); setVideo(v); };
  const look = (p: Painting) => { tap(); setArt(p); };
  return (
    <div className="page px frame bg-twilight hub" style={{ minHeight: '100dvh' }}>
      <div className="art" aria-hidden="true" />
      <div className="page-inner">
        <header className="top content-top">
          <span className="hub-mark"><Mark w={28} /></span>
          <h1 className="title-xl">CONTENT</h1>
          <button className="icon-btn" aria-label="Search Verse" onClick={() => go('/search')}><Icon n="search" /></button>
          <button className="avatar-btn" aria-label="You: profile and settings" onClick={() => go('/you')}><Avatar size={52} /></button>
        </header>
        <div className="seg-tabs" role="tablist" aria-label="Content type">
          {TABS.map((t) => <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>{t}</button>)}
        </div>
        <div className="content-grid">
          {show('WATCH') && <article className="hero-card real" style={{ backgroundImage: `url(${thumb(hero)})` }}>
            <span className="pill">{hero.note.toUpperCase()} · {hero.by.toUpperCase()}</span>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 16 }}>
              <div style={{ flex: 1 }}><h2>{hero.title}</h2><p>Captions on · {hero.by}</p></div>
              <button className="playcirc" aria-label={`Play ${hero.title}`} onClick={() => open(hero)}><Icon n="play" size={34} /></button>
            </div>
          </article>}
          {show('ART') && <div className="masonry">
            {PAINTINGS.slice(0, tab === 'ART' ? PAINTINGS.length : 3).map((p) => (
              <button key={p.file} className={`tile real${p.tall ? ' tall' : ''}`} onClick={() => look(p)} aria-label={`${p.title} by ${p.artist}, ${p.year}. ${p.ref}`}>
                <div className="bgimg" style={{ backgroundImage: `url(${img(p, 500)})` }} />
                <div><h3>{p.title}</h3><p>{p.artist} · {p.ref}</p></div>
              </button>))}
          </div>}
          {show('WATCH') && <section className="film-rail" aria-labelledby="films">
            <h2 id="films" className="rail-head"><Clapperboard size={18} aria-hidden="true" /> More from BibleProject</h2>
            <div className="rail-x">{films.map((v) => (
              <button key={v.id} className="film" onClick={() => open(v)} aria-label={`Play ${v.title}`}>
                <span className="film-img" style={{ backgroundImage: `url(${thumb(v)})` }}><Icon n="play" size={20} /></span>
                <b>{v.title}</b><span>{v.note}</span>
              </button>))}</div>
          </section>}
          {tab === 'FOR YOU' && <button className="more-art" onClick={() => setTab('ART')}><Palette size={18} aria-hidden="true" /> All {PAINTINGS.length} paintings</button>}
        </div>
        <p className="credits">Films by BibleProject, played in YouTube's player. Paintings are public domain, via Wikimedia Commons.</p>
      </div>

      <Sheet open={!!video} onClose={() => setVideo(null)} title={video?.title ?? 'Video'} icon={Clapperboard}>
        {video && <div className="player"><iframe src={embed(video)} title={video.title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" /></div>}
        {video && <p className="player-by">{video.by} · {video.note}</p>}
      </Sheet>
      <Sheet open={!!art} onClose={() => setArt(null)} title={art?.title ?? 'Painting'} icon={Palette} tall>
        {art && <figure className="painting">
          <img src={img(art)} alt={`${art.title}, painted by ${art.artist} in ${art.year}`} />
          <figcaption><b>{art.artist}, {art.year}</b><p>{art.story}</p></figcaption>
          <button className="btn-sunset" onClick={() => go(`/bible?ref=${encodeURIComponent(art.ref)}`)}><BookOpen size={18} aria-hidden="true" /> Read {art.ref}</button>
          <p className="credits">Public domain · Wikimedia Commons</p>
        </figure>}
      </Sheet>
    </div>
  );
}
