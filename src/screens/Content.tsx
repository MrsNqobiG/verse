import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BookOpen, Church as ChurchIcon, Clapperboard, ExternalLink, Music2, Palette, Radio, Search, Users } from 'lucide-react';
import { Icon } from '../components/Icons';
import TopActions from '../components/TopActions';
import { Sheet, tap } from '../ui/kit';
import { usePersist } from '../lib/store';
import { morph } from '../lib/motion';
import { useAccount } from '../lib/useAccount';
import { PAINTINGS, VIDEOS, img, thumb, type Painting } from '../lib/media';
import { GENRES, SEED, listMedia, matches, type Item } from '../lib/content/catalog';
import { parseLink, thumbUrl, type Embed } from '../lib/content/embeds';
import { listChurches, safeLink, type Church } from '../lib/connect/network';
import { countryName } from '../lib/connect/countries';
import { PlayerSheet, Thumb, type Playing, type Track } from './content/Player';
import { Podcasts } from './content/Podcasts';

// Mockup set-2/03, filled with real things only (MED-001, MED-020, MED-030):
// - BibleProject films, and videos and playlists the Verse team lists in Admin. Titles come from YouTube.
// - Live services from verified Church Finder listings.
// - Music on the artists' own YouTube channels, Apple's podcast chart, and public-domain paintings of the Gospel stories.
const TABS = ['FOR YOU', 'WATCH', 'MUSIC', 'PODCASTS', 'ART'] as const;
type Tab = (typeof TABS)[number];
const TAB_LABEL: Record<Tab, string> = { 'FOR YOU': 'For you', WATCH: 'Watch', MUSIC: 'Music', PODCASTS: 'Podcasts', ART: 'Art' };
type Place = { cc: string; discreet: boolean };

export default function Content() {
  const go = useNavigate();
  const user = useAccount();
  const [saved, keepTab] = usePersist<Tab>('content-tab', 'FOR YOU');
  const setTab = (t: Tab) => { if (t !== tab) morph(() => keepTab(t), TABS.indexOf(t) > TABS.indexOf(tab) ? 'right' : 'left'); };
  const tab: Tab = TABS.includes(saved) ? saved : 'FOR YOU';
  const [params] = useSearchParams(), shared = params.has('show'); // a podcast somebody shared
  useEffect(() => { if (shared) keepTab('PODCASTS'); }, [shared]);
  const [place] = usePersist<Place>('connect-place', { cc: '', discreet: false });
  const [playing, setPlaying] = useState<Playing | null>(null);
  const [art, setArt] = useState<Painting | null>(null);
  const [items, setItems] = useState<Item[]>(SEED);
  const [churches, setChurches] = useState<Church[]>([]);
  const [q, setQ] = useState('');
  const [genre, setGenre] = useState('');
  useEffect(() => { listMedia().then((m) => setItems([...m, ...SEED.filter((s) => !m.some((x) => x.key === s.key))])).catch(() => {}); }, []); // offline: the built-in picks still show
  useEffect(() => { if (user) listChurches(user.uid).then((c) => setChurches(c.filter((x) => x.verified && safeLink(x.stream)))).catch(() => {}); }, [user?.uid]);

  const show = (t: Tab) => tab === 'FOR YOU' || tab === t;
  const play = (embed: Embed, title: string, by: string, next?: Track[], music = false) => { tap(); setPlaying({ embed, title, by, next, music }); };
  const look = (p: Painting) => { tap(); setArt(p); };
  const [hero, ...films] = VIDEOS;
  const find = q.trim();
  const videos = useMemo(() => items.filter((i) => i.section === 'watch' && (!find || matches(i, find))), [items, find]);
  const bp = films.filter((v) => !find || matches({ title: v.title, by: v.by, tag: v.note }, find));
  const live = churches.filter((c) => !find || matches({ title: c.name, by: `${c.denom} ${c.city} ${countryName(c.cc)}`, tag: 'church live' }, find));
  const queue = (l: Item[]): Track[] => l.map((i) => ({ embed: { platform: i.platform, kind: i.kind, id: i.id }, title: i.title, by: i.by }));
  const filmQueue: Track[] = VIDEOS.map((v) => ({ embed: { platform: 'youtube', kind: 'video', id: v.id }, title: v.title, by: v.by }));
  const music = items.filter((i) => i.section === 'music' && (!genre || i.tag === genre));
  const cc = place.discreet ? '' : place.cc;

  return (
    <div className="page px frame bg-twilight hub" style={{ minHeight: '100dvh' }}>
      <div className="art" aria-hidden="true" />
      <div className="page-inner">
        <header className="hdr3">
          <h1>Content</h1>
          <div className="right"><TopActions /></div>
        </header>
        <div className="seg-tabs" role="tablist" aria-label="Content type">
          {TABS.map((t) => <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>{TAB_LABEL[t]}</button>)}
        </div>
        <div className="content-grid">
          {show('WATCH') && <article className="hero-card real" style={{ backgroundImage: `url(${thumb(hero)})` }}>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 16 }}>
              <div style={{ flex: 1 }}><h2>{hero.title}</h2><p>Captions on · {hero.by}</p></div>
              <button className="playcirc" aria-label={`Play ${hero.title}`} onClick={() => play({ platform: 'youtube', kind: 'video', id: hero.id }, hero.title, hero.by, filmQueue)}><Icon n="play" size={34} /></button>
            </div>
          </article>}

          {show('WATCH') && <button className="more-art to-party" onClick={() => { tap(); go('/content/party'); }}><Users size={18} aria-hidden="true" /> Watch or listen with friends</button>}

          {tab === 'WATCH' && <label className="con-search"><Search size={18} aria-hidden="true" />
            <input className="field2" type="search" aria-label="Search videos by title, channel, church or theme" placeholder="Title, channel, church or theme" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>}

          {show('WATCH') && live.length > 0 && <Rail id="live" icon={Radio} title="Church services">
            {live.map((c) => { const e = parseLink(c.stream); return e
              ? <button key={c.id} className="film" onClick={() => play(e, c.name, [c.city, countryName(c.cc)].filter(Boolean).join(', '))} aria-label={`Watch ${c.name}`}>
                  <span className="film-img" style={thumbUrl(e) ? { backgroundImage: `url(${thumbUrl(e)})` } : undefined}><ChurchIcon size={20} /></span>
                  <b>{c.name}</b><span>{c.times || [c.city, countryName(c.cc)].filter(Boolean).join(', ')}</span>
                </button>
              : <a key={c.id} className="film" href={safeLink(c.stream)} target="_blank" rel="noopener noreferrer">
                  <span className="film-img"><ExternalLink size={20} /></span><b>{c.name}</b><span>Opens the church's stream</span>
                </a>; })}
          </Rail>}

          {show('WATCH') && videos.length > 0 && <Rail id="picked" icon={Clapperboard} title="Picked by the Verse team">
            {videos.map((v) => <button key={v.key} className="film" onClick={() => play(v, v.title, v.by, queue(videos))} aria-label={`Play ${v.title}`}>
              <span className="film-img" style={thumbUrl(v) ? { backgroundImage: `url(${thumbUrl(v)})` } : undefined}><Icon n="play" size={20} /></span>
              <b>{v.title}</b><span>{[v.by, v.tag].filter(Boolean).join(' · ')}</span>
            </button>)}
          </Rail>}

          {show('WATCH') && bp.length > 0 && <Rail id="films" icon={Clapperboard} title="More from BibleProject">
            {bp.map((v) => <button key={v.id} className="film" onClick={() => play({ platform: 'youtube', kind: 'video', id: v.id }, v.title, v.by, filmQueue)} aria-label={`Play ${v.title}`}>
              <span className="film-img" style={{ backgroundImage: `url(${thumb(v)})` }}><Icon n="play" size={20} /></span>
              <b>{v.title}</b><span>{v.note}</span>
            </button>)}
          </Rail>}
          {tab === 'WATCH' && find && !live.length && !videos.length && !bp.length && <p className="empty-card">Nothing matches "{find}" yet.</p>}

          {show('MUSIC') && <section aria-labelledby="music-h">
            <h2 id="music-h" className="rail-head"><Music2 size={18} aria-hidden="true" /> Music</h2>
            {tab === 'MUSIC' && <div className="con-tabs sub" role="group" aria-label="Genre">
              {['', ...GENRES].map((g) => <button key={g || 'all'} className="chip" aria-pressed={genre === g} onClick={() => setGenre(g)}>{g || 'All'}</button>)}
            </div>}
            {music.length === 0 ? <p className="empty-card">No {genre.toLowerCase()} music listed yet.</p>
              : <div className="pod-list">{(tab === 'MUSIC' ? music : music.slice(0, 3)).map((m) => <button key={m.key} className="pod-row track" onClick={() => play(m, m.title, m.by, queue(music), true)}>
                  <Thumb embed={m} music />
                  <span><b>{m.title}</b><span>{[m.by, m.tag].filter(Boolean).join(' · ')}</span></span>
                </button>)}</div>}
          </section>}

          {tab === 'PODCASTS' && <Podcasts cc={cc} />}

          {show('ART') && <div className="masonry">
            {PAINTINGS.slice(0, tab === 'ART' ? PAINTINGS.length : 3).map((p) => (
              <button key={p.file} className={`tile real${p.tall ? ' tall' : ''}`} onClick={() => look(p)} aria-label={`${p.title} by ${p.artist}, ${p.year}. ${p.ref}`}>
                <div className="bgimg" style={{ backgroundImage: `url(${img(p, 500)})` }} />
                <div><h3>{p.title}</h3><p>{p.artist} · {p.ref}</p></div>
              </button>))}
          </div>}
          {tab === 'FOR YOU' && <div className="set-actions">
            <button className="more-art" onClick={() => setTab('PODCASTS')}><Icon n="play" size={18} /> Podcasts</button>
            <button className="more-art" onClick={() => setTab('ART')}><Palette size={18} aria-hidden="true" /> All {PAINTINGS.length} paintings</button>
          </div>}
        </div>
        {tab !== 'PODCASTS' && <p className="credits">Films by BibleProject and the channels named, and music from the artists' channels, all played in YouTube's player. Paintings are public domain, via Wikimedia Commons.</p>}
      </div>

      <PlayerSheet playing={playing} onPlay={setPlaying} onClose={() => setPlaying(null)} />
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

function Rail({ id, icon: Ico, title, children }: { id: string; icon: typeof Radio; title: string; children: React.ReactNode }) {
  return <section className="film-rail" aria-labelledby={id}>
    <h2 id={id} className="rail-head"><Ico size={18} aria-hidden="true" /> {title}</h2>
    <div className="rail-x">{children}</div>
  </section>;
}
