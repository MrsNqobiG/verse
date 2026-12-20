// One player for everything Content plays (MED-001, MED-020). The iframe loads only once someone taps play, so
// neither platform's player runs, or sets anything, before that.
// LEGAL_REVIEW: Spotify's embed has no cookie-free mode the way YouTube's privacy-enhanced player does; the line under
// it says so. Check the wording against the POPIA notice.
import { ExternalLink, Music2, Clapperboard } from 'lucide-react';
import { Sheet } from '../../ui/kit';
import { embedUrl, pageUrl, PLATFORM_NAME, type Embed } from '../../lib/content/embeds';

export type Playing = { embed: Embed; title: string; by: string };

export function PlayerSheet({ playing, onClose }: { playing: Playing | null; onClose: () => void }) {
  const e = playing?.embed;
  const spotify = e?.platform === 'spotify';
  return <Sheet open={!!playing} onClose={onClose} title={playing?.title ?? 'Player'} icon={spotify ? Music2 : Clapperboard} tall={spotify}>
    {e && playing && <>
      <div className={spotify ? 'player sp' : 'player'}>
        <iframe src={embedUrl(e)} title={`${playing.title}, ${PLATFORM_NAME[e.platform]} player`}
          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
      </div>
      <p className="player-by">{[...new Set([playing.by, PLATFORM_NAME[e.platform]])].filter(Boolean).join(' · ')}</p>
      <p className="player-note">{spotify
        ? 'Played in Spotify\'s own player, which may set its own cookies. Without a Spotify login you may hear previews only.'
        : 'Played in YouTube\'s privacy-enhanced player, with captions on where the channel has them.'}</p>
      <a className="btn-ghost block player-out" href={pageUrl(e)} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} aria-hidden="true" />Open in {PLATFORM_NAME[e.platform]}</a>
    </>}
  </Sheet>;
}
