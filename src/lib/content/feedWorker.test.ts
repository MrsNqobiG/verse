import { describe, expect, it, vi } from 'vitest';
import { handle } from '../../../workers/feeds/index';

const RSS = '<rss><channel><title>Show</title><item><title>One</title><enclosure url="https://cdn.example.org/1.mp3" type="audio/mpeg"/></item></channel></rss>';
const fake = (routes: Record<string, () => Response>) => vi.fn(async (u: RequestInfo | URL) => {
  const key = Object.keys(routes).find((k) => String(u).startsWith(k));
  if (!key) throw new Error(`unexpected fetch ${String(u)}`);
  return routes[key]();
});
const get = (path: string) => new Request(`https://feeds.example.workers.dev${path}`);

describe('feeds Worker (MED-030)', () => {
  it('looks the feed up in Apple\'s directory by id and returns plain JSON', async () => {
    const f = fake({
      'https://itunes.apple.com/lookup?id=1050832450': () => Response.json({ results: [{ feedUrl: 'https://feeds.example.org/show' }] }),
      'https://feeds.example.org/show': () => new Response(RSS),
    });
    const r = await handle(get('/podcast/1050832450'), { fetch: f });
    expect(r.status).toBe(200);
    expect(r.headers.get('access-control-allow-origin')).toBe('*');
    const body = await r.json();
    expect(body.title).toBe('Show');
    expect(body.episodes[0].audio).toBe('https://cdn.example.org/1.mp3');
    expect(f).toHaveBeenCalledTimes(2);
  });
  it('is not an open proxy: only /podcast/<number> is answered, and nothing is fetched otherwise', async () => {
    const f = fake({});
    for (const p of ['/', '/podcast/abc', '/podcast/1?url=https://evil.example', '/proxy?url=https://evil.example', '/podcast/1/../x'])
      expect((await handle(get(p), { fetch: f })).status, p).toBe(404);
    expect((await handle(new Request('https://x.dev/podcast/1', { method: 'POST' }), { fetch: f })).status).toBe(405);
    expect(f).not.toHaveBeenCalled();
  });
  it('says so when there is no feed, the feed is not RSS, or nobody answers', async () => {
    expect((await handle(get('/podcast/1'), { fetch: fake({ 'https://itunes.apple.com': () => Response.json({ results: [] }) }) })).status).toBe(404);
    expect((await handle(get('/podcast/1'), { fetch: fake({ 'https://itunes.apple.com': () => Response.json({ results: [{ feedUrl: 'https://f.example.org' }] }), 'https://f.example.org': () => new Response('<html>no</html>') }) })).status).toBe(502);
    const dead = vi.fn(async () => { throw new Error('timeout'); });
    expect((await handle(get('/podcast/1'), { fetch: dead })).status).toBe(504);
  });
  it('reads only the first 5 MB of a huge feed, keeping its newest complete episodes', async () => {
    const item = '<item><title>Ep</title><enclosure url="https://cdn.example.org/e.mp3" type="audio/mpeg"/><description>' + 'x'.repeat(100_000) + '</description></item>';
    const big = '<rss><channel><title>Big</title>' + item.repeat(80) + '</channel></rss>';
    const r = await handle(get('/podcast/9'), { fetch: fake({ 'https://itunes.apple.com': () => Response.json({ results: [{ feedUrl: 'https://f.example.org' }] }), 'https://f.example.org': () => new Response(big) }) });
    const body = await r.json();
    expect(r.status).toBe(200);
    expect(body.episodes.length).toBe(49);
  });
  it('serves a cached copy without fetching again', async () => {
    const cached = Response.json({ title: 'cached' });
    const f = fake({});
    const r = await handle(get('/podcast/7'), { fetch: f, cache: { match: async () => cached, put: async () => {} } as unknown as Cache });
    expect(await r.json()).toEqual({ title: 'cached' });
    expect(f).not.toHaveBeenCalled();
  });
});
