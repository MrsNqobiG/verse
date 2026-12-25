// Parties on Firestore (MED-060, MED-061). firestore.rules enforce all of it.
// COST_FLAG: Firestore, 50,000 reads a day free. One document per party and no heartbeat: each play, pause, jump, song,
// reaction, vote or arrival is one write and one read per person there. A busy hour for 12 people is about 1,500 reads.
import { cloud } from '../cloud';
import { SEED, listMedia, lookUp } from './catalog';
import { VIDEOS } from '../media';
import { playedWith, untilFor, type Party, type Reaction, type Track } from './party';

const fs = () => Promise.all([cloud(), import('firebase/firestore')]);
const PATH = (gid: string) => ['groups', gid, 'party', 'now'] as const;
type T = { toMillis?: () => number } | null | undefined;

/** How far the server's clock is ahead of this phone's, in ms, measured on my own writes. Phones are often seconds out. */
let ahead = 0;
export const serverNow = () => Date.now() + ahead;
/** For tests. */
export const setAhead = (ms: number) => { ahead = ms; };

function toParty(x: Record<string, unknown>): Party {
  const now = serverNow(), ms = (t: unknown) => (t as T)?.toMillis?.() ?? now; // a write still on its way has no server time yet
  const here = Object.fromEntries(Object.entries((x.here ?? {}) as Record<string, { at: unknown; r?: Reaction }>).map(([u, s]) => [u, { at: ms(s.at), ...(s.r ? { r: s.r } : {}) }]));
  return { ...x, at: ms(x.at), until: ms(x.until), here, asks: x.asks ?? {}, votes: x.votes ?? {}, played: x.played ?? [] } as Party;
}

export async function watchParty(gid: string, cb: (p: Party | null) => void, fail: () => void): Promise<() => void> {
  const [{ db }, f] = await fs();
  return f.onSnapshot(f.doc(db, ...PATH(gid)), (d) => cb(d.exists() ? toParty(d.data()) : null), fail);
}
/** Which of these groups have something on, for the list. One read each. */
export async function partiesIn(gids: string[]): Promise<Record<string, Party>> {
  const [{ db }, f] = await fs();
  const all = await Promise.all(gids.map((g) => f.getDoc(f.doc(db, ...PATH(g))).then((d) => d.exists() ? [g, toParty(d.data())] as const : null).catch(() => null)));
  return Object.fromEntries(all.filter((x) => x !== null));
}

/** Start one, or start afresh over one whose host has gone. */
export async function startParty(gid: string, uid: string, o: Pick<Party, 'kind' | 'how' | 'track'>) {
  const [{ db }, f] = await fs();
  await f.setDoc(f.doc(db, ...PATH(gid)), {
    ...o, host: uid, n: 0, playing: false, pos: 0, at: f.serverTimestamp(), until: f.Timestamp.fromMillis(untilFor(false, 0, 0, serverNow())),
    played: [], here: { [uid]: { at: f.serverTimestamp() } }, asks: {}, votes: {},
  });
}
/** Sit down. This write's own server time is also what sets this phone's clock against the server's. If the seat is gone again
 *  by the time I look (another phone of mine left), the clock isn't set, so I'm not in: they can try again. */
export async function comeIn(gid: string, uid: string) {
  const [{ db }, f] = await fs();
  const ref = f.doc(db, ...PATH(gid)), t0 = Date.now();
  await f.updateDoc(ref, { [`here.${uid}`]: { at: f.serverTimestamp() } });
  const t1 = Date.now(), at = ((await f.getDoc(ref)).data()?.here?.[uid]?.at as T)?.toMillis?.();
  if (!at) throw new Error('No seat to set the clock by');
  ahead = at - (t0 + t1) / 2;
}
const mine = async (gid: string, change: (f: typeof import('firebase/firestore')) => Record<string, unknown>) => {
  const [{ db }, f] = await fs();
  await f.updateDoc(f.doc(db, ...PATH(gid)), change(f));
};
export const react = (gid: string, uid: string, r: Reaction) => mine(gid, (f) => ({ [`here.${uid}`]: { at: f.serverTimestamp(), r } }));
export const ask = (gid: string, uid: string, ids: string[]) => mine(gid, (f) => ({ [`asks.${uid}`]: ids.length ? ids : f.deleteField() }));
export const vote = (gid: string, uid: string, id: string | null) => mine(gid, (f) => ({ [`votes.${uid}`]: id ?? f.deleteField() }));

// ---- The host
/** Tell everyone where it is. Only on play, pause, a jump, or after an ad. */
export const tell = (gid: string, playing: boolean, pos: number, dur: number) => mine(gid, (f) => ({
  playing, pos, at: f.serverTimestamp(), until: f.Timestamp.fromMillis(untilFor(playing, pos, dur, serverNow())),
}));
/** What has had its turn is worked out from the party as the server has it: from what this phone last saw, something just
 *  taken off on the host's other phone would come back. */
const fromNow = async (gid: string, change: (f: typeof import('firebase/firestore'), now: Party) => Record<string, unknown>) => {
  const [{ db }, f] = await fs();
  const ref = f.doc(db, ...PATH(gid));
  await f.runTransaction(db, async (t) => {
    const d = await t.get(ref);
    if (d.exists()) t.update(ref, change(f, toParty(d.data())));
  });
};
/** Put on the next one. The rules take each number once, so two taps can't skip two songs. */
export const putOn = (gid: string, p: Party, track: Track) => fromNow(gid, (f, now) => ({
  track, n: p.n + 1, playing: true, pos: 0, at: f.serverTimestamp(), until: f.Timestamp.fromMillis(untilFor(true, 0, 0, serverNow())),
  played: playedWith(now, now.track.id),
}));
/** Take one off the list without playing it. */
export const passOver = (gid: string, id: string) => fromNow(gid, (_, now) => ({ played: playedWith(now, id) }));
export const setHow = (gid: string, how: Party['how']) => mine(gid, () => ({ how }));
/** Pick up from a host who has gone, paused where I am. The seat goes with it: a host without one counts as gone. */
export const takeOver = (gid: string, uid: string, pos: number) => mine(gid, (f) => ({
  host: uid, [`here.${uid}`]: { at: f.serverTimestamp() }, at: f.serverTimestamp(), playing: false, pos, until: f.Timestamp.fromMillis(untilFor(false, 0, 0, serverNow())),
}));
export async function endParty(gid: string) {
  const [{ db }, f] = await fs();
  await f.deleteDoc(f.doc(db, ...PATH(gid)));
}
const PARTS = ['here', 'asks', 'votes'] as const;
const code = (e: unknown) => (e as { code?: string })?.code;
const nothingOfMine = (f: typeof import('firebase/firestore'), uid: string) => Object.fromEntries(PARTS.map((k) => [`${k}.${uid}`, f.deleteField()]));
/** Get up: my seat, my requests and my vote all go. No party, or rules that aren't live yet, means nothing to clear. */
export async function getUp(gid: string, uid: string) {
  try { await mine(gid, (f) => nothingOfMine(f, uid)); }
  catch (e) { if (code(e) !== 'not-found' && code(e) !== 'permission-denied') throw e; }
}
/** The same, as part of leaving the group: the step reads the party too, so another phone of mine can't sit down in between
 *  (LEG-005). Null where the rules won't show me the party (not live yet, or I'm under 18): then getting up is all there is. */
export async function leavingParty(gid: string, uid: string) {
  const [{ db }, f] = await fs();
  const ref = f.doc(db, ...PATH(gid));
  try { await f.getDocFromServer(ref); } catch (e) { if (code(e) !== 'permission-denied') throw e; await getUp(gid, uid); return null; }
  return async (t: import('firebase/firestore').Transaction): Promise<() => void> => {
    const x = (await t.get(ref)).data(), there = !!x && PARTS.some((k) => x[k]?.[uid] !== undefined);
    return () => { if (there) t.update(ref, nothingOfMine(f, uid)); };
  };
}
/** The last person out clears it by name, without reading it first: they may be under 18. Refused only where its rules
 *  aren't live, and then there is no party. Where they are, the group can't be deleted while one is still there. Done as a
 *  step on the server: an ordinary delete waits for the signal to come back, so closing would hang instead of stopping. */
export async function clearParty(gid: string) {
  const [{ db }, f] = await fs();
  try { await f.runTransaction(db, async (t) => { t.delete(f.doc(db, ...PATH(gid))); }); } catch (e) { if (code(e) !== 'permission-denied') throw e; }
}
/** LEG-005: my own part in the parties of my groups, and nobody else's, for the "download my data" file. A party the rules
 *  won't show me (I'm under 18 since correcting my birth date, say) is named as missing, never left out quietly. */
export async function exportParties(gids: string[], uid: string) {
  const [{ db }, f] = await fs();
  const all = await Promise.all(gids.map(async (group) => {
    const d = await f.getDoc(f.doc(db, ...PATH(group))).catch((e) => { if (code(e) === 'permission-denied') return null; throw e; });
    if (!d) return { group, missing: 'We couldn\'t open this group\'s party, so anything of yours in it isn\'t in this file. Leaving the group clears it.' };
    if (!d.exists()) return null;
    const x = d.data(), seat = x.here?.[uid], host = x.host === uid;
    if (!host && !PARTS.some((k) => x[k]?.[uid] !== undefined)) return null;
    return { group, host, here: seat ? { at: new Date((seat.at as T)?.toMillis?.() ?? 0).toISOString(), ...(seat.r ? { reaction: seat.r } : {}) } : null, askedFor: x.asks?.[uid] ?? [], vote: x.votes?.[uid] ?? null };
  }));
  return all.filter((x) => x !== null);
}

// ---- Names for what's playing. Only the YouTube id is stored; the title comes from our own list, or from YouTube.
export type Named = { title: string; by: string };
const known = new Map<string, Promise<Named | null>>();
let listed: Promise<void> | null = null;
export function nameOf(t: Track): Promise<Named | null> {
  if (t.kind === 'channel') return Promise.resolve({ title: 'Live service', by: '' });
  listed ??= (async () => {
    for (const s of SEED) known.set(s.id, Promise.resolve({ title: s.title, by: s.by }));
    for (const v of VIDEOS) known.set(v.id, Promise.resolve({ title: v.title, by: v.by }));
    for (const m of await listMedia().catch(() => [])) known.set(m.id, Promise.resolve({ title: m.title, by: m.by }));
  })();
  return listed.then(() => {
    const had = known.get(t.id); if (had) return had;
    const asked = lookUp(`https://www.youtube.com/watch?v=${t.id}`).then((r) => 'problem' in r ? null : { title: r.title, by: r.by }).catch(() => { known.delete(t.id); return null; });
    known.set(t.id, asked);
    return asked;
  });
}
