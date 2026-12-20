// Prayer Wall logic (CON-002 to CON-010). Pure functions: no Firebase here, so all of it is unit-tested.
import { parseRef, refLabel, type Ref } from '../bible';
import { BLOCKED } from '../chat';

/** Themes (CON-001). Must match topics() in firestore.rules. */
export const TOPICS = ['Family', 'Health', 'Work', 'Faith', 'Friends', 'Provision', 'Grief', 'Nations', 'Other'] as const;
export type Topic = (typeof TOPICS)[number];

export type Post = {
  id: string; name: string; tag: Topic; body: string; verse?: string;
  cc: string; region: string; city: string; church: string;
  at: number; prayed: number; lands: Record<string, number>;
  answered?: number; update?: string;
};
/** Where the person says they are. Self-described, never from GPS, and blank in discreet mode (DISC-001). */
export type Place = { cc: string; region: string; city: string; church: string };
export const NO_PLACE: Place = { cc: '', region: '', city: '', church: '' };

/**
 * The wall is searched only worldwide, by nation, or at random (Cast Lots). Never by church, town or region
 * (user decision 20 Dec 2026, overriding CON-002's church and city rings), so posts carry a country and nothing finer.
 */
export type Tab = 'world' | 'nation';
export function byTab<P extends Post>(posts: P[], tab: Tab, cc: string): P[] {
  const newest = [...posts].sort((a, b) => b.at - a.at);
  if (tab === 'nation') return cc ? newest.filter((p) => p.cc === cc) : [];
  return newest;
}

/** Combinable filters (CON-003): date, country and theme. Empty means "any". */
export type Filters = { since: 'any' | 'day' | 'week' | 'month'; cc: string; tag: string };
export const NO_FILTERS: Filters = { since: 'any', cc: '', tag: '' };
const SPAN = { any: Infinity, day: 864e5, week: 7 * 864e5, month: 30 * 864e5 };
export function applyFilters<P extends Post>(posts: P[], f: Filters, now = Date.now()): P[] {
  return posts.filter((p) => now - p.at <= SPAN[f.since] && (!f.cc || p.cc === f.cc) && (!f.tag || p.tag === f.tag));
}
export const filterCount = (f: Filters) => (f.since !== 'any' ? 1 : 0) + (f.cc ? 1 : 0) + (f.tag ? 1 : 0);

/** Cast Lots (CON-004): weighted toward the requests with the fewest prayers. */
export function castLots<P extends Pick<Post, 'prayed'>>(list: P[], rand = Math.random): P | null {
  if (!list.length) return null;
  const w = list.map((p) => 1 / (1 + Math.max(0, p.prayed)));
  let x = rand() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < list.length; i++) { x -= w[i]; if (x <= 0) return list[i]; }
  return list[list.length - 1];
}

/** "31 people in 8 countries prayed for you" (CON-005). Counts only, never who. */
export function prayedLine(p: Pick<Post, 'prayed' | 'lands'>, mine = false) {
  if (!p.prayed) return mine ? 'Nobody has prayed yet. They will.' : 'Be the first to pray';
  const lands = Object.values(p.lands ?? {}).filter((n) => n > 0).length;
  const people = p.prayed === 1 ? '1 person' : `${p.prayed} people`;
  const where = lands > 1 ? ` in ${lands} countries` : lands === 1 ? ' in 1 country' : '';
  return `${people}${where} prayed${mine ? ' for you' : ''}`;
}
/** The countries that prayed, most first. */
export const topLands = (lands: Record<string, number>, n = 6) =>
  Object.entries(lands ?? {}).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n);

/** Pray for the Nations (CON-009): one country a day, chosen only from countries with real open requests. */
export function countryOfDay(posts: Pick<Post, 'cc' | 'answered'>[], day = new Date()) {
  const ccs = [...new Set(posts.filter((p) => p.cc && !p.answered).map((p) => p.cc))].sort();
  if (!ccs.length) return '';
  const n = Math.floor(Date.UTC(day.getFullYear(), day.getMonth(), day.getDate()) / 864e5);
  return ccs[n % ccs.length];
}

/** What can be posted (SAFE-003): the same number pattern the rules refuse. */
export function postProblem(body: string) {
  const t = body.trim();
  if (!t) return 'Write something first.';
  if (t.length > 500) return 'Keep it under 500 characters.';
  if (BLOCKED.test(t)) return 'Phone and bank numbers can\'t go on the wall. It keeps scammers away from people who are hurting.';
  return '';
}

/** A reference the rules accept: Book chapter:verse(-verse). Returns the clean label or ''. */
export function verseRef(input: string): { ref: Ref; label: string } | null {
  const r = parseRef(input)[0];
  if (!r || !r.verse || (r.verseEnd && r.verseEnd < r.verse)) return null;
  return { ref: r, label: refLabel(r).replace('–', '-') };
}

// ---- Private badges and streaks (CON-010). Kept on this device only; nobody else sees them unless shared.
export type PrayLog = { pid: string; at: number; cc: string; first: boolean };
const dayKey = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };
/** Days in a row with at least one prayer, ending today (or yesterday, so the morning isn't a cliff). */
export function streak(log: Pick<PrayLog, 'at'>[], now = Date.now()) {
  const days = new Set(log.map((l) => dayKey(l.at)));
  let d = new Date(now); if (!days.has(dayKey(+d))) d = new Date(+d - 864e5);
  let n = 0; while (days.has(dayKey(+d))) { n++; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1, 12); }
  return n;
}
export type Badge = { id: string; title: string; detail: string; earned: boolean };
export function badges(log: PrayLog[], answeredIPrayedFor: number, now = Date.now()): Badge[] {
  const firsts = log.filter((l) => l.first).length;
  const best = bestStreak(log);
  const lands = new Set(log.map((l) => l.cc).filter(Boolean)).size;
  return [
    { id: 'first', title: 'First to Pray', detail: firsts ? `First on ${firsts} request${firsts > 1 ? 's' : ''}` : 'Be the first to pray for someone', earned: firsts > 0 },
    { id: 'witness', title: 'Answered Prayer Witness', detail: answeredIPrayedFor ? `${answeredIPrayedFor} prayer${answeredIPrayedFor > 1 ? 's' : ''} you prayed got answered` : 'Pray for a request that gets answered', earned: answeredIPrayedFor > 0 },
    { id: 'streak7', title: 'Seven days running', detail: `Longest run: ${best} day${best === 1 ? '' : 's'}. Now: ${streak(log, now)}`, earned: best >= 7 },
    { id: 'nations', title: 'Five nations', detail: lands ? `You've prayed for people in ${lands} countr${lands === 1 ? 'y' : 'ies'}` : 'Pray for people in five countries', earned: lands >= 5 },
  ];
}
export function bestStreak(log: Pick<PrayLog, 'at'>[]) {
  const days = [...new Set(log.map((l) => { const d = new Date(l.at); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5; }))].sort((a, b) => a - b);
  let best = 0, run = 0;
  days.forEach((d, i) => { run = i && d === days[i - 1] + 1 ? run + 1 : 1; best = Math.max(best, run); });
  return best;
}

// ---- In-app notices (CON-060). Push needs the Cloudflare Worker that isn't built yet; until then, changes since you
// last looked become inbox items.
export function prayerNotices(seen: Record<string, number>, mine: Pick<Post, 'id' | 'prayed' | 'body'>[]) {
  const out: { pid: string; title: string; body: string }[] = [];
  for (const p of mine) {
    const before = seen[p.id] ?? 0, more = p.prayed - before;
    if (more > 0) out.push({ pid: p.id, title: more === 1 ? 'Someone just prayed for you' : `${more} people just prayed for you`, body: `"${p.body.length > 60 ? p.body.slice(0, 57) + '…' : p.body}"` });
  }
  return out;
}
