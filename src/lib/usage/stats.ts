import { type Stats } from './events';

/** The team's numbers from the Worker, or an error whose message can be shown as it is. */
export async function loadStats(url: string, days: number, getToken: () => Promise<string | undefined>, f: typeof fetch = fetch): Promise<Stats> {
  const token = await getToken();
  const r = await f(`${url}/stats?days=${days}`, { headers: { authorization: `Bearer ${token}` } }).catch(() => { throw new Error('The numbers didn\'t load. Check your connection.'); });
  if (!r.ok) throw new Error(r.status === 403 ? 'Only a super admin can see these numbers.' : r.status === 503 ? 'The Worker still needs its two secrets. The steps are in workers/usage/wrangler.toml.' : 'The numbers didn\'t load. Try again in a minute.');
  return await r.json() as Stats;
}

/** Every day of the period (UTC), with a zero where nobody visited, so a quiet week looks like one. */
export function everyDay(days: Stats['days'], period: number, now = Date.now()): Stats['days'] {
  const at = (t: number) => new Date(t).toISOString().slice(0, 10), had = new Map(days.map((d) => [d.day, d.visits]));
  const all = Array.from({ length: period }, (_, i) => at(now - (period - 1 - i) * 864e5));
  return [...new Set([...had.keys(), ...all])].sort().map((day) => ({ day, visits: had.get(day) ?? 0 }));
}
