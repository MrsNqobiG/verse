// Verse usage Worker (ARC-012, NFR-009, ADM-013). Counts what people who said yes do in the app, by country and city, and
// shows the team totals.
// Cloudflare works out the city from the connection. Only the city's name is written down: the address is not read,
// stored or logged here, and there is no cookie and no id. Entries delete themselves after three months.
// COST_FLAG: Workers Free allows 100,000 requests and 100,000 written events a day, and 10,000 team queries a day.
// Over that, counting stops until tomorrow. Nothing in the app depends on it.
// LEGAL_REVIEW: POPIA section 72 (Cloudflare handles this outside South Africa) and section 35 (under-18s).
import { FLOOR, WORLD, parseBatch, type Batch, type Kind, type Stats } from '../../src/lib/usage/events';

type Point = { blobs: string[]; doubles: number[]; indexes: [string] };
export type Env = { USAGE: { writeDataPoint: (p: Point) => void }; ORIGINS: string; PROJECT: string; ACCOUNT_ID?: string; ANALYTICS_TOKEN?: string };
type Place = { country?: string | null; region?: string | null; city?: string | null };
const TABLE = 'verse_usage', MAX_BYTES = 4096;

const cors = (origin: string) => ({ 'access-control-allow-origin': origin, vary: 'Origin', 'access-control-allow-headers': 'authorization', 'access-control-allow-methods': 'GET, POST', 'access-control-max-age': '86400' });
/** One row for each event. Column order is the table's shape: only ever add to the end. */
export const points = (b: Batch, at: Place): Point[] => b.e.map(([kind, what, n]) => ({
  blobs: [kind, what, at.country ?? 'XX', at.region ?? '', at.city ?? '', b.d, b.i ? 'installed' : 'browser'], doubles: [n ?? 1], indexes: [at.country ?? 'XX'],
}));

/** The body as text, or null as soon as it runs past the limit. The length a sender claims is never trusted. */
async function readUpTo(req: Request, max: number): Promise<string | null> {
  const reader = req.body?.getReader(); if (!reader) return '';
  const parts: Uint8Array[] = []; let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) { await reader.cancel(); return null; }
    parts.push(value);
  }
  const all = new Uint8Array(size); let at = 0;
  for (const p of parts) { all.set(p, at); at += p.byteLength; }
  return new TextDecoder().decode(all);
}

/** Only a super admin sees the numbers. Firestore checks the sign-in and its own rules decide, so there is no second list of staff here. */
async function isSuper(auth: string | null, env: Env, f: typeof fetch): Promise<boolean> {
  const token = auth?.match(/^Bearer ([\w-]+\.([\w-]+)\.[\w-]+)$/);
  if (!token) return false;
  let uid = '';
  try { uid = String((JSON.parse(atob(token[2].replace(/-/g, '+').replace(/_/g, '/'))) as { sub?: string }).sub ?? ''); } catch { return false; }
  if (!/^[\w-]{1,128}$/.test(uid)) return false;
  const r = await f(`https://firestore.googleapis.com/v1/projects/${env.PROJECT}/databases/(default)/documents/admins/${uid}`, { headers: { authorization: `Bearer ${token[1]}` } });
  if (!r.ok) return false;
  return ((await r.json()) as { fields?: { role?: { stringValue?: string } } }).fields?.role?.stringValue === 'super';
}

type Cells = Record<string, string | number>;
async function stats(days: number, env: Env, f: typeof fetch): Promise<Stats> {
  const since = `timestamp > NOW() - INTERVAL '${days}' DAY`, n = 'SUM(_sample_interval)';
  const q = async (sql: string): Promise<Cells[]> => {
    const r = await f(`https://api.cloudflare.com/client/v4/accounts/${env.ACCOUNT_ID}/analytics_engine/sql`, { method: 'POST', headers: { authorization: `Bearer ${env.ANALYTICS_TOKEN}` }, body: `${sql} FORMAT JSON` });
    if (!r.ok) throw new Error(`sql ${r.status}`);
    return ((await r.json()) as { data: Cells[] }).data;
  };
  const [day, land, city, use, crash, speed] = await Promise.all([
    q(`SELECT formatDateTime(timestamp, '%Y-%m-%d') AS day, ${n} AS n FROM ${TABLE} WHERE blob1 = 'visit' AND ${since} GROUP BY day ORDER BY day LIMIT 100`),
    q(`SELECT blob3 AS cc, blob2 AS what, ${n} AS n, count() AS seen FROM ${TABLE} WHERE blob1 = 'visit' AND ${since} GROUP BY cc, what LIMIT 600`),
    q(`SELECT blob3 AS cc, blob5 AS city, ${n} AS n, count() AS seen FROM ${TABLE} WHERE blob1 = 'visit' AND ${since} GROUP BY cc, city ORDER BY n DESC LIMIT 2000`),
    q(`SELECT blob3 AS cc, blob1 AS kind, blob2 AS what, ${n} AS n FROM ${TABLE} WHERE (blob1 = 'view' OR blob1 = 'game' OR blob1 = 'fail') AND ${since} GROUP BY cc, kind, what ORDER BY n DESC LIMIT 5000`),
    q(`SELECT blob2 AS what, blob6 AS device, ${n} AS n FROM ${TABLE} WHERE blob1 = 'crash' AND ${since} GROUP BY what, device ORDER BY n DESC LIMIT 50`),
    q(`SELECT blob3 AS cc, SUM(_sample_interval * double1) / ${n} AS ms FROM ${TABLE} WHERE blob1 = 'load' AND ${since} GROUP BY cc LIMIT 300`),
  ]);
  return tidy({ day, land, city, use, crash, speed });
}
/** Folds small places away before anything leaves the Worker: under FLOOR visits, a city joins "Smaller places" and a country joins "ZZ".
 *  The test uses `seen`, the rows really kept, because the total is an estimate once Cloudflare samples. Numbers for a place
 *  are rounded down to the nearest FLOOR, so setting 7 days beside 30 can't bring a small number back. */
export function tidy(x: Record<'day' | 'land' | 'city' | 'use' | 'crash' | 'speed', Cells[]>): Stats {
  const total = new Map<string, { visits: number; fresh: number; seen: number }>();
  for (const r of x.land) { const t = total.get(String(r.cc)) ?? { visits: 0, fresh: 0, seen: 0 }; t.visits += +r.n; t.seen += +r.seen; if (r.what === 'new') t.fresh += +r.n; total.set(String(r.cc), t); }
  const cc = (c: string | number) => ((total.get(String(c))?.seen ?? 0) >= FLOOR ? String(c) : 'ZZ'), about = (v: number) => Math.floor(v / FLOOR) * FLOOR;
  const add = <T extends object>(rows: T[], same: (a: T) => string, sum: (a: T, b: T) => void) => { const m = new Map<string, T>(); for (const r of rows) { const k = same(r), had = m.get(k); if (had) sum(had, r); else m.set(k, { ...r }); } return [...m.values()]; };
  return {
    days: x.day.map((r) => ({ day: String(r.day), visits: +r.n })),
    countries: add([...total].map(([c, t]) => ({ cc: cc(c), visits: t.visits, fresh: t.fresh })), (r) => r.cc, (a, b) => { a.visits += b.visits; a.fresh += b.fresh; }).map((r) => ({ cc: r.cc, visits: about(r.visits), fresh: about(r.fresh) })).sort((a, b) => b.visits - a.visits),
    cities: add(x.city.map((r) => ({ cc: cc(r.cc), city: cc(r.cc) !== 'ZZ' && r.city && +r.seen >= FLOOR ? String(r.city) : '', visits: +r.n })), (r) => `${r.cc}|${r.city}`, (a, b) => { a.visits += b.visits; }).map((r) => ({ ...r, visits: about(r.visits) })).sort((a, b) => b.visits - a.visits),
    // Exact for the whole world, rounded for each country, and left out where that leaves nothing to show.
    use: add(x.use.flatMap((r) => [WORLD, cc(r.cc)].map((c) => ({ cc: c, kind: String(r.kind) as Kind, what: String(r.what), n: +r.n }))), (r) => `${r.cc}|${r.kind}|${r.what}`, (a, b) => { a.n += b.n; })
      .map((r) => (r.cc === WORLD ? r : { ...r, n: about(r.n) })).filter((r) => r.n > 0).sort((a, b) => b.n - a.n),
    crashes: x.crash.map((r) => ({ what: String(r.what), device: String(r.device), n: +r.n })),
    speed: x.speed.filter((r) => cc(r.cc) !== 'ZZ').map((r) => ({ cc: String(r.cc), ms: Math.round(+r.ms) })),
  };
}

export async function handle(req: Request & { cf?: Place }, env: Env, f: typeof fetch): Promise<Response> {
  const origin = req.headers.get('origin') ?? '', path = new URL(req.url).pathname;
  if (!env.ORIGINS.split(',').map((o) => o.trim()).filter(Boolean).includes(origin)) return new Response(null, { status: 403 });
  const headers = cors(origin), say = (body: unknown, status: number) => Response.json(body, { status, headers: { ...headers, 'cache-control': 'no-store' } });
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (req.method === 'POST' && path === '/e') {
    const text = await readUpTo(req, MAX_BYTES);
    if (text === null) return new Response(null, { status: 413, headers });
    const b = parseBatch(text);
    if (!b) return new Response(null, { status: 400, headers });
    for (const p of points(b, req.cf ?? {})) env.USAGE.writeDataPoint(p);
    return new Response(null, { status: 204, headers });
  }
  if (req.method === 'GET' && path === '/stats') {
    if (!(await isSuper(req.headers.get('authorization'), env, f))) return say({ error: 'Not allowed' }, 403);
    if (!env.ACCOUNT_ID || !env.ANALYTICS_TOKEN) return say({ error: 'Not set up' }, 503);
    const days = Number(new URL(req.url).searchParams.get('days'));
    try { return say(await stats([7, 30, 90].includes(days) ? days : 7, env, f), 200); } catch { return say({ error: 'The numbers did not load' }, 502); }
  }
  return new Response(null, { status: 404, headers });
}
export default { fetch: (req: Request, env: Env) => handle(req, env, (...a: Parameters<typeof fetch>) => fetch(...a)) };
