import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('./cloud', () => ({ pullBackup: vi.fn(), pushBackup: vi.fn() }));
import { pullBackup, pushBackup } from './cloud';
import { write } from './store';
import { afterSignOut, startSync, stopSync } from './sync';
import { EDITS_KEY } from './edits';
import { VIBES_KEY, forgetVibe, keepVibe, vibes } from './vibeKept';

// Two phones, one account, one backup. A phone is its storage; only one is "in the hand" at a time.
type Phone = Map<string, string>;
let hand: Phone, clock = 1_000, cloud: { data: Record<string, string>; updatedAt: number } | null;
const phone = (init: Record<string, unknown> = {}): Phone => new Map([['verse:sync-meta', '{"uid":"me"}'], ...Object.entries(init).map(([k, v]) => [`verse:${k}`, JSON.stringify(v)] as [string, string])]);
const on = (p: Phone) => { stopSync(); hand = p; clock += 1000; };
/** The person does something: the same path as every setter in the app. */
const edit = (p: Phone, key: string, v: unknown) => { on(p); write(key, v, true); const m = JSON.parse(p.get('verse:sync-meta')!); p.set('verse:sync-meta', JSON.stringify({ ...m, dirty: true })); };
/** A screen opens and stores its starting value: nobody typed anything. */
const opens = (p: Phone, key: string, v: unknown) => { on(p); if (!p.has(`verse:${key}`)) write(key, v); const m = JSON.parse(p.get('verse:sync-meta')!); p.set('verse:sync-meta', JSON.stringify({ ...m, dirty: true })); };
const sync = async (p: Phone) => { on(p); await startSync('me'); stopSync(); };
const has = (p: Phone, key: string) => JSON.parse(p.get(`verse:${key}`) ?? 'null');

beforeEach(() => {
  cloud = null; vi.spyOn(Date, 'now').mockImplementation(() => clock);
  vi.stubGlobal('localStorage', new Proxy({ getItem: (k: string) => hand.get(k) ?? null, setItem: (k: string, v: string) => void hand.set(k, v), removeItem: (k: string) => void hand.delete(k) },
    { ownKeys: (o) => [...Reflect.ownKeys(o), ...hand.keys()], getOwnPropertyDescriptor: (o, k) => (hand.has(k as string) ? { enumerable: true, configurable: true, value: hand.get(k as string) } : Reflect.getOwnPropertyDescriptor(o, k)) }));
  vi.stubGlobal('window', { dispatchEvent: () => true, addEventListener: () => {}, removeEventListener: () => {}, setTimeout });
  vi.stubGlobal('CustomEvent', class { constructor(public type: string, public init?: unknown) {} });
  vi.mocked(pullBackup).mockReset().mockImplementation(async () => (cloud ? structuredClone(cloud) : null));
  vi.mocked(pushBackup).mockReset().mockImplementation(async (_u, data, seen) => {
    if (seen !== undefined && (cloud?.updatedAt ?? null) !== seen) throw Object.assign(new Error('moved'), { code: 'backup-moved' });
    clock += 1; cloud = { data: structuredClone(data), updatedAt: clock };
  });
});
const entry = (id: string, at: number, text = id) => ({ id, kind: 'free', ref: 'John 3', at, lines: [{ q: '', a: text }] });
const ids = (l: { id: string }[]) => l.map((x) => x.id).sort();
/** Both phones have backed up before, holding the same thing. */
async function pair(init: Record<string, unknown>) { const a = phone(), b = phone(); for (const [k, v] of Object.entries(init)) edit(a, k, v); await sync(a); await sync(b); return [a, b] as const; }

describe('two phones, one account', () => {
  it('keeps a journal entry written on each', async () => {
    const [a, b] = await pair({ 'study:journals': [entry('old', 1)] });
    edit(a, 'study:journals', [entry('fromA', 5), entry('old', 1)]); await sync(a);
    edit(b, 'study:journals', [entry('fromB', 6), entry('old', 1)]); await sync(b); await sync(a);
    for (const p of [a, b]) expect(has(p, 'study:journals').map((x: { id: string }) => x.id)).toEqual(['fromB', 'fromA', 'old']);
  });
  it('never puts an untouched page over something written', async () => {
    const [a, b] = await pair({ name: 'T' });
    edit(a, 'journal:John 3', { text: 'What I heard today', share: 'private' }); await sync(a);
    opens(b, 'journal:John 3', { text: '', share: 'private' }); await sync(b); await sync(a);
    for (const p of [a, b]) expect(has(p, 'journal:John 3').text).toBe('What I heard today');
  });
  it('protects writing from before edits were dated, too', async () => {
    const a = phone({ 'journal:John 3': { text: 'Years ago', share: 'private' }, prayers: [{ id: 'p1', at: 1 }] }), b = phone({ prayers: [{ id: 'p2', at: 2 }] });
    await sync(a); opens(b, 'journal:John 3', { text: '', share: 'private' }); await sync(b); await sync(a);
    expect(has(a, 'journal:John 3').text).toBe('Years ago'); expect(ids(has(a, 'prayers'))).toEqual(['p1', 'p2']); expect(ids(has(b, 'prayers'))).toEqual(['p1', 'p2']);
  });
  it('brings over a page the other phone has never opened, instead of dropping it from the backup', async () => {
    const [a, b] = await pair({ name: 'T' });
    edit(a, 'person:ruth', 'Loyal'); await sync(a); edit(b, 'person:job', 'Patient'); await sync(b);
    expect(has(b, 'person:ruth')).toBe('Loyal'); expect(JSON.parse(cloud!.data['person:ruth'])).toBe('Loyal');
  });
  it('lets a deletion stand, and an edit after it win', async () => {
    const [a, b] = await pair({ 'study:sermons': [entry('x', 1), entry('y', 2)] });
    edit(a, 'study:sermons', [entry('y', 2)]); await sync(a);
    edit(b, 'study:sermons', [entry('x', 1), entry('y', 2, 'more')]); await sync(b); await sync(a);
    for (const p of [a, b]) { expect(ids(has(p, 'study:sermons'))).toEqual(['y']); expect(has(p, 'study:sermons')[0].lines[0].a).toBe('more'); }
    edit(a, 'study:sermons', []); edit(b, 'study:sermons', [entry('y', 2, 'changed since')]); await sync(a); await sync(b); await sync(a);
    expect(has(a, 'study:sermons')[0].lines[0].a).toBe('changed since');
  });
  it('takes the later of two edits to the same page, whichever phone backs up first', async () => {
    const [a, b] = await pair({ 'journal:Acts 2': { text: 'start', share: 'private' } });
    edit(a, 'journal:Acts 2', { text: 'earlier', share: 'private' }); edit(b, 'journal:Acts 2', { text: 'later', share: 'private' });
    await sync(b); await sync(a); await sync(b);
    for (const p of [a, b]) expect(has(p, 'journal:Acts 2').text).toBe('later');
  });
  it('still lets you win on a phone whose clock is behind', async () => {
    const [a, b] = await pair({ name: 'T' });
    clock += 9e6; edit(a, 'name', 'From the fast phone'); await sync(a); clock -= 9e6; await sync(b);
    edit(b, 'name', 'Changed after'); await sync(b); await sync(a);
    expect(has(a, 'name')).toBe('Changed after');
  });
  it('joins chapters ticked on each phone in the same plan', async () => {
    const plan = (read: string[], extra = {}) => ({ p: { start: '2026-12-01', rest: [], read, ...extra } });
    const [a, b] = await pair({ 'plan-progress': plan(['John 1', 'John 2']) });
    edit(a, 'plan-progress', plan(['John 1', 'John 2', 'John 3'])); await sync(a);
    edit(b, 'plan-progress', plan(['John 1', 'John 4'], { paused: true })); await sync(b); await sync(a); // B unticked John 2
    for (const p of [a, b]) { expect(has(p, 'plan-progress').p.read.sort()).toEqual(['John 1', 'John 3', 'John 4']); expect(has(p, 'plan-progress').p.paused).toBe(true); }
    edit(b, 'plan-progress', { p: { ...has(b, 'plan-progress').p, paused: false } }); edit(a, 'plan-progress', { p: { ...has(a, 'plan-progress').p, read: ['John 1', 'John 3', 'John 4', 'John 5'] } });
    await sync(b); await sync(a); await sync(b); // a later tick doesn't undo the other phone's change to the plan
    for (const p of [a, b]) { expect(has(p, 'plan-progress').p.paused).toBe(false); expect(has(p, 'plan-progress').p.read).toContain('John 5'); }
    edit(a, 'plan-progress', {}); await sync(a); await sync(b); expect(has(b, 'plan-progress')).toEqual({});
  });
  it('keeps a plan ticked after the other phone deleted it', async () => {
    const [a, b] = await pair({ 'plan-progress': { p: { start: 's', rest: [], read: ['John 1'] } } });
    edit(a, 'plan-progress', {}); edit(b, 'plan-progress', { p: { start: 's', rest: [], read: ['John 1', 'John 2'] } }); await sync(a); await sync(b); await sync(a);
    expect(has(a, 'plan-progress').p.read).toContain('John 2');
  });
  it('never lets a change of country switch discreet mode off, and lets the person do it (DISC-001)', async () => {
    const at = (cc: string, discreet: boolean) => ({ cc, city: '', discreet }), [a, b] = await pair({ 'connect-place': at('ZA', false) });
    edit(a, 'connect-place', at('ZA', true)); edit(b, 'connect-place', at('KE', false)); await sync(a); await sync(b); await sync(a);
    for (const p of [a, b]) expect(has(p, 'connect-place')).toEqual(at('KE', true));
    edit(b, 'connect-place', at('KE', false)); await sync(b); await sync(a); expect(has(a, 'connect-place').discreet).toBe(false);
  });
  it("never tells one phone about the other's downloads, or where it was signing in from", async () => {
    const a = phone({ name: 'T', 'voice-ready': true, 'voice-natural': true, 'way-back': { path: '/chat', at: 1 } }), b = phone();
    await sync(a); cloud!.data['voice-ready'] = 'true'; // and a backup from before this
    await sync(b); expect(has(b, 'name')).toBe('T'); for (const k of ['voice-ready', 'voice-natural', 'way-back']) expect(has(b, k)).toBeNull();
  });
  it('keeps everyone blocked on either phone, and both study histories', async () => {
    const [a, b] = await pair({ 'chat-blocks': ['u1'], 'study:log': [{ day: 'd', at: 1 }] });
    edit(a, 'chat-blocks', ['u1', 'u2']); edit(a, 'study:log', [{ day: 'd', at: 1 }, { day: 'd', at: 5 }]); await sync(a);
    edit(b, 'chat-blocks', ['u1', 'u3']); edit(b, 'study:log', [{ day: 'd', at: 1 }, { day: 'd', at: 3 }]); await sync(b); await sync(a);
    for (const p of [a, b]) { expect(has(p, 'chat-blocks').sort()).toEqual(['u1', 'u2', 'u3']); expect(has(p, 'study:log').map((x: { at: number }) => x.at)).toEqual([1, 3, 5]); }
  });
  it('keeps a vibe check from each phone, and a forgotten one stays forgotten (GAM-107)', async () => {
    const keeps = (p: Phone, quiz: string, r: string) => { edit(p, 'name', `T${clock}`); keepVibe(quiz, r); }; // changing the name marks the phone as having something to back up
    const [a, b] = await pair({ name: 'T' }); keeps(a, 'snack', 'manna'); await sync(a); keeps(b, 'duo', 'figs'); await sync(b); await sync(a);
    for (const p of [a, b]) expect([has(p, VIBES_KEY).snack.r, has(p, VIBES_KEY).duo.r]).toEqual(['manna', 'figs']);
    edit(a, 'name', 'U'); expect(forgetVibe('snack', vibes().snack)).toBe(true); await sync(a);
    keeps(b, 'duo', 'honey'); await sync(b); await sync(a);
    for (const p of [a, b]) expect([has(p, VIBES_KEY).snack.r, has(p, VIBES_KEY).duo.r]).toEqual(['', 'honey']);
  });
  it('looks again when the other phone backs up in the middle', async () => {
    const [a, b] = await pair({ prayers: [] });
    edit(b, 'prayers', [{ id: 'b', at: 2 }]); edit(a, 'prayers', [{ id: 'a', at: 1 }]);
    const real = vi.mocked(pushBackup).getMockImplementation()!;
    vi.mocked(pushBackup).mockImplementationOnce(async (u, d, seen) => { cloud = { data: { ...cloud!.data, prayers: b.get('verse:prayers')!, [EDITS_KEY]: b.get(`verse:${EDITS_KEY}`)! }, updatedAt: clock += 5 }; return real(u, d, seen); });
    await sync(a);
    expect(ids(JSON.parse(cloud!.data.prayers))).toEqual(['a', 'b']); expect(ids(has(a, 'prayers'))).toEqual(['a', 'b']);
  });
  it('never puts the time of a private or phone-only answer in the backup, and clears the dates at sign-out', async () => {
    const a = phone(); edit(a, 'heard', [{ id: 'x' }]); edit(a, 'consents', { sync: true }); edit(a, 'prayers', [{ id: 'p', at: 1 }]); await sync(a);
    expect(Object.keys(JSON.parse(cloud!.data[EDITS_KEY]))).toEqual(['prayers|p']);
    on(a); afterSignOut(); expect(a.has(`verse:${EDITS_KEY}`)).toBe(false);
  });
  it('stays small enough to back up after years of use', async () => {
    const cards = Array.from({ length: 2000 }, (_, i) => ({ id: `card-${i}`, ref: 'John 3:16' })), a = phone();
    edit(a, 'study:cards', cards); expect(a.get(`verse:${EDITS_KEY}`)!.length).toBeLessThan(90_000);
    edit(a, 'study:cards', []); clock += 500 * 86_400_000; await sync(a); await sync(a); // deletions are forgotten after a year or so
    expect(a.get(`verse:${EDITS_KEY}`)?.length ?? 0).toBeLessThan(100);
  });
});
