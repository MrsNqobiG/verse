import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addLast, chapterAt, clock, keepPlace, keyOf, move, next, NOTHING, playNow, read, readLink, remove, shareLink, type Item } from './podQueue';
import { chapters, parseFeed } from './rss';
import { createPlayer, LISTENING_KEY } from './podPlayer';
import { clearPersonal, syncable } from '../sync';

const item = (n: number): Item => ({ show: { id: '7', title: 'Show', image: '' }, ep: { id: `e${n}`, title: `Ep ${n}`, date: 0, audio: `https://cdn.example.org/${n}.mp3`, type: 'audio/mpeg', seconds: 600, link: '', summary: '' } });
const ids = (l: { queue: Item[] }) => l.queue.map((i) => i.ep.id);
const K = (n: number) => keyOf(item(n));

describe('the podcast queue (MED-030)', () => {
  it('adds once, never the one playing, and reorders within its ends', () => {
    let l = playNow(NOTHING, item(1));
    for (const n of [2, 3, 2, 1]) l = addLast(l, item(n));
    expect(ids(l)).toEqual(['e2', 'e3']);
    expect(ids(move(l, K(3), -1))).toEqual(['e3', 'e2']);
    expect(move(l, K(2), -1)).toBe(l); expect(move(l, K(3), 1)).toBe(l);
    expect(ids(remove(l, K(2)))).toEqual(['e3']);
  });
  it('puts something half heard back at the front, and drops something barely started', () => {
    const l = addLast(playNow(NOTHING, item(1)), item(2));
    expect(ids(playNow(l, item(3)))).toEqual(['e2']);
    expect(ids(playNow(keepPlace(l, K(1), 100, 600), item(3)))).toEqual(['e1', 'e2']);
    expect(ids(playNow(keepPlace(l, K(1), 100, 600), item(2)))).toEqual(['e1']);
  });
  it('forgets the place of a finished episode and keeps a skipped one', () => {
    const l = keepPlace(addLast(playNow(NOTHING, item(1)), item(2)), K(1), 100, 600);
    expect(next(l, true)).toMatchObject({ now: { ep: { id: 'e2' } }, queue: [], at: {} });
    expect(next(l, false).at[K(1)]).toEqual({ t: 100, d: 600 });
    expect(next(next(l, true), true).now).toBeNull();
  });
  it('keeps no place near the start or the end, and at most 60 of them', () => {
    expect(keepPlace(NOTHING, 'a', 5, 600).at).toEqual({});
    expect(keepPlace(keepPlace(NOTHING, 'a', 50, 600), 'a', 590, 600).at).toEqual({});
    let l = NOTHING; for (let i = 0; i < 70; i++) l = keepPlace(l, `k${i}`, 50, 0);
    expect(Object.keys(l.at)).toHaveLength(60); expect(l.at.k69).toBeTruthy(); expect(l.at.k0).toBeUndefined();
  });
  it('survives a damaged store, and never plays anything but https', () => {
    for (const bad of [null, '', '{', 'null', '[]', '{"queue":5}']) expect(read(bad), String(bad)).toMatchObject({ now: null, queue: [], rate: 1 });
    const evil = { ...item(1), ep: { ...item(1).ep, audio: 'javascript:alert(1)' } };
    expect(read(JSON.stringify({ now: evil, queue: [evil, item(2)], at: { a: { t: 'x' } }, rate: 99 }))).toEqual({ now: null, queue: [item(2)], at: {}, rate: 1 });
  });
  it('shares a link that reads back, and refuses nonsense', () => {
    const odd = { ...item(1), ep: { ...item(1).ep, id: 'https://x.org/?p=1&q=é' } };
    expect(readLink(new URL(shareLink(odd, 754.9, 'https://app.example')).searchParams)).toEqual({ show: '7', ep: odd.ep.id, t: 754 });
    const long = { ...odd, ep: { ...odd.ep, id: 'https://x.org/' + 'a'.repeat(900) } }; // some shows name an episode by its whole address
    expect(readLink(new URL(shareLink(long, 0, 'https://app.example')).searchParams)?.ep).toBe(long.ep.id);
    expect(shareLink(item(1), 4, 'https://app.example')).not.toContain('t=');
    expect(readLink(new URLSearchParams('show=../evil&ep=1'))).toBeNull();
    expect(readLink(new URLSearchParams('show=7&ep=1&t=-5'))?.t).toBe(0);
  });
  it('writes times and finds the chapter playing', () => {
    expect([0, 65, 3723].map(clock)).toEqual(['0:00', '1:05', '1:02:03']);
    const c = [{ at: 5 }, { at: 60 }];
    expect([0, 5, 59, 60].map((t) => chapterAt(c, t))).toEqual([-1, 0, 0, 1]);
  });
});

describe('chapters, only where the show wrote them (MED-030)', () => {
  it('reads Podlove tags first, then a run of times in the notes', () => {
    expect(chapters('<psc:chapters><psc:chapter start="00:00:00.000" title="Hi &amp; hello"/><psc:chapter start="00:12:30" title="Ruth"/></psc:chapters>', '')).toEqual([{ at: 0, title: 'Hi & hello' }, { at: 750, title: 'Ruth' }]);
    expect(chapters('', 'Read Ruth 1:16 today.\n(0:00) Welcome\n12:30 - Ruth goes home\n1:02:03 Goodbye')).toEqual([{ at: 0, title: 'Welcome' }, { at: 750, title: 'Ruth goes home' }, { at: 3723, title: 'Goodbye' }]);
  });
  it('makes none from one time, or from times out of order', () => {
    expect(chapters('', 'Starts at\n12:30 sharp')).toEqual([]);
    expect(chapters('', '12:30 Later\n1:00 Earlier')).toEqual([]);
  });
  it('comes through a feed as an optional extra', () => {
    const feed = (d: string) => parseFeed(`<rss><channel><title>S</title><item><title>E</title><enclosure url="https://c.example.org/1.mp3"/><description><![CDATA[${d}]]></description></item></channel></rss>`)!.episodes[0];
    expect(feed('<ul><li>0:00 Start</li><li>5:00 Middle</li></ul>').chapters).toEqual([{ at: 0, title: 'Start' }, { at: 300, title: 'Middle' }]);
    expect(feed('<p>No times</p>')).not.toHaveProperty('chapters');
  });
  it('keeps the episodes when a show\'s chapters are broken', () => {
    const f = parseFeed('<rss><channel><title>T</title><item><title>E</title><enclosure url="https://a.b/c.mp3"/><psc:chapter start="0:00" title="&#99999999999;A"/><psc:chapter start="1:00" title="&#xFFFFFFF;B"/></item></channel></rss>');
    expect(f?.episodes).toHaveLength(1); expect(f?.episodes[0].chapters?.map((c) => c.title)).toEqual(['A', 'B']);
  });
  it('reads long notes in one pass, whatever they are made of', () => {
    for (const junk of ['<', '<script', '<style ', '\u00a0', '\u2028', '&#', '</p']) {
      const xml = `<rss><channel><title>T</title><item><title>E</title><enclosure url="https://a.b/c.mp3"/><content:encoded><![CDATA[0:00\n${junk.repeat(Math.floor(59_000 / junk.length))}]]></content:encoded></item></channel></rss>`;
      const t = performance.now(); expect(parseFeed(xml)?.episodes).toHaveLength(1); expect(performance.now() - t, JSON.stringify(junk)).toBeLessThan(400);
    }
  });
  it('is not slowed by a hostile feed', () => {
    const t0 = performance.now(); chapters('<psc:chapter '.repeat(200_000), ''); expect(performance.now() - t0).toBeLessThan(1000);
  });
});

describe('the one player (MED-030)', () => {
  beforeEach(() => { vi.stubGlobal('window', new EventTarget()); });
  const make = (kept: string | null = null) => {
    type Fake = { currentTime: number; duration: number; paused: boolean; ended: boolean; src: string; playbackRate: number; removeAttribute(): void; play: ReturnType<typeof vi.fn>; pause: ReturnType<typeof vi.fn> } & Record<'onpause' | 'onended' | 'onerror' | 'onplaying' | 'ontimeupdate' | 'onloadedmetadata', () => void>;
    const a = { currentTime: 0, duration: NaN, paused: true, ended: false, src: '', playbackRate: 1, removeAttribute: () => {},
      play: vi.fn(async () => { a.paused = false; }), pause: vi.fn(() => { if (!a.paused) { a.paused = true; a.onpause(); } }) } as unknown as Fake;
    const box = { v: kept }; let now = 0;
    const p = createPlayer(() => a as unknown as HTMLAudioElement, { get: () => box.v, set: (s) => { box.v = s; } }, () => now);
    return { p, a, box, tick: (t: number, ms = 0) => { now += ms; a.currentTime = t; a.ontimeupdate(); }, on: () => { (a.onloadedmetadata as (() => void) | null)?.(); a.onplaying(); } };
  };
  const kept = (b: { v: string | null }) => read(b.v);

  it('opens silent, and carries on from where it was', () => {
    const { p, a, on } = make(JSON.stringify({ now: item(1), queue: [], at: { [K(1)]: { t: 200, d: 600 } }, rate: 1.5 }));
    expect(a.play).not.toHaveBeenCalled(); expect(p.get().status).toBe('idle');
    p.toggle(); on();
    expect(a.currentTime).toBe(200); expect(a.playbackRate).toBe(1.5); expect(p.get().status).toBe('playing');
  });
  it('saves the place every half minute, not every second, and when paused', () => {
    const { p, box, tick, on } = make(); p.play(item(1)); on();
    tick(20, 20_000); expect(kept(box).at).toEqual({});
    tick(31, 11_000); expect(kept(box).at[K(1)].t).toBe(31);
    tick(40, 9_000); expect(kept(box).at[K(1)].t).toBe(31);
    p.pause(); expect(kept(box).at[K(1)].t).toBe(40);
  });
  it('goes to the next one when an episode ends, on the same audio element', () => {
    const { p, a, on } = make(); p.play(item(1)); p.add(item(2)); on();
    a.ended = true; a.onended(); a.ended = false;
    expect(p.get().now?.ep.id).toBe('e2'); expect(a.src).toContain('2.mp3'); expect(a.play).toHaveBeenCalledTimes(2);
    a.onended(); expect(p.get()).toMatchObject({ now: null, status: 'idle' });
  });
  it('stops at the end of the episode when asked to', () => {
    const { p, a, on } = make(); p.play(item(1)); p.add(item(2)); on(); p.sleep('end');
    a.onended(); expect(a.play).toHaveBeenCalledTimes(1); expect(p.get()).toMatchObject({ status: 'paused', sleep: 0, now: { ep: { id: 'e2' } } });
    p.toggle(); expect(a.src).toContain('2.mp3');
  });
  it('says when it fails, and play tries again from there', () => {
    const { p, a, on, tick } = make(); p.play(item(1)); on(); tick(25); a.onerror();
    expect(p.get().status).toBe('failed'); expect(p.get().at[K(1)].t).toBe(25); p.toggle(); expect(p.get().status).toBe('loading'); expect(a.play).toHaveBeenCalledTimes(2);
  });
  it('begins where you skipped to while it was still loading', () => {
    const kept = JSON.stringify({ now: item(1), queue: [], at: { [K(1)]: { t: 200, d: 1800, on: 1 } }, rate: 1 });
    const { p, a, on } = make(kept);
    p.toggle(); p.skip(30); expect(p.get().t).toBe(230); on(); expect(a.currentTime).toBe(230);
    p.play(item(1), 0); expect(a.currentTime).toBe(0); expect(p.get().t).toBe(0);
  });
  it('forgets everything when the phone is cleared for someone else (LEG-001)', () => {
    const { p, a, box, on } = make(); p.play(item(1)); p.add(item(2)); on(); box.v = null; p.reload();
    expect(a.pause).toHaveBeenCalled(); expect(p.get()).toMatchObject({ now: null, queue: [], status: 'idle' }); expect(box.v).toBeNull();
  });
});
describe('what you listen to stays on the phone (LEG-001)', () => {
  it('is never backed up, and goes at sign-out', () => {
    expect(syncable('verse:' + LISTENING_KEY)).toBe(false);
    const m = new Map([['verse:' + LISTENING_KEY, '{}']]);
    const store = new Proxy({}, { ownKeys: () => [...m.keys()], getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }), get: (_, k) => k === 'removeItem' ? (x: string) => m.delete(x) : undefined }) as unknown as Storage;
    expect(clearPersonal(store, new Map())).toEqual([LISTENING_KEY]); expect(m.size).toBe(0);
  });
});
