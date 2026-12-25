// One player for everything Content plays, inside the app (MED-001, MED-020). The iframe, and YouTube's script, load
// only once someone taps play. LEGAL_REVIEW: YouTube may show ads and set its own storage once a video plays; check
// the line under the player against the POPIA notice.
import { useEffect, useRef, useState } from 'react';
import { Clapperboard, Music2 } from 'lucide-react';
import { Sheet, tap } from '../../ui/kit';
import { embedUrl, keyOf, thumbUrl, type Embed } from '../../lib/content/embeds';
import { onQuiet, quiet } from '../../lib/quiet';
import { attachYouTube, FAULT_TEXT, type MediaPlayer, type PlayFault, type PlayerEvents } from '../../lib/content/player';

export type Track = { embed: Embed; title: string; by: string };
export type Playing = Track & { music?: boolean; next?: Track[] };

/** YouTube's player for one embed. Give it a new `key` to play something else. */
export function YouTubeFrame({ embed, title, muted, ...on }: { embed: Embed; title: string; muted?: boolean } & PlayerEvents) {
  const frame = useRef<HTMLIFrameElement>(null), latest = useRef(on);
  latest.current = on;
  const player = useRef<MediaPlayer | null>(null);
  useEffect(() => { quiet('video'); return onQuiet('video', () => player.current?.pause()); }, []);
  useEffect(() => frame.current ? attachYouTube(frame.current, {
    onReady: (p) => { player.current = p; latest.current.onReady?.(p); }, onState: (s) => { if (s === 'playing') quiet('video'); latest.current.onState?.(s); }, onFault: (f) => latest.current.onFault?.(f),
  }) : undefined, []);
  return <iframe ref={frame} src={embedUrl(embed, { muted, origin: window.location.origin })} title={`${title}, YouTube player`}
    allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />;
}

export function PlayerSheet({ playing, onPlay, onClose }: { playing: Playing | null; onPlay: (t: Playing) => void; onClose: () => void }) {
  const [fault, setFault] = useState<{ key: string; why: PlayFault } | null>(null);
  const key = playing ? keyOf(playing.embed) : '';
  const next = (playing?.next ?? []).filter((t) => keyOf(t.embed) !== key).slice(0, 6);
  const why = fault?.key === key ? fault.why : null;
  return <Sheet open={!!playing} onClose={() => { setFault(null); onClose(); }} title={playing?.music ? 'Now playing' : 'Now showing'} icon={playing?.music ? Music2 : Clapperboard} tall={next.length > 0}>
    {playing && <>
      <div className="player">{why ? <p className="player-fault" role="alert">{FAULT_TEXT[why]}</p>
        : <YouTubeFrame key={key} embed={playing.embed} title={playing.title} onFault={(f) => setFault({ key, why: f })} />}</div>
      <div className="player-now"><h3>{playing.title}</h3>{playing.by && <p>{playing.by}</p>}</div>
      {next.length > 0 && <section aria-labelledby="up-next">
        <h4 id="up-next" className="player-next">More to {playing.music ? 'hear' : 'watch'}</h4>
        <div className="pod-list">{next.map((t) => <button key={keyOf(t.embed)} className="pod-row track" onClick={() => { tap(); onPlay({ ...playing, ...t }); }}>
          <Thumb embed={t.embed} music={playing.music} /><span><b>{t.title}</b>{t.by && <span>{t.by}</span>}</span></button>)}</div>
      </section>}
      <p className="player-note">Played by YouTube, which may show ads. Captions are on where the channel has them.</p>
    </>}
  </Sheet>;
}

export function Thumb({ embed, music }: { embed: Embed; music?: boolean }) {
  const url = thumbUrl(embed), Ico = music ? Music2 : Clapperboard;
  return <span className="track-img" aria-hidden="true" style={url ? { backgroundImage: `url(${url})` } : undefined}>{!url && <Ico size={22} />}</span>;
}
