// YouTube only, in its own privacy-enhanced player (MED-001, MED-020; the user's decision of 22 Dec 2026).
// Nothing is downloaded, re-hosted or stripped of ads. Pure functions, unit tested.

export type Kind = 'video' | 'playlist' | 'channel';
export type Embed = { platform: 'youtube'; kind: Kind; id: string };

const YT_ID = /^[\w-]{11}$/;
const YT_LIST = /^[\w-]{10,64}$/;

/** Reads a YouTube or YouTube Music link. Anything else, or anything malformed, is null. */
export function parseLink(raw: string): Embed | null {
  let u: URL;
  try { u = new URL(raw.trim()); } catch { return null; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  const host = u.hostname.replace(/^(www|m|music)\./, '');
  const parts = u.pathname.split('/').filter(Boolean);
  if (host === 'youtu.be') return YT_ID.test(parts[0] ?? '') ? { platform: 'youtube', kind: 'video', id: parts[0] } : null;
  if (host !== 'youtube.com' && host !== 'youtube-nocookie.com') return null;
  const v = u.searchParams.get('v'), list = u.searchParams.get('list');
  if (parts[0] === 'watch' && v && YT_ID.test(v)) return { platform: 'youtube', kind: 'video', id: v };
  if ((parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live') && YT_ID.test(parts[1] ?? '')) return { platform: 'youtube', kind: 'video', id: parts[1] };
  if (parts[0] === 'playlist' && list && YT_LIST.test(list)) return { platform: 'youtube', kind: 'playlist', id: list };
  if (parts[0] === 'channel' && /^UC[\w-]{22}$/.test(parts[1] ?? '')) return { platform: 'youtube', kind: 'channel', id: parts[1] };
  return null;
}

/** The address the player iframe loads. Captions on, related videos kept to the same channel, and open to lib/content/player. */
export function embedUrl(e: Embed, o: { muted?: boolean; origin?: string; start?: number; /** Wait for a tap instead of starting. */ wait?: boolean } = {}): string {
  const base = 'https://www.youtube-nocookie.com/embed';
  const q = `autoplay=${o.wait ? 0 : 1}&rel=0&cc_load_policy=1&playsinline=1&enablejsapi=1${o.muted ? '&mute=1' : ''}${o.origin ? `&origin=${encodeURIComponent(o.origin)}` : ''}`;
  if (e.kind === 'playlist') return `${base}/videoseries?list=${e.id}&${q}`;
  if (e.kind === 'channel') return `${base}/live_stream?channel=${e.id}&${q}`; // a church's live service
  return `${base}/${e.id}?${q}${o.start ? `&start=${Math.floor(o.start)}` : ''}`;
}

/** YouTube's free oEmbed endpoint: the title and channel come from YouTube, never typed in by us. Channels have none. */
export function oembedUrl(e: Embed): string | null {
  if (e.kind === 'channel') return null;
  const page = e.kind === 'playlist' ? `https://www.youtube.com/playlist?list=${e.id}` : `https://www.youtube.com/watch?v=${e.id}`;
  return `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(page)}`;
}

export const thumbUrl = (e: Embed) => e.kind === 'video' ? `https://i.ytimg.com/vi/${e.id}/hqdefault.jpg` : null;
export const keyOf = (e: Embed) => `${e.platform}-${e.kind}-${e.id}`;
