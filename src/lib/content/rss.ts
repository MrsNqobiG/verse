// Podcast RSS to plain data (MED-030). Feed text is someone else's: everything comes out as plain text, links only
// as https, and the app never renders feed HTML. Shared by the app and the feeds Worker, so it can't use DOMParser.

export type Episode = { id: string; title: string; date: number; audio: string; type: string; seconds: number; link: string; summary: string };
export type Feed = { title: string; by: string; image: string; link: string; summary: string; episodes: Episode[] };

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
/** Strips CDATA, tags and entities, and squeezes whitespace. */
export function plain(s: string, max = 600): string {
  const t = s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>|<\/p>/gi, '\n').replace(/<[^>]*>/g, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m)
    .replace(/[ \t\r\f\v]+/g, ' ').replace(/ ([.,;:!?])/g, '$1').replace(/\s*\n\s*/g, '\n').replace(/\n{2,}/g, '\n').trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}
const safe = (u: string) => { const t = plain(u, 2000); return /^https:\/\/[^\s"'<>]+$/i.test(t) ? t : ''; };
const tag = (xml: string, name: string) => xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i'))?.[1] ?? '';
const attr = (xml: string, name: string, a: string) => xml.match(new RegExp(`<${name}\\s[^>]*?${a}\\s*=\\s*["']([^"']*)["']`, 'i'))?.[1] ?? '';

/** "1:02:03", "62:03" or "3723" seconds. */
export function seconds(d: string): number {
  const t = d.trim();
  if (/^\d+$/.test(t)) return Number(t);
  const p = t.split(':').map(Number);
  return p.length > 1 && p.length <= 3 && p.every((n) => Number.isFinite(n) && n >= 0) ? p.reduce((a, n) => a * 60 + n, 0) : 0;
}

export function parseFeed(xml: string, max = 50): Feed | null {
  if (!/<rss[\s>]/i.test(xml) || !/<channel[\s>]/i.test(xml)) return null;
  const head = xml.split(/<item[\s>]/i)[0];
  const episodes: Episode[] = [];
  for (const m of xml.matchAll(/<item[\s>]([\s\S]*?)<\/item>/gi)) {
    const it = m[1];
    const audio = safe(attr(it, 'enclosure', 'url'));
    if (!audio) continue; // an item with nothing to play isn't an episode
    const date = Date.parse(plain(tag(it, 'pubDate')));
    episodes.push({
      id: plain(tag(it, 'guid'), 300) || audio, title: plain(tag(it, 'title'), 200) || 'Untitled episode',
      date: Number.isFinite(date) ? date : 0, audio, type: plain(attr(it, 'enclosure', 'type'), 60) || 'audio/mpeg',
      seconds: seconds(plain(tag(it, 'itunes:duration'), 20)), link: safe(tag(it, 'link')),
      summary: plain(tag(it, 'itunes:summary') || tag(it, 'description'), 400),
    });
    if (episodes.length >= max) break;
  }
  return {
    title: plain(tag(head, 'title'), 200), by: plain(tag(head, 'itunes:author'), 120),
    image: safe(attr(head, 'itunes:image', 'href') || tag(tag(head, 'image'), 'url')), link: safe(tag(head, 'link')),
    summary: plain(tag(head, 'itunes:summary') || tag(head, 'description'), 500), episodes,
  };
}

/** "1 hr 2 min", "45 min" or "" when the feed didn't say. */
export function duration(s: number): string {
  if (!s) return '';
  const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60);
  return h ? `${h} hr${m ? ` ${m} min` : ''}` : `${Math.max(1, m)} min`;
}
