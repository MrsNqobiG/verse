// Parties on Firestore (MED-060, MED-061). firestore.rules enforce all of it.
// COST_FLAG: Firestore, 50,000 reads a day free. One document per party and no heartbeat: each play, pause, jump, song,
// reaction, vote or arrival is one write and one read per person there. A busy hour for 12 people is about 1,500 reads.
import { cloud } from '../cloud';
import { SEED, listMedia, lookUp } from './catalog';
import { VIDEOS } from '../media';
import { DRIFT, addAsk, lineUp, playedWith, untilFor, waiting, type Party, type Reaction, type Track } from './party';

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
  return { ...x, at: ms(x.at), until: ms(x.until), began: ms(x.began), mark: x.began ?? undefined, here, asks: x.asks ?? {}, votes: x.votes ?? {}, played: x.played ?? [] } as Party;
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

/** Start one, or start afresh over one whose host has gone. `until` is set to the start, which means "not set yet": this phone
 *  only learns the server's time by sitting down, and one that is twenty minutes slow would be refused (`quietAt`). */
export async function startParty(gid: string, uid: string, o: Pick<Party, 'kind' | 'how' | 'track'>) {
  const [{ db }, f] = await fs();
  await f.setDoc(f.doc(db, ...PATH(gid)), {
    ...o, host: uid, n: 0, playing: false, pos: 0, at: f.serverTimestamp(), until: f.serverTimestamp(),
    played: [], here: { [uid]: { at: f.serverTimestamp() } }, asks: {}, votes: {}, began: f.serverTimestamp(),
  });
}
/** Sit down. This write's own server time is also what sets this phone's clock against the server's. If the seat is gone again
 *  by the time I look (another phone of mine left), the clock isn't set, so I'm not in: they can try again.
 *  The server's time falls somewhere between sending and reading it back (a reaction in between moves it, and one still on
 *  its way has no time yet), so an answer that took too long could put this phone further out than people would notice. The first one also opens the connection and is often slow, so it gets another go.
 *  `p` is the party they tapped to go into: one started over it since refuses this, so nobody is shown somewhere they never went.
 *  One the server hasn't heard of yet can't be told apart from the next, so nothing is written for it.
 *  `still` says whether anyone is waiting for this: once they have given up, a late answer changes nothing. */
export async function comeIn(gid: string, uid: string, p: Pick<Party, 'mark'>, still = () => true) {
  if (!p.mark) throw new Error('This party hasn\'t reached the server yet');
  const [{ db }, f] = await fs();
  const ref = f.doc(db, ...PATH(gid));
  for (let tries = 0; tries < 3 && still(); tries++) {
    const t0 = Date.now();
    await f.updateDoc(ref, { ...meant(p), [`here.${uid}`]: { at: f.serverTimestamp() } });
    const mySeat = (await f.getDoc(ref)).data()?.here?.[uid], out = (Date.now() - t0) / 2;
    if (!mySeat) throw new Error('No seat to set the clock by');
    const at = (mySeat.at as T)?.toMillis?.();
    if (!at || out > DRIFT * 1000) continue;
    if (still()) ahead = at - (t0 + out);
    return;
  }
  throw new Error('Too slow to set the clock by');
}
const mine = async (gid: string, change: (f: typeof import('firebase/firestore')) => Record<string, unknown>) => {
  const [{ db }, f] = await fs();
  await f.updateDoc(f.doc(db, ...PATH(gid)), change(f));
};
/** Which party a write is for. It can wait for signal and arrive after that party was replaced: then `began` would change it,
 *  and the rules let nobody do that. Where it is the same party, it changes nothing. */
const meant = (p?: Pick<Party, 'mark'>) => p?.mark ? { began: p.mark } : {};
export const react = (gid: string, uid: string, r: Reaction, p?: Pick<Party, 'mark'>) => mine(gid, (f) => ({ ...meant(p), [`here.${uid}`]: { at: f.serverTimestamp(), r } }));
export const vote = (gid: string, uid: string, id: string | null, p?: Pick<Party, 'mark'>) => mine(gid, (f) => ({ ...meant(p), [`votes.${uid}`]: id ?? f.deleteField() }));

// ---- The host
/** Tell everyone where it is. Only on play, pause, a jump, or after an ad. It is about this song in this party: once either
 *  has moved on, the rules refuse it, so a late one can't move another video. */
export const tell = (gid: string, p: Pick<Party, 'n' | 'mark'>, playing: boolean, pos: number, dur: number) => mine(gid, (f) => ({
  ...meant(p), n: p.n, playing, pos, at: f.serverTimestamp(), until: f.Timestamp.fromMillis(untilFor(playing, pos, dur, serverNow())),
}));
/** Lists are worked out from the party as the server has it: from what this phone last saw, something just taken off on
 *  another phone would come back, and something just added there would go. Null changes nothing, and the answer is false.
 *  With `p`, only that party is changed, and never one started since. With `group`, who is in the group is read in the same step. */
const fromNow = async (gid: string, change: (f: typeof import('firebase/firestore'), now: Party, members: string[]) => Record<string, unknown> | null, p?: Pick<Party, 'began'>, group = false) => {
  const [{ db }, f] = await fs();
  const ref = f.doc(db, ...PATH(gid));
  return f.runTransaction(db, async (t) => {
    const [d, g] = await Promise.all([t.get(ref), group ? t.get(f.doc(db, 'groups', gid)) : null]);
    const now = d.exists() ? toParty(d.data()) : null;
    if (now && p && now.began !== p.began) throw new Error('Another party has started since');
    const to = now && change(f, now, (g?.data()?.memberIds as string[] | undefined) ?? []);
    if (to) t.update(ref, to);
    return !!to;
  });
};
/** Ask for one more. Says why if it couldn't go on. */
export async function ask(gid: string, uid: string, id: string, p?: Pick<Party, 'began'>): Promise<'full' | 'played' | void> {
  let why: 'full' | 'played' | undefined;
  await fromNow(gid, (_, now) => {
    const list = addAsk(now, uid, id);
    why = now.played.includes(id) || now.track.id === id ? 'played' : list ? undefined : 'full';
    return why ? null : { [`asks.${uid}`]: list };
  }, p);
  return why;
}
/** Take back one of mine. */
export const unask = (gid: string, uid: string, id: string, p?: Pick<Party, 'began'>) => fromNow(gid, (f, now) => {
  const list = waiting(now, uid).filter((x) => x !== id);
  return now.asks[uid]?.includes(id) ? { [`asks.${uid}`]: list.length ? list : f.deleteField() } : null;
}, p);
type Fs = typeof import('firebase/firestore');
const put = (f: Fs, p: Party, now: Party, track: Track) => ({
  track, n: p.n + 1, playing: true, pos: 0, at: f.serverTimestamp(), until: f.Timestamp.fromMillis(untilFor(true, 0, 0, serverNow())),
  played: playedWith(now, now.track.id),
});
/** Put on the one the host chose. The rules take each number once, so two taps can't skip two songs. */
export const putOn = (gid: string, p: Party, track: Track) => fromNow(gid, (f, now) => put(f, p, now, track), p);
/** Put on whatever is next when one ends, by the votes and the people in the group as the server has them at that moment, not
 *  as this phone last saw them: someone who has just joined counts. False if there is nothing, or if another phone of mine has already moved it on. */
export const playNext = (gid: string, p: Party) => fromNow(gid, (f, now, members) => {
  const up = now.began === p.began && now.n === p.n ? lineUp(now, members)[0] : undefined;
  return up ? put(f, p, now, { kind: 'video', id: up.id }) : null;
}, undefined, true);
/** Take one off the list without playing it. */
export const passOver = (gid: string, id: string, p?: Pick<Party, 'began'>) => fromNow(gid, (_, now) => ({ played: playedWith(now, id) }), p);
export const setHow = (gid: string, how: Party['how'], p?: Pick<Party, 'mark'>) => mine(gid, () => ({ ...meant(p), how }));
/** Pick up from a host who has gone, paused where I am. The seat goes with it: a host without one counts as gone. Where I am is
 *  a place in one video, so it goes with that video's number: if another came on first, the rules refuse it. */
export const takeOver = (gid: string, uid: string, pos: number, p?: Pick<Party, 'mark' | 'n'>) => mine(gid, (f) => ({
  ...meant(p), ...(p ? { n: p.n } : {}),
  host: uid, [`here.${uid}`]: { at: f.serverTimestamp() }, at: f.serverTimestamp(), playing: false, pos, until: f.Timestamp.fromMillis(untilFor(false, 0, 0, serverNow())),
}));
/** End this one, and no other: a step on the server, so it never waits for signal and then ends a party started since. */
export async function endParty(gid: string, p: Pick<Party, 'began'>) {
  const [{ db }, f] = await fs();
  const ref = f.doc(db, ...PATH(gid));
  await f.runTransaction(db, async (t) => {
    const d = await t.get(ref);
    if (d.exists() && toParty(d.data()).began === p.began) t.delete(ref);
  });
}
const PARTS = ['here', 'asks', 'votes'] as const;
const code = (e: unknown) => (e as { code?: string })?.code;
const nothingOfMine = (f: typeof import('firebase/firestore'), uid: string, parts: readonly (typeof PARTS)[number][] = PARTS) => Object.fromEntries(parts.map((k) => [`${k}.${uid}`, f.deleteField()]));
/** Get up: my seat, my requests and my vote all go, from the party I was in and no later one. No party, or rules that aren't
 *  live yet, means nothing to clear. With `parts`, only those go: just the seat, say, when going in didn't work. */
export async function getUp(gid: string, uid: string, p?: Pick<Party, 'mark'>, parts?: readonly (typeof PARTS)[number][]) {
  try { await mine(gid, (f) => ({ ...meant(p), ...nothingOfMine(f, uid, parts) })); }
  catch (e) { if (code(e) !== 'not-found' && code(e) !== 'permission-denied') throw e; }
}
type Step = (t: import('firebase/firestore').Transaction) => Promise<() => void>;
/** The same, as part of leaving the group: the step reads the party too, so another phone of mine can't sit down in between
 *  (LEG-005). Nothing happens until that step does, so a leave that is called off changes nothing here either.
 *  Where the rules won't show me the party (not live yet, or I'm under 18) there are three to try in turn, each refused if it
 *  doesn't fit: I host it, I don't, or there is none. The rules keep me in the group while anything of mine is still there. */
export async function leavingParty(gid: string, uid: string): Promise<(Step | null)[]> {
  const [{ db }, f] = await fs();
  const ref = f.doc(db, ...PATH(gid)), all = nothingOfMine(f, uid);
  try { await f.getDocFromServer(ref); } catch (e) {
    if (code(e) !== 'permission-denied') throw e;
    return [async (t) => () => { t.update(ref, { ...all, host: '' }); }, async (t) => () => { t.update(ref, all); }, null];
  }
  return [async (t) => {
    const x = (await t.get(ref)).data(), host = x?.host === uid, there = !!x && (host || PARTS.some((k) => x[k]?.[uid] !== undefined));
    return () => { if (there) t.update(ref, { ...all, ...(host ? { host: '' } : {}) }); };
  }];
}
/** The last person out clears it by name, without reading it first: they may be under 18. Refused only where its rules
 *  aren't live, and then there is no party. Where they are, the group can't be deleted while one is still there. Done as a
 *  step on the server: an ordinary delete waits for the signal to come back, so closing would hang instead of stopping. */
export async function clearParty(gid: string) {
  const [{ db }, f] = await fs();
  try { await f.runTransaction(db, async (t) => { t.delete(f.doc(db, ...PATH(gid))); }); } catch (e) { if (code(e) !== 'permission-denied') throw e; }
}
/** LEG-005: my own part in the parties of my groups, and nobody else's, for the "download my data" file. A party the rules
 *  won't show me (I'm under 18 since correcting my birth date, say), or that can't be reached, is named as missing: never left
 *  out quietly, and never a reason to lose the rest of the file. */
export async function exportParties(gids: string[], uid: string) {
  const [{ db }, f] = await fs();
  const all = await Promise.all(gids.map(async (group) => {
    const d = await f.getDoc(f.doc(db, ...PATH(group))).catch((e) => ({ missing: code(e) === 'permission-denied' ? 'We couldn\'t open this group\'s party, so anything of yours in it isn\'t in this file. Leaving the group clears it.'
      : 'We couldn\'t reach this group\'s party, so anything of yours in it isn\'t in this file. Check your connection, then download it again.' }));
    if ('missing' in d) return { group, missing: d.missing };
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
