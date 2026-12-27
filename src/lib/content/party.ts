// Watch and listen parties (MED-060, MED-061, MED-065): what everyone should be hearing now, and what comes next.
// Pure functions, unit tested. The whole party is one document holding account ids, YouTube ids and times: no free text,
// so there is nothing in it to moderate. What people say goes in the group's own chat, with its reporting (SAFE-001).
import type { Embed } from './embeds';
import type { PlayState } from './player';

export type Track = { kind: 'video' | 'channel'; id: string };
/** `r` is the last reaction, sent at `at`. */
export type Seat = { at: number; r?: Reaction };
export type Party = {
  host: string; kind: 'watch' | 'listen'; how: 'dj' | 'vote';
  track: Track; n: number; playing: boolean;
  /** Seconds in, at the server time `at`. Where it is now is worked out from these, so the host never sends a heartbeat. */
  pos: number; at: number;
  /** After this, the host has gone quiet and anyone in the group can take over. */
  until: number;
  /** When it was started. A party started over this one has another. */
  began: number;
  /** The same to the microsecond, as the server has it. Sent back with a write to say which party it is for. */
  mark?: unknown;
  played: string[]; here: Record<string, Seat>; asks: Record<string, string[]>; votes: Record<string, string>;
};

export const REACTIONS = { amen: 'Amen', love: 'Love this', wow: 'Wow', laugh: 'Ha!', pray: 'Praying' } as const;
export type Reaction = keyof typeof REACTIONS;
/** Room for everything a full Circle can be asking for at once (12 people, 5 each) and a while besides. */
export const MAX_ASKS = 5, MAX_PLAYED = 80;
/** A reaction shows beside a name for this long. */
export const REACT_MS = 8000;

const VIDEO = /^[\w-]{11}$/, CHANNEL = /^UC[\w-]{22}$/;
/** What a party can play. Playlists are left out: each phone would pick its own next song. */
export const trackOf = (e: Embed | null): Track | null =>
  !e ? null : e.kind === 'video' && VIDEO.test(e.id) ? { kind: 'video', id: e.id } : e.kind === 'channel' && CHANNEL.test(e.id) ? { kind: 'channel', id: e.id } : null;
export const embedOf = (t: Track): Embed => ({ platform: 'youtube', kind: t.kind, id: t.id });

/** Where the party is, in seconds, at the server time `now`. */
export const target = (p: Pick<Party, 'playing' | 'pos' | 'at'>, now: number) => p.playing ? p.pos + Math.max(0, now - p.at) / 1000 : p.pos;

export type Local = { state: PlayState; pos: number; /** 0 for a live stream, or while unknown. */ dur: number };
export type Move = { do: 'none' } | { do: 'play' | 'pause'; to?: number } | { do: 'seek'; to: number };
const NONE: Move = { do: 'none' };
/** Seconds apart that people would notice. Less than this is left alone: every jump re-buffers and costs data. */
export const DRIFT = 2.5;
export const FIX_GAP = 15_000;

/** What a guest's player should do. `held` means they paused it themselves, and only they undo that. `news` means the host
 *  has just done something: then even a player that looks busy is told, because one that was paused and moved can sit there
 *  loading until someone presses play. Between news a busy one is left alone, since that is also what an ad looks like. */
export function follow(p: Party, me: Local, now: number, lastFix: number, held: boolean, news = false): Move {
  const live = p.track.kind === 'channel' || me.dur <= 0, to = target(p, now), off = Math.abs(to - me.pos);
  if (!p.playing) return me.state === 'playing' ? { do: 'pause', ...(live || off <= DRIFT ? {} : { to: p.pos }) }
    // One that has reached the end starts again when it's moved, so it is paused as well.
    : me.state === 'ended' && !live && off > DRIFT && now - lastFix > FIX_GAP ? { do: 'pause', to: p.pos }
    : me.state === 'paused' && !live && off > DRIFT && now - lastFix > FIX_GAP ? { do: 'seek', to: p.pos } : NONE;
  if (held || (me.state === 'loading' && !news)) return NONE;
  if (!live && to >= me.dur) return NONE; // it has finished here or is about to
  if (me.state !== 'playing') return { do: 'play', ...(live ? {} : { to }) };
  return !live && off > DRIFT && now - lastFix > FIX_GAP ? { do: 'seek', to } : NONE;
}

/** What has had its turn, with one more on it. When it's full the oldest go first, but never one that somebody's list still
 *  has on it, or it would come round again. */
export function playedWith(p: Party, id: string): string[] {
  const all = [...new Set([...p.played.filter((x) => x !== id), id])], asked = new Set(Object.values(p.asks).flat());
  let over = all.length - MAX_PLAYED;
  const kept = all.filter((x) => over <= 0 || asked.has(x) || x === id || !over--);
  return kept.slice(-MAX_PLAYED);
}

/** Whether the host's phone has moved on from what it last told everyone: played, paused, jumped, sat through an ad, or
 *  found out how long the video is. */
export function hostMoved(p: Party, me: Local, now: number): boolean {
  if (me.state !== 'playing' && me.state !== 'paused') return false;
  if ((me.state === 'playing') !== p.playing) return true;
  if (p.track.kind === 'channel' || me.dur <= 0) return false;
  return Math.abs(target(p, now) - me.pos) > DRIFT || (p.playing && wrongUntil(p.until, me, now));
}

const MIN = 60_000;
/** When the host counts as gone: a minute after this one should have ended, 15 minutes into a pause, or 3 hours of live. */
export function untilFor(playing: boolean, pos: number, dur: number, now: number): number {
  if (!playing) return now + 15 * MIN;
  return now + (dur > 0 ? Math.min(Math.max(0, dur - pos) * 1000 + MIN, 6 * 60 * MIN - MIN) : 180 * MIN);
}
/** The time to give up on the host was set before the video's length was known. More than six hours is as far as the rules
 *  go, so for a very long one it is moved on once an hour is left. Never a heartbeat: at most a write per song, or per five hours. */
function wrongUntil(until: number, me: Local, now: number): boolean {
  const want = untilFor(true, me.pos, me.dur, now), off = until - want, capped = want - now >= 6 * 60 * MIN - MIN;
  return off > 2 * MIN || (off < -2 * MIN && (!capped || until - now < 60 * MIN));
}
/** When the host counts as gone. A new party's time isn't set until its host has sat down, so it gets as long as a pause. */
export const quietAt = (p: Pick<Party, 'until' | 'began'>) => p.until === p.began ? p.began + 15 * MIN : p.until;
/** Anyone in the group can take over when the host has left the group, left the party, or gone quiet. */
export const hostGone = (p: Party, members: string[], now: number) => !members.includes(p.host) || !p.here[p.host] || now > quietAt(p);

export type Ask = { id: string; by: string[]; votes: string[] };
/** What's lined up, next one first. Votes decide in a vote; otherwise the host's own come first. Then everyone's first
 *  pick before anyone's second, so one person can't fill the night. The same on every phone. */
export function lineUp(p: Party, members: string[]): Ask[] {
  const gone = new Set([...p.played, p.track.id]), all = new Map<string, Ask & { turn: number; host: boolean }>();
  for (const by of Object.keys(p.asks).filter((u) => members.includes(u)).sort()) p.asks[by].forEach((id, turn) => {
    if (gone.has(id)) return;
    const a = all.get(id) ?? { id, by: [], votes: [], turn, host: false };
    a.by.push(by); a.turn = Math.min(a.turn, turn); a.host ||= by === p.host;
    all.set(id, a);
  });
  for (const u of Object.keys(p.votes).sort()) if (members.includes(u)) all.get(p.votes[u])?.votes.push(u);
  return [...all.values()].sort((a, b) =>
    (p.how === 'vote' ? b.votes.length - a.votes.length : Number(b.host) - Number(a.host)) || a.turn - b.turn || (a.id < b.id ? -1 : 1))
    .map(({ id, by, votes }) => ({ id, by, votes }));
}
/** What I've asked for that is still waiting. */
export const waiting = (p: Party, uid: string) => (p.asks[uid] ?? []).filter((x) => !p.played.includes(x) && x !== p.track.id);
/** My list with one more on it, without what has already played. Null when it's full. */
export function addAsk(p: Party, uid: string, id: string): string[] | null {
  const mine = waiting(p, uid).filter((x) => x !== id);
  return mine.length >= MAX_ASKS ? null : [...mine, id];
}
/** Everyone in the room now, host first. Someone who has left the group is never shown. */
export const seats = (p: Party, members: string[]) => Object.keys(p.here).filter((u) => members.includes(u)).sort((a, b) => Number(b === p.host) - Number(a === p.host) || p.here[a].at - p.here[b].at);

/** 754 is "12:34", 3754 is "1:02:34". */
export function clock(s: number): string {
  const t = Math.max(0, Math.floor(s)), h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, x = String(t % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`;
}
/** A pinned moment travels in a chat message's `ref`: the video and the second. */
export const pinRef = (id: string, s: number) => `${id}@${Math.max(0, Math.floor(s))}`;
export function readPin(ref: string | undefined): { id: string; s: number } | null {
  const m = /^([\w-]{11})@(\d{1,6})$/.exec(ref ?? '');
  return m ? { id: m[1], s: Number(m[2]) } : null;
}
