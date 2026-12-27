// When each thing was last changed, so two phones on one account can be brought together without either losing anything.
// Bible marks have their own dated log (scripture/marks.ts) and games and kept vibe checks their own merges
// (games/progress.ts, vibeKept.ts); this is for everything else that is backed up. Only what a person does is dated. A screen storing its starting value is not, so a
// page someone merely opened can never replace one they wrote.
export const EDITS_KEY = 'edits-log';
type Dates = Record<string, number>;
type Obj = Record<string, unknown>;

/** How each stored value is made up. Anything not listed is one thing, and the later edit of it wins whole. */
const LISTS = new Set(['study:journals', 'study:sermons', 'study:questions', 'study:maps', 'study:cards', 'prayers', 'planner-sessions', 'reminders', 'custom-plans', 'content-podcasts', 'inbox']); // things with an id
const SETS = new Set(['study:lessons', 'beyond:done', 'drop-helped', 'chat-blocks', 'room-mine', 'room-told', 'verse-compare-added', 'verse-compare-hidden']); // plain strings
const MAPS = new Set(['plan-progress', 'study:level-book', 'study:reflect', 'study:card-log', 'arena-results', 'arena-run', 'connect-seen']); // one entry per name
const HISTORY = new Set(['study:log', 'connect-praylog']); // only ever added to
const CAP: Record<string, number> = { inbox: 100, 'connect-praylog': 2000 }; // as many as the app itself keeps
const PLANS = 'plan-progress';
/** Where someone says they are, and discreet mode, are stored together but changed apart: a new country on one phone must
 *  never switch discreet mode off on another (DISC-001). */
const PLACE = 'connect-place';
type Kind = 'list' | 'set' | 'map' | 'history' | 'place' | 'one';
const kindOf = (key: string): Kind => (key === PLACE ? 'place' : LISTS.has(key) ? 'list' : SETS.has(key) || key.startsWith('lead:') ? 'set' : MAPS.has(key) || key.startsWith('study:group:') || key.startsWith('compare:') ? 'map' : HISTORY.has(key) ? 'history' : 'one');

const parse = (s: string | null | undefined): unknown => { try { return JSON.parse(s ?? 'null'); } catch { return null; } };
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
export const readDates = (s: string | null | undefined): Dates => { const o = parse(s); return isObj(o) ? Object.fromEntries(Object.entries(o).filter((e): e is [string, number] => typeof e[1] === 'number')) : {}; };

/** The dates for some keys only: a private or phone-only answer never leaves by way of when it was given. */
export const onlyFor = (raw: string, keep: (key: string) => boolean) => JSON.stringify(Object.fromEntries(Object.entries(readDates(raw)).filter(([id]) => keep(id.split('|')[0]))));

/** A stored value as named parts. Null when it isn't the shape we expect: then it is treated as one thing. */
function parts(kind: Kind, v: unknown): Map<string, unknown> | null {
  if (kind === 'map') return isObj(v) ? new Map(Object.entries(v)) : null;
  if (kind === 'place') { if (!isObj(v)) return null; const { discreet, ...where } = v; return new Map<string, unknown>([['discreet', discreet === true], ['where', where]]); }
  if (!Array.isArray(v)) return null;
  if (kind === 'set') return v.every((x) => typeof x === 'string') ? new Map(v.map((x) => [x, x])) : null;
  if (kind === 'list') { const m = new Map(v.map((x) => [isObj(x) && typeof x.id === 'string' ? x.id : '', x])); return m.has('') || m.size !== v.length ? null : m; }
  return new Map(v.map((x) => [JSON.stringify(x), x]));
}
const readOf = (v: unknown) => (isObj(v) && Array.isArray(v.read) ? v.read as string[] : []);

/** Date what changed between two stored values. Later than anything already dated for it, so a phone whose clock is behind
 *  can still have the last word. */
export function dated(log: Dates, key: string, before: string | null, after: string, now = Date.now()): Dates {
  const kind = kindOf(key), next = { ...log };
  const mark = (id: string) => { next[id] = Math.max(now, (log[id] ?? 0) + 1); };
  if (kind === 'history') return log;
  const y = parts(kind, parse(after)), x = before === null ? new Map<string, unknown>() : parts(kind, parse(before));
  if (kind === 'one' || !x || !y) { mark(key); return next; }
  for (const id of new Set([...x.keys(), ...y.keys()])) {
    if (x.has(id) === y.has(id) && same(x.get(id), y.get(id))) continue;
    // Ticking a chapter dates the chapter, not the plan, so it can't undo a pause or a new end date made on another phone.
    const p = x.get(id), q = y.get(id), a = readOf(p), b = readOf(q);
    if (key !== PLANS || !isObj(p) || !isObj(q) || !same({ ...p, read: 0 }, { ...q, read: 0 })) mark(`${key}|${id}`);
    if (key !== PLANS) continue;
    for (const c of new Set([...a, ...b])) if (a.includes(c) !== b.includes(c)) mark(`${key}|${id}|${c}`);
  }
  return next;
}

/** Nothing in it that anyone chose: '', [], or a page whose every box is empty. Who it's shared with doesn't count. */
const blank = (v: unknown): boolean => v === null || v === undefined || v === '' || (Array.isArray(v) ? !v.length : isObj(v) && Object.entries(v).every(([k, x]) => k === 'share' || blank(x)));

const FORGET = 400 * 86_400_000; // how long a deletion is remembered, for a phone left in a drawer
/** Bring two copies together. The later change wins, whether it added, changed or removed. With no dates to go on, nothing is
 *  thrown away, writing beats an empty page, and otherwise `prefer` decides. Returns every value either side has. */
export function mergeEdits(mine: Record<string, string | undefined>, theirs: Record<string, string | undefined>, prefer: 'mine' | 'theirs', now = Date.now()): Record<string, string> {
  const a = readDates(mine[EDITS_KEY]), b = readDates(theirs[EDITS_KEY]), log: Dates = { ...a };
  for (const [k, t] of Object.entries(b)) log[k] = Math.max(log[k] ?? 0, t);
  /** A plan is as new as its last tick when the other phone has deleted it. */
  const when = (dates: Dates, id: string, v: unknown, gone: boolean) => Math.max(dates[id] ?? 0, ...(gone && id.startsWith(`${PLANS}|`) ? readOf(v).map((c) => dates[`${id}|${c}`] ?? 0) : []));
  const pick = (id: string, x: unknown, y: unknown): unknown => {
    const ta = when(a, id, x, y === undefined), tb = when(b, id, y, x === undefined);
    if (ta !== tb) return ta > tb ? x : y;
    if (x === undefined || y === undefined) return x ?? y;
    if (id === `${PLACE}|discreet`) return x || y;
    if (blank(x) !== blank(y)) return blank(x) ? y : x;
    return prefer === 'mine' ? x : y;
  };
  const together = (id: string, x: Map<string, unknown>, y: Map<string, unknown>) => {
    const m = new Map<string, unknown>();
    for (const k of new Set([...x.keys(), ...y.keys()])) {
      const at = `${id}|${k}`, v = pick(at, x.get(k), y.get(k));
      if (v !== undefined) m.set(k, v);
    }
    return m;
  };
  const out: Record<string, string> = {};
  for (const key of new Set([...Object.keys(mine), ...Object.keys(theirs)])) {
    const x = mine[key], y = theirs[key];
    if (key === EDITS_KEY) continue;
    if (x === undefined || y === undefined || x === y) { out[key] = (x ?? y)!; continue; }
    const kind = kindOf(key), p = parts(kind, parse(x)), q = parts(kind, parse(y));
    if (kind === 'one' || !p || !q) { out[key] = JSON.stringify(pick(key, parse(x), parse(y))); continue; }
    if (kind === 'history') { out[key] = JSON.stringify(ordered(key, [...new Map([...p, ...q]).values()], [...p.values()], [...q.values()])); continue; }
    const m = together(key, p, q);
    if (key === PLANS) for (const [id, v] of m) {
      const r = readOf(p.get(id)), s = readOf(q.get(id));
      if (isObj(v) && p.has(id) && q.has(id)) m.set(id, { ...v, read: [...together(`${key}|${id}`, new Map(r.map((c) => [c, c])), new Map(s.map((c) => [c, c]))).keys()] });
    }
    out[key] = JSON.stringify(kind === 'place' ? { ...m.get('where') as Obj, discreet: m.get('discreet') } : kind === 'map' ? Object.fromEntries(m) : kind === 'set' ? [...m.keys()] : ordered(key, [...m.values()], [...p.values()], [...q.values()]));
  }
  // A deletion old enough that every phone has seen it is forgotten, so the dates never outgrow what they describe.
  const here = new Map<string, Map<string, unknown> | null>();
  for (const id of Object.keys(log)) {
    if (log[id] >= now - FORGET) continue;
    const cut = id.indexOf('|'); if (cut < 0) continue;
    const key = id.slice(0, cut), rest = id.slice(cut + 1);
    if (!here.has(key)) here.set(key, parts(kindOf(key), parse(out[key])));
    const p = here.get(key), [plan, chapter] = key === PLANS ? [rest.split('|')[0], rest.split('|')[1]] : [rest, undefined];
    if (p && (!p.has(plan) || (chapter !== undefined && !readOf(p.get(plan)).includes(chapter)))) delete log[id];
  }
  if (Object.keys(log).length) out[EDITS_KEY] = JSON.stringify(log); else if (mine[EDITS_KEY] !== undefined) out[EDITS_KEY] = '{}';
  return out;
}

/** Newest first or last, whichever way the list already runs. Without dates, one list and then what the other adds. */
function ordered(key: string, all: unknown[], x: unknown[], y: unknown[]): unknown[] {
  const at = (v: unknown) => (isObj(v) && typeof v.at === 'number' ? v.at : NaN);
  const way = [x, y].map((l) => (l.length > 1 ? at(l[0]) - at(l[l.length - 1]) : 0)).find((d) => d) ?? (key === 'study:log' || key === 'study:questions' ? -1 : 1);
  const list = all.every((v) => !Number.isNaN(at(v))) ? [...all].sort((p, q) => (way > 0 ? at(q) - at(p) : at(p) - at(q))) : all;
  return CAP[key] ? list.slice(0, CAP[key]) : list;
}
