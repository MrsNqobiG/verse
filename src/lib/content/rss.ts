// Podcast RSS to plain data (MED-030). Feed text is someone else's: everything comes out as plain text, links only
// as https, and the app never renders feed HTML. Shared by the app and the feeds Worker, so it can't use DOMParser.

export type Episode = { id: string; title: string; date: number; audio: string; type: string; seconds: number; link: string; summary: string; chapters?: Chapter[] };
/** at: seconds in. Only ever the show's own chapters, never guessed ones. */
export type Chapter = { at: number; title: string };
export type Feed = { title: string; by: string; image: string; link: string; summary: string; episodes: Episode[] };

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
/** A numbered character, or nothing for a number that isn't one. */
const letter = (n: number) => (n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '');
/** Takes the tags out in one pass, so a run of "<" that never closes costs no more than any other text. */
function noTags(s: string): string {
  const lower = s.toLowerCase(), endless = new Set<string>();
  let out = '', at = 0;
  for (let i = s.indexOf('<'); i !== -1; i = s.indexOf('<', at)) {
    out += s.slice(at, i);
    const whole = lower.startsWith('script', i + 1) ? 'script' : lower.startsWith('style', i + 1) ? 'style' : '';
    if (whole && !endless.has(whole)) { // its contents go too
      const end = lower.indexOf(`</${whole}>`, i);
      if (end !== -1) { out += ' '; at = end + whole.length + 3; continue; }
      endless.add(whole);
    }
    const close = s.indexOf('>', i);
    if (close === -1) return out + s.slice(i);
    out += /^<(?:br\s*\/?|\/p)$/.test(lower.slice(i, Math.min(close, i + 12))) ? '\n' : ' ';
    at = close + 1;
  }
  return out + s.slice(at);
}
/** Strips CDATA, tags and entities, and squeezes whitespace. */
export function plain(s: string, max = 600): string {
  // Only the start can survive the cut, so the regexes below never see more than a few kilobytes of a hostile feed.
  const t = noTags(s.slice(0, max * 8 + 200).replace(/<!\[CDATA\[|\]\]>/g, ''))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => letter(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => letter(Number(d)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m)
    .replace(/[^\S\n]+/g, ' ').replace(/ ([.,;:!?])/g, '$1').replace(/\s*\n\s*/g, '\n').replace(/\n{2,}/g, '\n').trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}
const safe = (u: string) => { const t = plain(u, 2000); return /^https:\/\/[^\s"'<>]+$/i.test(t) ? t : ''; };
// Elements are found with indexOf, not lazy regexes: a feed full of openings with no closings stays linear.
const isEnd = (c: string | undefined) => c === undefined || c === '>' || c === '/' || /\s/.test(c);
/** Index of the first `<name` opening at or after from, or -1. lower is xml lower-cased once by the caller. */
function opening(lower: string, name: string, from: number): number {
  const needle = '<' + name.toLowerCase();
  for (let i = lower.indexOf(needle, from); i !== -1; i = lower.indexOf(needle, i + 1)) if (isEnd(lower[i + needle.length])) return i;
  return -1;
}
/** Inner text of the first <name>…</name>, or ''. */
function tag(xml: string, name: string, lower = xml.toLowerCase()): string {
  const i = opening(lower, name, 0);
  if (i === -1) return '';
  const open = lower.indexOf('>', i);
  if (open === -1 || lower[open - 1] === '/') return '';
  const close = lower.indexOf('</' + name.toLowerCase() + '>', open);
  return close === -1 ? '' : xml.slice(open + 1, close);
}
/** An attribute of the first <name …> opening, read from that opening only (at most 4 KB). */
function attr(xml: string, name: string, a: string, lower = xml.toLowerCase()): string {
  const i = opening(lower, name, 0);
  if (i === -1) return '';
  const end = lower.indexOf('>', i);
  const head = xml.slice(i, end === -1 ? i + 4096 : Math.min(end, i + 4096));
  return head.match(new RegExp(`\\s${a}\\s*=\\s*["']([^"']*)["']`, 'i'))?.[1] ?? '';
}

/** "1:02:03", "62:03" or "3723" seconds. */
export function seconds(d: string): number {
  const t = d.trim();
  if (/^\d+$/.test(t)) return Number(t);
  const p = t.split(':').map(Number);
  return p.length > 1 && p.length <= 3 && p.every((n) => Number.isFinite(n) && n >= 0) ? p.reduce((a, n) => a * 60 + n, 0) : 0;
}

/** Chapters the show wrote itself: Podlove chapter tags in the feed, or a run of times in its notes ("12:30 Ruth goes home").
 *  A file of chapters kept somewhere else (podcast:chapters) is not fetched: the Worker only visits addresses Apple lists. */
export function chapters(item: string, notes: string): Chapter[] {
  const out: Chapter[] = [], lower = item.toLowerCase();
  const add = (at: number, title: string) => { if (title && out.length < 100 && (!out.length || at > out[out.length - 1].at)) out.push({ at, title }); };
  for (let i = opening(lower, 'psc:chapter', 0), n = 0; i !== -1 && n < 200; n++, i = opening(lower, 'psc:chapter', i + 1)) {
    const el = item.slice(i, i + 1200), start = attr(el, 'psc:chapter', 'start');
    if (/^\d/.test(start)) add(seconds(start.replace(/\.\d+$/, '')), plain(attr(el, 'psc:chapter', 'title'), 120));
  }
  if (!out.length) for (const line of notes.split('\n')) {
    const m = line.match(/^\W{0,3}((?:\d{1,2}:)?\d{1,2}:\d{2})\b[\s)\]:|–—-]*(\S.*)$/);
    if (m) add(seconds(m[1]), m[2].slice(0, 120));
  }
  return out.length > 1 ? out : [];
}

/** Chapters are an extra: if a show's are broken, its episodes still play. */
function marksOf(it: string, notes: string): Chapter[] {
  try { return chapters(it, /\d:\d\d/.test(notes) ? plain(notes.replace(/<\/(li|div|h\d)>/gi, '\n'), 8000) : ''); } catch { return []; }
}
export function parseFeed(xml: string, max = 50): Feed | null {
  if (!/<rss[\s>]/i.test(xml) || !/<channel[\s>]/i.test(xml)) return null;
  const lower = xml.toLowerCase();
  const first = opening(lower, 'item', 0);
  const head = first === -1 ? xml : xml.slice(0, first);
  const episodes: Episode[] = [];
  for (let at = first; at !== -1 && episodes.length < max;) {
    const close = lower.indexOf('</item>', at);
    if (close === -1) break; // a cut-off last item is dropped
    const it = xml.slice(at, close);
    at = opening(lower, 'item', close);
    const audio = safe(attr(it, 'enclosure', 'url'));
    if (!audio) continue; // an item with nothing to play isn't an episode
    const notes = (tag(it, 'content:encoded') || tag(it, 'description')).slice(0, 60_000), marks = marksOf(it, notes);
    const date = Date.parse(plain(tag(it, 'pubDate')));
    episodes.push({
      id: plain(tag(it, 'guid'), 300) || audio, title: plain(tag(it, 'title'), 200) || 'Untitled episode',
      date: Number.isFinite(date) ? date : 0, audio, type: plain(attr(it, 'enclosure', 'type'), 60) || 'audio/mpeg',
      seconds: seconds(plain(tag(it, 'itunes:duration'), 20)), link: safe(tag(it, 'link')),
      summary: plain(tag(it, 'itunes:summary') || tag(it, 'description'), 400),
      ...(marks.length ? { chapters: marks } : {}),
    });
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
