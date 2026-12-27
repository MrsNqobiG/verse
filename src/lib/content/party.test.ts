import { describe, expect, it } from 'vitest';
import { addAsk, clock, follow, hostGone, hostMoved, lineUp, MAX_PLAYED, pinRef, playedWith, readPin, seats, target, trackOf, untilFor, type Party } from './party';

const A = 'aaaaaaaaaaa', B = 'bbbbbbbbbbb', C = 'ccccccccccc', D = 'ddddddddddd', X = 'xxxxxxxxxxx';
const T = 1_000_000;
const party = (o: Partial<Party> = {}): Party => ({ host: 'ana', kind: 'listen', how: 'dj', track: { kind: 'video', id: X }, n: 1, playing: true, pos: 10, at: T, until: T + 9e6, began: T,
  played: [], here: { ana: { at: 1 }, ben: { at: 2 } }, asks: {}, votes: {}, ...o });
const all = ['ana', 'ben', 'cal'];

describe('where the party is (MED-060)', () => {
  it('runs on from the last thing the host did', () => {
    expect(target(party(), T + 5000)).toBe(15);
    expect(target(party({ playing: false }), T + 5000)).toBe(10);
    expect(target(party(), T - 5000)).toBe(10); // a clock slightly behind never goes backwards
  });
});

describe('a guest following along', () => {
  const at = (state: 'playing' | 'paused' | 'loading' | 'ended', pos: number, dur = 200) => ({ state, pos, dur });
  it('starts, stops and catches up', () => {
    expect(follow(party(), at('paused', 0), T + 5000, 0, false)).toEqual({ do: 'play', to: 15 });
    expect(follow(party({ playing: false }), at('playing', 14), T + 5000, 0, false)).toEqual({ do: 'pause', to: 10 });
    expect(follow(party(), at('playing', 5), T + 5000, 0, false)).toEqual({ do: 'seek', to: 15 });
  });
  it('leaves small gaps alone, and never jumps twice in quick succession', () => {
    expect(follow(party(), at('playing', 13), T + 5000, 0, false).do).toBe('none');
    expect(follow(party(), at('playing', 5), T + 5000, T, false).do).toBe('none');
  });
  it('waits through ads and loading, and respects someone who paused it', () => {
    expect(follow(party(), at('loading', 0), T + 5000, 0, false).do).toBe('none');
    // The host just did something: a player left loading by a pause and a jump is started again, in the right place.
    expect(follow(party(), at('loading', 0), T + 5000, 0, false, true)).toEqual({ do: 'play', to: 15 });
    expect(follow(party(), at('loading', 0), T + 5000, 0, true, true).do).toBe('none'); // unless they paused it themselves
    // Paused together: no needless jump, but a real one is followed.
    expect(follow(party({ playing: false }), at('playing', 11), T, 0, false)).toEqual({ do: 'pause' });
    expect(follow(party({ playing: false, pos: 90 }), at('paused', 10), T, 0, false)).toEqual({ do: 'seek', to: 90 });
    expect(follow(party({ playing: false, pos: 90 }), at('ended', 200), T, 0, false, true)).toEqual({ do: 'pause', to: 90 }); // moved back from the end, and still paused
    expect(follow(party({ playing: false, pos: 200 }), at('ended', 200), T, 0, false, true).do).toBe('none');
    expect(follow(party({ playing: false }), at('paused', 11), T, 0, false).do).toBe('none');
    expect(follow(party(), at('paused', 12), T + 5000, 0, true).do).toBe('none');
  });
  it('never seeks a live stream, or past the end', () => {
    expect(follow(party(), at('playing', 5, 0), T + 5000, 0, false).do).toBe('none');
    expect(follow(party({ track: { kind: 'channel', id: 'UC' } }), at('paused', 5), T + 5000, 0, false)).toEqual({ do: 'play' });
    expect(follow(party(), at('ended', 200), T + 300_000, 0, false).do).toBe('none');
  });
});

describe('the host', () => {
  it('speaks up only for a play, a pause or a jump', () => {
    expect(hostMoved(party({ until: T + 250_000 }), { state: 'playing', pos: 15.5, dur: 200 }, T + 5000)).toBe(false);
    expect(hostMoved(party(), { state: 'paused', pos: 15, dur: 200 }, T + 5000)).toBe(true);
    expect(hostMoved(party(), { state: 'playing', pos: 90, dur: 200 }, T + 5000)).toBe(true);
    expect(hostMoved(party(), { state: 'loading', pos: 0, dur: 0 }, T + 5000)).toBe(false);
    expect(hostMoved(party(), { state: 'playing', pos: 90, dur: 0 }, T + 5000)).toBe(false);
  });
  it('says once how long the video turned out to be, so nobody can take a long one from them or waits hours after a short one', () => {
    const H = 3_600_000, next = party({ pos: 0, until: untilFor(true, 0, 0, T) });
    const heard = (dur: number, now: number, until: number) => hostMoved({ ...next, until }, { state: 'playing', pos: (now - T) / 1000, dur }, now);
    for (const dur of [240, 4 * 3600]) {
      expect(heard(dur, T + 2000, next.until)).toBe(true);
      const told = untilFor(true, 2, dur, T + 2000);
      for (let now = T + 3000; now < T + dur * 1000; now += dur * 50) expect(heard(dur, now, told)).toBe(false);
    }
    // Longer than the rules can wait: moved on a few times in ten hours, not once a second.
    let until = untilFor(true, 0, 36_000, T), writes = 0;
    for (let now = T; now < T + 10 * H; now += 10_000) { expect(until).toBeGreaterThan(now); if (heard(36_000, now, until)) { writes++; until = untilFor(true, (now - T) / 1000, 36_000, now); } }
    expect(writes).toBeLessThanOrEqual(2);
  });
  it('is gone once they leave, get up or go quiet', () => {
    expect(hostGone(party(), all, T)).toBe(false);
    expect(hostGone(party(), ['ben'], T)).toBe(true);
    expect(hostGone(party({ here: {} }), all, T)).toBe(true);
    expect(hostGone(party(), all, T + 9e6 + 1)).toBe(true);
  });
  it('goes quiet a minute after the song should have ended, and always within the six hours the rules allow', () => {
    expect(untilFor(true, 50, 200, T)).toBe(T + 210_000);
    expect(untilFor(true, 0, 0, T)).toBe(T + 180 * 60_000);
    expect(untilFor(false, 0, 200, T)).toBe(T + 15 * 60_000);
    expect(untilFor(true, 0, 1e6, T)).toBeLessThanOrEqual(T + 6 * 36e5);
  });
});

describe('what is next (MED-061)', () => {
  it('host first when the host is DJ, then turn by turn', () => {
    const p = party({ asks: { ben: [A, B], ana: [C], cal: [D] } });
    expect(lineUp(p, all).map((a) => a.id)).toEqual([C, A, D, B]);
  });
  it('votes decide in a vote', () => {
    const p = party({ how: 'vote', asks: { ben: [A, B], ana: [C] }, votes: { ana: B, cal: B, ben: C } });
    expect(lineUp(p, all).map((a) => [a.id, a.votes.length])).toEqual([[B, 2], [C, 1], [A, 0]]);
  });
  it('drops what played and anyone who has left, and one song asked for twice is one song', () => {
    const p = party({ played: [A], asks: { ben: [A, B], ana: [B], zed: [D] }, votes: { zed: B } });
    expect(lineUp(p, all)).toEqual([{ id: B, by: ['ana', 'ben'], votes: [] }]);
  });
  it('never brings back one that has played while somebody still has it on their list', () => {
    const id = (n: number) => `song${String(n).padStart(7, '0')}`, people = Array.from({ length: 12 }, (_, i) => `u${i}`);
    let p = party({ track: { kind: 'video', id: id(0) }, asks: Object.fromEntries(people.map((u, i) => [u, [1, 2, 3, 4, 5].map((k) => id(i * 5 + k))])) });
    const heard = [p.track.id];
    for (let up = lineUp(p, people)[0]; up; up = lineUp(p, people)[0]) { p = { ...p, played: playedWith(p, p.track.id), track: { kind: 'video', id: up.id } }; heard.push(up.id); }
    expect(heard).toHaveLength(61); expect(new Set(heard).size).toBe(61);
    // The host puts on a hundred more: the list still empty, the record still within what the rules take.
    for (let n = 100; n < 200; n++) p = { ...p, played: playedWith(p, p.track.id), track: { kind: 'video', id: id(n) } };
    expect(lineUp(p, people)).toEqual([]); expect(p.played).toHaveLength(MAX_PLAYED); expect(p.played.at(-1)).toBe(id(198));
  });
  it('gives each person five, and frees a place once theirs has played', () => {
    const five = [A, B, C, D, 'eeeeeeeeeee'];
    expect(addAsk(party({ asks: { ben: five } }), 'ben', 'fffffffffff')).toBeNull();
    expect(addAsk(party({ asks: { ben: five }, played: [A] }), 'ben', 'fffffffffff')).toEqual([B, C, D, 'eeeeeeeeeee', 'fffffffffff']);
    expect(addAsk(party(), 'ben', A)).toEqual([A]);
  });
  it('seats the host first and nobody who has left the group', () => {
    expect(seats(party({ here: { ben: { at: 1 }, ana: { at: 2 }, zed: { at: 0 } } }), all)).toEqual(['ana', 'ben']);
  });
});

it('reads links, times and pinned moments', () => {
  expect(trackOf({ platform: 'youtube', kind: 'video', id: A })).toEqual({ kind: 'video', id: A });
  expect(trackOf({ platform: 'youtube', kind: 'playlist', id: 'PLxxxxxxxxxxxx' })).toBeNull();
  expect([clock(754), clock(3754), clock(5)]).toEqual(['12:34', '1:02:34', '0:05']);
  expect(readPin(pinRef(A, 754.9))).toEqual({ id: A, s: 754 });
  expect(readPin('Romans 8')).toBeNull();
});
