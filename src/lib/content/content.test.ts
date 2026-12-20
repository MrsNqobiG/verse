import { describe, expect, it } from 'vitest';
import { embedUrl, keyOf, oembedUrl, pageUrl, parseLink } from './embeds';
import { duration, parseFeed, plain, seconds } from './rss';

describe('links to official players (MED-001, MED-020)', () => {
  it('reads YouTube videos, Shorts, live and playlists', () => {
    expect(parseLink('https://www.youtube.com/watch?v=zE-BRp51uzQ&t=4')).toEqual({ platform: 'youtube', kind: 'video', id: 'zE-BRp51uzQ' });
    expect(parseLink('https://youtu.be/zE-BRp51uzQ')?.id).toBe('zE-BRp51uzQ');
    expect(parseLink('https://www.youtube.com/shorts/zE-BRp51uzQ')?.kind).toBe('video');
    expect(parseLink('https://music.youtube.com/playlist?list=PLH0Szn1yYNecanpQqdixWAm3zHdhY2kPR')).toEqual({ platform: 'youtube', kind: 'playlist', id: 'PLH0Szn1yYNecanpQqdixWAm3zHdhY2kPR' });
    expect(parseLink('https://www.youtube.com/channel/UCVfwlh9XpX2Y_tQfjeln9QA')?.kind).toBe('channel');
  });
  it('reads Spotify, with or without a language prefix', () => {
    expect(parseLink('https://open.spotify.com/playlist/37i9dQZF1DXcb6CQIjdqKy?si=abc')).toEqual({ platform: 'spotify', kind: 'playlist', id: '37i9dQZF1DXcb6CQIjdqKy' });
    expect(parseLink('https://open.spotify.com/intl-pt/show/4rOoJ6Egrf8K2IrywzwOMk')?.kind).toBe('show');
  });
  it('refuses everything else', () => {
    for (const bad of ['', 'not a link', 'javascript:alert(1)', 'https://evil.com/watch?v=zE-BRp51uzQ', 'https://youtube.com/watch?v=short',
      'https://open.spotify.com/user/abc', 'https://open.spotify.com/playlist/tooShort', 'https://www.youtube.com/@bibleproject'])
      expect(parseLink(bad), bad).toBeNull();
  });
  it('builds privacy-enhanced YouTube and Spotify embed addresses', () => {
    const v = parseLink('https://youtu.be/zE-BRp51uzQ')!;
    expect(embedUrl(v)).toMatch(/^https:\/\/www\.youtube-nocookie\.com\/embed\/zE-BRp51uzQ\?autoplay=1&rel=0&cc_load_policy=1/);
    expect(embedUrl(parseLink('https://www.youtube.com/playlist?list=PLH0Szn1yYNecanpQqdixWAm3zHdhY2kPR')!)).toContain('/embed/videoseries?list=');
    expect(embedUrl(parseLink('https://www.youtube.com/channel/UCVfwlh9XpX2Y_tQfjeln9QA')!)).toContain('live_stream?channel=');
    const s = parseLink('https://open.spotify.com/playlist/37i9dQZF1DXcb6CQIjdqKy')!;
    expect(embedUrl(s)).toBe('https://open.spotify.com/embed/playlist/37i9dQZF1DXcb6CQIjdqKy');
    expect(pageUrl(s)).toBe('https://open.spotify.com/playlist/37i9dQZF1DXcb6CQIjdqKy');
    expect(oembedUrl(s)).toContain('open.spotify.com/oembed?url=');
    expect(oembedUrl(v)).toContain('youtube.com/oembed?format=json');
    expect(keyOf(s)).toBe('spotify-playlist-37i9dQZF1DXcb6CQIjdqKy');
  });
});

const FEED = `<?xml version="1.0"?><rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd"><channel>
<title><![CDATA[Test Show &amp; Friends]]></title><itunes:author>A Publisher</itunes:author>
<itunes:image href="https://img.example.org/show.jpg"/><link>https://example.org</link>
<description><![CDATA[<p>About the <b>show</b>.</p><script>alert(1)</script>]]></description>
<item><title>Episode 2: Ruth</title><guid>ep2</guid><pubDate>Mon, 14 Dec 2026 05:00:00 GMT</pubDate>
<enclosure url="https://cdn.example.org/ep2.mp3" length="1" type="audio/mpeg"/><itunes:duration>1:02:03</itunes:duration>
<description>Ruth &amp; Naomi &#8212; loyalty.</description></item>
<item><title>No audio here</title><guid>x</guid></item>
<item><title>Episode 1</title><guid>ep1</guid><enclosure url="javascript:alert(1)" type="audio/mpeg"/></item>
<item><title>Bonus</title><enclosure type="audio/mp4" url="https://cdn.example.org/b.m4a"/><itunes:duration>754</itunes:duration><link>http://insecure.example.org</link></item>
</channel></rss>`;

describe('podcast feeds (MED-030)', () => {
  it('turns a feed into plain text and https links only', () => {
    const f = parseFeed(FEED)!;
    expect(f.title).toBe('Test Show & Friends');
    expect(f.by).toBe('A Publisher');
    expect(f.image).toBe('https://img.example.org/show.jpg');
    expect(f.summary).toBe('About the show.');
    expect(f.episodes.map((e) => e.title)).toEqual(['Episode 2: Ruth', 'Bonus']);
    expect(f.episodes[0]).toMatchObject({ id: 'ep2', audio: 'https://cdn.example.org/ep2.mp3', seconds: 3723, summary: 'Ruth & Naomi — loyalty.', date: Date.UTC(2026, 11, 14, 5) });
    expect(f.episodes[1]).toMatchObject({ id: 'https://cdn.example.org/b.m4a', type: 'audio/mp4', seconds: 754, link: '' });
  });
  it('refuses things that are not RSS, and caps the episode count', () => {
    expect(parseFeed('<html><body>nope</body></html>')).toBeNull();
    expect(parseFeed(FEED, 1)!.episodes).toHaveLength(1);
  });
  it('reads durations and writes them for people', () => {
    expect(seconds('1:02:03')).toBe(3723);
    expect(seconds('62:03')).toBe(3723);
    expect(seconds('soon')).toBe(0);
    expect(duration(3723)).toBe('1 hr 2 min');
    expect(duration(3600)).toBe('1 hr');
    expect(duration(20)).toBe('1 min');
    expect(duration(0)).toBe('');
  });
  it('strips markup and shortens long text', () => {
    expect(plain('<a href="x">Hi</a>&nbsp;there&#x21;')).toBe('Hi there!');
    expect(plain('abcdefghij', 5)).toBe('abcd…');
    const long = plain('<![CDATA[<p>Hello <a href="https://x.org">world</a>. ' + 'More notes here. '.repeat(1000) + ']]>', 400);
    expect(long.startsWith('Hello world. More notes')).toBe(true);
    expect(long.length).toBe(400);
  });

  it('stays fast on a hostile feed full of openings that never close', () => {
    const evil = '<rss><channel><title>x</title>' + '<item><title><script><![CDATA[<enclosure url="'.repeat(60_000);
    const t0 = performance.now();
    expect(parseFeed(evil)?.episodes).toEqual([]);
    expect(plain('<script>'.repeat(200_000)).length).toBeLessThan(700);
    expect(performance.now() - t0).toBeLessThan(1500);
  });
});
