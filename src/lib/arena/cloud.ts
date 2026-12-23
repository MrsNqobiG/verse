// Online play and the boards, in Firestore (GAM-001, GAM-008). firestore.rules check every write; this file only asks.
// COST_FLAG: the free plan allows 50,000 reads and 20,000 writes a day. One counted result is about 6 writes (8 the first time each week) and one
// board is up to 50 reads (kept for five minutes), so roughly 3,000 results and 1,000 fresh board views a day fit.
import { cloud } from '../cloud';
import { token } from '../chat';
import { newSeed } from '../games/lots';
import { BANK, keyOf, type DuelId } from './duel';
import type { Handle } from './names';
import { AWARD, DAILY_CAP, MIN_PLAYERS, STUDY_CAP, dayNo, outcome, weekId, type Land, type Pts, type StudyLand } from './season';

const fs = () => Promise.all([cloud(), import('firebase/firestore')]);
export const DAY = 864e5;
/** `tidy`: rows still to be taken down or relabelled. `owed`: duels entered whose points aren't collected yet. `seasons`: the
 *  weeks this player has a row in. `hide`: discreet mode is on, on one of their phones, so the rules refuse a country. */
export type Card = Handle & { pid: string; cc: string; board: boolean; study: boolean; tidy?: boolean; owed?: string[]; seasons?: string[]; hide?: boolean };
export type Shown = Handle & { cc: string };
export type Duel = { id: string; game: string; v: number; seed: number; p: string[]; h: Handle[]; done: string[]; open: boolean; at: number; joined?: number };
export type Row = { pid: string; h: Shown; cc: string; pts: Pts };
export type Sheet = { score: number; a: string };
/** `lm` and `lc` name the duel entered and the result counted last, so the rules can tie each step to one thing. */
type Day = { c: number; m: number; s: number; lm?: string; lc?: string };

const named = (c: Card): Handle => ({ a: c.a, b: c.b, n: c.n });
const shown = (c: Card): Shown => ({ ...named(c), cc: c.cc });
const ms = (x: unknown) => (x as { toMillis?: () => number } | null)?.toMillis?.() ?? 0;
const asDuel = (id: string, d: Record<string, unknown>): Duel => ({ ...(d as Omit<Duel, 'id'>), id, at: ms(d.at) || Date.now(), joined: ms(d.joined) || undefined });

// ------------------------------------------------------------------ My player card ----------
export async function getCard(uid: string): Promise<Card | null> {
  const [{ db }, f] = await fs();
  const s = await f.getDoc(f.doc(db, 'arena', uid));
  return s.exists() ? (s.data() as Card) : null;
}
/** Boards are on from the start (decision 22 Dec 2026). The join screen says so, and one switch turns them off. */
export async function createCard(uid: string, cc: string, h: Handle, board: boolean, study: boolean, hide = false): Promise<Card> {
  const [{ db }, f] = await fs();
  const c: Card = { pid: token(20), ...h, cc, board, study, hide };
  const b = f.writeBatch(db);
  b.set(f.doc(db, 'arena', uid), { ...c, at: f.serverTimestamp() });
  b.set(f.doc(db, 'arenaIds', c.pid), {});
  await b.commit();
  return c;
}
/** Every season with a row of theirs. The rules refuse a weekly row that isn't on this list, so none can be missed. */
const mySeasons = (c: Card) => ['all', ...(c.seasons ?? [])];
async function clearRows(c: Card) {
  const [{ db }, f] = await fs();
  const all = mySeasons(c);
  for (let i = 0; i < all.length; i += 400) { const b = f.writeBatch(db); all.slice(i, i + 400).forEach((s) => b.delete(f.doc(db, 'seasons', s, 'rows', c.pid))); await b.commit(); }
}
/** Leaving the boards takes the person's rows off them, past weeks too. Country totals are sums and stay.
 *  The card changes first, because the rules check rows against it. If the signal drops before the rows follow, `tidy`
 *  stays on the card and ArenaBoot finishes the job, on this phone or another. `saved` hears the new card at once. */
export async function saveCard(uid: string, c: Card, change: Partial<Omit<Card, 'pid'>>, saved: (c: Card) => void = () => {}): Promise<Card> {
  const [{ db }, f] = await fs();
  const rows = change.board === false || change.cc !== undefined || change.n !== undefined;
  const next: Card = { ...c, ...change, ...(rows ? { tidy: true } : {}) };
  await f.updateDoc(f.doc(db, 'arena', uid), { ...change, ...(rows ? { tidy: true } : {}) });
  saved(next); boards.clear();
  return rows ? ((await tidyRows(uid)) ?? next) : next;
}
/** Makes every row match the card: gone if the board is off, otherwise the current name and country. Safe to repeat.
 *  It works from the card as it is now, not a copy, and only ticks the job off if the card hasn't changed meanwhile:
 *  another phone may have left the board while this one was renaming. */
export async function tidyRows(uid: string): Promise<Card | null> {
  const [{ db }, f] = await fs();
  const ref = f.doc(db, 'arena', uid), look = (c: Card) => [c.a, c.b, c.n, c.cc, c.board].join();
  for (let i = 0; i < 4; i++) {
    const c = await getCard(uid); if (!c) return null;
    if (c.board) await relabelRows(c); else await clearRows(c);
    const done = await f.runTransaction(db, async (t) => {
      const now = (await t.get(ref)).data() as Card | undefined;
      if (!now || look(now) !== look(c)) return false;
      t.update(ref, { tidy: false }); return true;
    });
    boards.clear();
    if (done) return { ...c, tidy: false };
  }
  throw new Error('The card kept changing'); // the flag stays on, so the next start tries again
}
/** A new name or country, on rows already there. Hiding a country has to hide it everywhere (DISC-001). */
async function relabelRows(c: Card) {
  const [{ db }, f] = await fs();
  const refs = mySeasons(c).map((s) => f.doc(db, 'seasons', s, 'rows', c.pid));
  const have = (await Promise.all(refs.map((r) => f.getDoc(r)))).filter((s) => s.exists());
  for (let i = 0; i < have.length; i += 400) { const b = f.writeBatch(db); have.slice(i, i + 400).forEach((s) => b.update(s.ref, { h: shown(c), cc: c.cc })); await b.commit(); }
}

// ------------------------------------------------------------------ Duels ----------
async function today(uid: string): Promise<Day> {
  const [{ db }, f] = await fs();
  const s = await f.getDoc(f.doc(db, 'arena', uid, 'days', String(dayNo())));
  return s.exists() ? (s.data() as Day) : { c: 0, m: 0, s: 0 };
}
export const myDay = today;
/** Takes the longest-waiting duel for this game, or opens a new one that someone else will take. Either way you play now. */
export async function findDuel(uid: string, card: Card, game: DuelId): Promise<Duel> {
  const [{ db }, f] = await fs();
  const c = (await getCard(uid)) ?? card; // another phone may have changed the name
  const g = keyOf(game), dayRef = f.doc(db, 'arena', uid, 'days', String(dayNo()));
  const waiting = await f.getDocs(f.query(f.collection(db, 'duels'), f.where('open', '==', true), f.where('game', '==', g), f.where('v', '==', BANK),
    f.where('at', '>', f.Timestamp.fromMillis(Date.now() - DAY + 36e5)), f.orderBy('at'), f.limit(8)));
  const mine = waiting.docs.find((d) => (d.data().p as string[])[0] === c.pid && !(d.data().done as string[]).length); // one I opened and haven't played
  for (const d of waiting.docs) {
    if ((d.data().p as string[])[0] === c.pid) continue;
    // Two people can reach for the same duel. The transaction lets one through; the other tries the next.
    const got = await f.runTransaction(db, async (t) => {
      const now = await t.get(d.ref), day = await t.get(dayRef), x = now.data();
      if (!x?.open) return null;
      const n = (day.data() as Day | undefined) ?? { c: 0, m: 0, s: 0 };
      t.set(dayRef, { ...n, m: n.m + 1, lm: d.id }); t.update(f.doc(db, 'arena', uid), { owed: f.arrayUnion(d.id) });
      t.update(d.ref, { p: [...x.p, c.pid], h: [...x.h, named(c)], open: false, joined: f.serverTimestamp() });
      return asDuel(d.id, { ...x, p: [...x.p, c.pid], h: [...x.h, named(c)], open: false, joined: null });
    }).catch((e) => { if (e?.code === 'permission-denied') return null; throw e; });
    if (got) return { ...got, joined: Date.now() };
  }
  if (mine) return asDuel(mine.id, mine.data());
  const ref = f.doc(f.collection(db, 'duels')), d = { game: g, v: BANK, seed: newSeed(), p: [c.pid], h: [named(c)], done: [], open: true };
  // A transaction, because a finished game may be counting itself on the same day at the same moment.
  await f.runTransaction(db, async (t) => {
    const n = ((await t.get(dayRef)).data() as Day | undefined) ?? { c: 0, m: 0, s: 0 };
    t.set(dayRef, { ...n, m: n.m + 1, lm: ref.id }); t.update(f.doc(db, 'arena', uid), { owed: f.arrayUnion(ref.id) });
    t.set(ref, { ...d, at: f.serverTimestamp() });
  });
  return { ...d, id: ref.id, at: Date.now() };
}
export async function sendSheet(c: Card, d: Duel, a: string, score: number) {
  const [{ db }, f] = await fs();
  const b = f.writeBatch(db);
  b.set(f.doc(db, 'duels', d.id, 'sheets', c.pid), { score, a, at: f.serverTimestamp() });
  b.update(f.doc(db, 'duels', d.id), { done: f.arrayUnion(c.pid) });
  await b.commit();
}
export async function watchDuel(id: string, cb: (d: Duel) => void, fail: () => void) {
  const [{ db }, f] = await fs();
  return f.onSnapshot(f.doc(db, 'duels', id), (s) => { if (s.exists()) cb(asDuel(s.id, s.data({ serverTimestamps: 'estimate' }))); }, fail);
}
/** My last twelve duels, and any older one that still owes me points. */
export async function myDuels(c: Card): Promise<Duel[]> {
  const [{ db }, f] = await fs();
  const s = await f.getDocs(f.query(f.collection(db, 'duels'), f.where('p', 'array-contains', c.pid), f.orderBy('at', 'desc'), f.limit(12)));
  const older = await Promise.all((c.owed ?? []).filter((id) => !s.docs.some((d) => d.id === id)).map((id) => f.getDoc(f.doc(db, 'duels', id))));
  return [...s.docs, ...older.filter((d) => d.exists())].map((d) => asDuel(d.id, d.data()!)).sort((a, b) => b.at - a.at);
}
/** These duels owe me nothing more: collected, or never finished in time. */
export async function forget(uid: string, ids: string[]) {
  const [{ db }, f] = await fs();
  await f.updateDoc(f.doc(db, 'arena', uid), { owed: f.arrayRemove(...ids) });
}
export async function getDuel(id: string): Promise<Duel | null> {
  const [{ db }, f] = await fs();
  const s = await f.getDoc(f.doc(db, 'duels', id));
  return s.exists() ? asDuel(s.id, s.data()) : null;
}
export async function getSheet(id: string, pid: string): Promise<Sheet | null> {
  const [{ db }, f] = await fs();
  const s = await f.getDoc(f.doc(db, 'duels', id, 'sheets', pid));
  return s.exists() ? (s.data() as Sheet) : null;
}

/** Where a duel stands, for me. `over` means nothing more can happen but collecting points. */
export type Standing = 'play' | 'waiting' | 'their-turn' | 'over' | 'forfeit' | 'missed' | 'expired';
export function standing(d: Duel, pid: string, now = Date.now()): Standing {
  const played = d.done.includes(pid);
  if (d.done.length === 2) return 'over';
  if (d.open) return now - d.at >= DAY ? 'expired' : played ? 'waiting' : 'play';
  if (now - (d.joined ?? d.at) >= DAY) return played ? 'forfeit' : 'missed';
  return played ? 'their-turn' : 'play';
}

// ------------------------------------------------------------------ Points ----------
/** One counted result: the day's tally, my rows and my country's, all in one step or not at all. */
async function count(uid: string, c: Card, game: string, src: string, pts: number): Promise<'counted' | 'full' | 'had'> {
  const [{ db }, f] = await fs();
  const week = weekId();
  return f.runTransaction(db, async (t) => {
    const dayRef = f.doc(db, 'arena', uid, 'days', String(dayNo()));
    const refs = ['all', week].flatMap((s) => [...(c.cc ? [f.doc(db, 'arena', uid, 'counted', `${s}-${c.cc}`)] : []), f.doc(db, 'seasons', s, 'rows', c.pid), ...(c.cc ? [f.doc(db, 'seasons', s, 'lands', c.cc)] : [])]);
    const day = ((await t.get(dayRef)).data() as Day | undefined) ?? { c: 0, m: 0, s: 0 };
    const claim = src ? f.doc(db, 'duels', src, 'claims', c.pid) : null;
    if (claim && (await t.get(claim)).exists()) return 'had';
    if (day.c >= DAILY_CAP) return 'full';
    const was = c.board ? await Promise.all(refs.map((r) => t.get(r))) : [];
    t.set(dayRef, { ...day, c: day.c + 1, lc: src || `solo-${game}` });
    if (claim) { t.set(claim, { pts, at: f.serverTimestamp() }); t.update(f.doc(db, 'arena', uid), { owed: f.arrayRemove(src) }); }
    const add = (p: Pts | undefined) => ({ ...p, all: (p?.all ?? 0) + pts, [game]: (p?.[game] ?? 0) + pts });
    if (c.board && !c.seasons?.includes(week)) t.update(f.doc(db, 'arena', uid), { seasons: f.arrayUnion(week) });
    let known = false; // already in the country's player count this season: `counted` comes just before its land
    was.forEach((s, i) => {
      const x = s.data();
      if (refs[i].parent.id === 'counted') { known = s.exists(); if (!known) t.set(refs[i], {}); }
      else if (refs[i].parent.id === 'rows') t.set(refs[i], { h: shown(c), cc: c.cc, pts: add(x?.pts), g: game, src, at: f.serverTimestamp() });
      else t.set(refs[i], { pts: add(x?.pts), n: (x?.n ?? 0) + (known && s.exists() ? 0 : 1) });
    });
    return 'counted';
  });
}
/** Finishing any game is worth one point. Off the boards, nothing is sent at all. */
export const postSolo = async (uid: string, c: Card, game: string) => (c.board ? (await count(uid, c, keyOf(game), '', AWARD.solo)) === 'counted' : false);
export type Result = { kind: 'win' | 'draw' | 'loss'; mine: number; theirs: number | null; pts: number; counted: 'counted' | 'full' | 'had' };
/** Collects a finished duel's points. 'full': today's ten results are used up, so these points wait for tomorrow. */
export async function settle(uid: string, card: Card, d: Duel): Promise<Result | null> {
  const c = (await getCard(uid)) ?? card; // another phone may have changed the name, country or board
  const rival = d.p.find((x) => x !== c.pid)!, forfeit = standing(d, c.pid) === 'forfeit';
  const [mine, theirs] = await Promise.all([getSheet(d.id, c.pid), forfeit ? null : getSheet(d.id, rival)]);
  if (!mine || (!theirs && !forfeit)) return null;
  const kind = theirs ? outcome(mine.score, theirs.score) : 'win', pts = AWARD[kind];
  const counted = await count(uid, c, d.game, d.id, pts);
  if (counted === 'counted') boards.clear();
  return { kind, mine: mine.score, theirs: theirs?.score ?? null, pts, counted };
}
/** Focus minutes for my country's total (STU-105). Never stored against me in public. */
export async function postStudy(uid: string, c: Card, minutes: number) {
  const min = Math.min(60, Math.round(minutes));
  if (!c.study || !c.cc || min < 1) return;
  const [{ db }, f] = await fs();
  const w = weekId();
  await f.runTransaction(db, async (t) => {
    const dayRef = f.doc(db, 'arena', uid, 'days', String(dayNo())), wk = f.doc(db, 'arena', uid, 'weeks', `${w}-${c.cc}`), land = f.doc(db, 'seasons', w, 'study', c.cc);
    const [d, k] = await Promise.all([t.get(dayRef), t.get(wk)]);
    const day = (d.data() as Day | undefined) ?? { c: 0, m: 0, s: 0 }, add = Math.min(min, STUDY_CAP - day.s);
    if (add < 1) return;
    t.set(dayRef, { ...day, s: day.s + add });
    if (!k.exists()) t.set(wk, {});
    // Added without reading it: under three people the total is closed. That keeps it off every screen, but Firestore
    // tells a writer the new sum, so a modified app could still learn it. Only a server could close that (decisions.md).
    t.set(land, { min: f.increment(add), n: f.increment(k.exists() ? 0 : 1) }, { merge: true });
  });
}

// ------------------------------------------------------------------ Boards ----------
const boards = new Map<string, { at: number; v: unknown }>();
/** Boards are kept for five minutes: they don't change fast, and every row is a read. */
async function kept<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = boards.get(key);
  if (hit && Date.now() - hit.at < 300_000) return hit.v as T;
  const v = await load(); boards.set(key, { at: Date.now(), v }); return v;
}
export const topPlayers = (season: string, board: string, cc = '') => kept(`p|${season}|${board}|${cc}`, async (): Promise<Row[]> => {
  const [{ db }, f] = await fs();
  const by = f.orderBy(`pts.${keyOf(board)}`, 'desc'), rows = f.collection(db, 'seasons', season, 'rows');
  const s = await f.getDocs(cc ? f.query(rows, f.where('cc', '==', cc), by, f.limit(50)) : f.query(rows, by, f.limit(50)));
  return s.docs.map((d) => ({ ...(d.data() as Omit<Row, 'pid'>), pid: d.id }));
});
export const topLands = (season: string, board: string, n = 50) => kept(`l|${season}|${board}|${n}`, async (): Promise<Land[]> => {
  const [{ db }, f] = await fs();
  const s = await f.getDocs(f.query(f.collection(db, 'seasons', season, 'lands'), f.orderBy(`pts.${keyOf(board)}`, 'desc'), f.limit(n)));
  return s.docs.map((d) => ({ ...(d.data() as Omit<Land, 'cc'>), cc: d.id }));
});
export const studyLands = (season: string) => kept(`s|${season}`, async (): Promise<StudyLand[]> => {
  const [{ db }, f] = await fs();
  const s = await f.getDocs(f.query(f.collection(db, 'seasons', season, 'study'), f.where('n', '>=', MIN_PLAYERS), f.limit(250)));
  return s.docs.map((d) => ({ ...(d.data() as Omit<StudyLand, 'cc'>), cc: d.id }));
});
/** My own row, and my place counted by Firestore (one read per thousand rows, not one each). */
export async function myRow(season: string, pid: string, board: string): Promise<{ row: Row; place: number } | null> {
  const [{ db }, f] = await fs();
  const s = await f.getDoc(f.doc(db, 'seasons', season, 'rows', pid));
  if (!s.exists()) return null;
  const row = { ...(s.data() as Omit<Row, 'pid'>), pid }, mine = row.pts[keyOf(board)] ?? 0;
  if (!mine) return null;
  const above = await f.getCountFromServer(f.query(f.collection(db, 'seasons', season, 'rows'), f.where(`pts.${keyOf(board)}`, '>', mine)));
  return { row, place: above.data().count + 1 };
}

// ------------------------------------------------------------------ My data (LEG-005) ----------
export async function exportArena(uid: string) {
  const c = await getCard(uid); if (!c) return null;
  const all = await myRow('all', c.pid, 'all'); // a failed read fails the export, so the person hears that it's missing
  return { card: c, points: all?.row.pts ?? {}, recentDuels: await myDuels(c), today: await today(uid) };
}
/** Takes the card and every board row. Switching the board off first means another phone can't put a row back halfway.
 *  Old duels keep a made-up name that no longer leads to anyone, and the random player id is retired, not reused.
 *  Today's limits and the empty "already counted" markers stay, or leaving and rejoining would count one person twice. */
export async function deleteArena(uid: string) {
  if (!(await getCard(uid))) return;
  const [{ db }, f] = await fs();
  await f.updateDoc(f.doc(db, 'arena', uid), { board: false, study: false, tidy: true });
  await clearRows((await getCard(uid))!); // read again: a result may have landed just before the board closed
  // The rules keep today's limits and this week's markers, by the server's clock, so those refusals are expected.
  const gone = (ref: Parameters<typeof f.deleteDoc>[0]) => f.deleteDoc(ref).catch((e) => { if (e?.code !== 'permission-denied') throw e; });
  for (const part of ['weeks', 'counted', 'days']) {
    const { docs } = await f.getDocs(f.collection(db, 'arena', uid, part));
    for (let i = 0; i < docs.length; i += 50) await Promise.all(docs.slice(i, i + 50).map((d) => gone(d.ref)));
  }
  await f.deleteDoc(f.doc(db, 'arena', uid));
}
