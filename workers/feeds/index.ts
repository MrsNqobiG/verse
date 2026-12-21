// Verse feeds Worker (MED-030). Fetches a podcast's RSS for the app, which can't read most feeds itself (CORS).
// Not an open proxy: the only input is an Apple Podcasts id, and the feed address comes from Apple's own directory.
// Audio is never proxied; the app plays it straight from the publisher.
// COST_FLAG: Cloudflare Workers, triggered by opening a podcast, free up to 100,000 requests a day; responses are cached
// for an hour, so one feed costs about one upstream fetch an hour however many people open it.
import { parseFeed } from '../../src/lib/content/rss';

export type Deps = { fetch: typeof fetch; cache?: Cache };
const MAX_BYTES = 5_000_000;
const HEADERS = { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*', 'cache-control': 'public, max-age=3600' };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: HEADERS });

/** Reads at most MAX_BYTES. Feeds list the newest episodes first, so a long feed is cut, not refused: only complete episodes are parsed. */
async function readCapped(r: Response): Promise<string | null> {
  if (!r.body) return null;
  const reader = r.body.getReader(), parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    const room = MAX_BYTES - size;
    if (value.byteLength >= room) { parts.push(value.slice(0, room)); size = MAX_BYTES; await reader.cancel(); break; }
    size += value.byteLength;
    parts.push(value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const p of parts) { all.set(p, at); at += p.byteLength; }
  return new TextDecoder().decode(all);
}

export async function handle(req: Request, deps: Deps): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { headers: { ...HEADERS, 'access-control-allow-methods': 'GET', 'access-control-max-age': '86400' } });
  if (req.method !== 'GET') return json({ error: 'GET only' }, 405);
  const u = new URL(req.url), m = u.pathname.match(/^\/podcast\/(\d{1,12})$/);
  if (!m || u.search) return json({ error: 'Not found' }, 404);
  const hit = await deps.cache?.match(req);
  if (hit) return hit;
  const timeout = () => AbortSignal.timeout(8000);
  try {
    const look = await deps.fetch(`https://itunes.apple.com/lookup?id=${m[1]}&entity=podcast`, { signal: timeout() });
    const feedUrl = String(((await look.json()) as { results?: { feedUrl?: string }[] }).results?.[0]?.feedUrl ?? '');
    if (!/^https?:\/\//.test(feedUrl)) return json({ error: 'No feed for that podcast' }, 404);
    const r = await deps.fetch(feedUrl, { signal: timeout(), headers: { accept: 'application/rss+xml, application/xml, text/xml' }, redirect: 'follow' });
    if (!r.ok) return json({ error: `The feed answered ${r.status}` }, 502);
    const text = await readCapped(r);
    const feed = text ? parseFeed(text) : null;
    if (!feed) return json({ error: 'That feed could not be read' }, 502);
    const res = json(feed);
    await deps.cache?.put(req, res.clone());
    return res;
  } catch {
    return json({ error: 'The feed did not answer in time' }, 504);
  }
}

export default {
  fetch: (req: Request) => handle(req, { fetch: (...a: Parameters<typeof fetch>) => fetch(...a), cache: (caches as unknown as { default: Cache }).default }),
};
