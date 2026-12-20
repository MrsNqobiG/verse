// Official players only (MED-001, MED-020, MED-023): YouTube in its privacy-enhanced player and Spotify's own embed.
// Nothing is downloaded, re-hosted or stripped of ads. Pure functions, unit tested.

export type Platform = 'youtube' | 'spotify';
export type Kind = 'video' | 'playlist' | 'channel' | 'album' | 'track' | 'artist' | 'show' | 'episode';
export type Embed = { platform: Platform; kind: Kind; id: string };

const YT_ID = /^[\w-]{11}$/;
const YT_LIST = /^[\w-]{10,64}$/;
const SP_ID = /^[A-Za-z0-9]{22}$/;
const SP_KINDS = ['playlist', 'album', 'track', 'artist', 'show', 'episode'] as const;

/** Reads a YouTube or Spotify link. Anything else, or anything malformed, is null. */
export function parseLink(raw: string): Embed | null {
  let u: URL;
  try { u = new URL(raw.trim()); } catch { return null; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  const host = u.hostname.replace(/^(www|m|music)\./, '');
  const parts = u.pathname.split('/').filter(Boolean);
  if (host === 'youtu.be') return YT_ID.test(parts[0] ?? '') ? { platform: 'youtube', kind: 'video', id: parts[0] } : null;
  if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const v = u.searchParams.get('v'), list = u.searchParams.get('list');
    if (parts[0] === 'watch' && v && YT_ID.test(v)) return { platform: 'youtube', kind: 'video', id: v };
    if ((parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live') && YT_ID.test(parts[1] ?? '')) return { platform: 'youtube', kind: 'video', id: parts[1] };
    if (parts[0] === 'playlist' && list && YT_LIST.test(list)) return { platform: 'youtube', kind: 'playlist', id: list };
    if (parts[0] === 'channel' && /^UC[\w-]{22}$/.test(parts[1] ?? '')) return { platform: 'youtube', kind: 'channel', id: parts[1] };
    return null;
  }
  if (host === 'open.spotify.com') {
    const p = parts[0]?.startsWith('intl-') ? parts.slice(1) : parts; // open.spotify.com/intl-fr/playlist/...
    const kind = SP_KINDS.find((k) => k === p[0]);
    return kind && SP_ID.test(p[1] ?? '') ? { platform: 'spotify', kind, id: p[1] } : null;
  }
  return null;
}

/** The address the player iframe loads. Captions on and related videos kept to the same channel for YouTube. */
export function embedUrl(e: Embed, autoplay = true): string {
  if (e.platform === 'spotify') return `https://open.spotify.com/embed/${e.kind}/${e.id}`;
  const base = 'https://www.youtube-nocookie.com/embed';
  const q = `autoplay=${autoplay ? 1 : 0}&rel=0&cc_load_policy=1&playsinline=1`;
  if (e.kind === 'playlist') return `${base}/videoseries?list=${e.id}&${q}`;
  if (e.kind === 'channel') return `${base}/live_stream?channel=${e.id}&${q}`; // a church's live service
  return `${base}/${e.id}?${q}`;
}

/** The page on the platform itself, for "Open in YouTube / Spotify". */
export function pageUrl(e: Embed): string {
  if (e.platform === 'spotify') return `https://open.spotify.com/${e.kind}/${e.id}`;
  if (e.kind === 'playlist') return `https://www.youtube.com/playlist?list=${e.id}`;
  if (e.kind === 'channel') return `https://www.youtube.com/channel/${e.id}/live`;
  return `https://www.youtube.com/watch?v=${e.id}`;
}

/** Each platform's free oEmbed endpoint: the title and author come from the platform, never typed in by us. */
export function oembedUrl(e: Embed): string | null {
  const page = encodeURIComponent(pageUrl(e));
  if (e.platform === 'spotify') return `https://open.spotify.com/oembed?url=${page}`;
  return e.kind === 'channel' ? null : `https://www.youtube.com/oembed?format=json&url=${page}`;
}

export const thumbUrl = (e: Embed) => e.platform === 'youtube' && e.kind === 'video' ? `https://i.ytimg.com/vi/${e.id}/hqdefault.jpg` : null;
export const keyOf = (e: Embed) => `${e.platform}-${e.kind}-${e.id}`;
export const PLATFORM_NAME: Record<Platform, string> = { youtube: 'YouTube', spotify: 'Spotify' };
