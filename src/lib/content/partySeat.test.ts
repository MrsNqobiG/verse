import { afterEach, beforeEach, expect, it, vi } from 'vitest';

// Sitting down in a party (MED-060): the seat's own server time is what sets this phone's clock.
let seat: unknown, slow: number[] = [], slowRead: number[] = [], wrote = 0, unread: unknown = null;
vi.mock('../cloud', () => ({ cloud: async () => ({ db: {} }) }));
vi.mock('firebase/firestore', () => ({ doc: () => ({}), serverTimestamp: () => 'now', updateDoc: async () => { wrote++; vi.setSystemTime(Date.now() + (slow.shift() ?? 0)); }, getDoc: async () => { if (unread) throw unread; const x = { here: seat ? { me: seat } : {} }; vi.setSystemTime(Date.now() + (slowRead.shift() ?? 0)); return { data: () => x }; } }));
const { comeIn, exportParties, serverNow, setAhead } = await import('./partyCloud');
const ON = { mark: 'when it began' } as never;
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); setAhead(0); slow = []; slowRead = []; wrote = 0; unread = null; });
afterEach(() => { vi.useRealTimers(); });

it('a seat that is gone again by the time I look means I am not in', async () => {
  seat = undefined;
  await expect(comeIn('g1', 'me', ON)).rejects.toThrow('No seat');
  expect(Math.abs(serverNow() - Date.now())).toBeLessThan(50);
});
it('a seat with its time sets the clock', async () => {
  seat = { at: { toMillis: () => Date.now() - 60_000 } };
  await comeIn('g1', 'me', ON);
  expect(Math.abs(serverNow() - (Date.now() - 60_000))).toBeLessThan(2000);
});
it('an answer that took too long doesn\'t set the clock: the next one does', async () => {
  seat = { at: { toMillis: () => Date.now() } }; slow = [8000, 100];
  await comeIn('g1', 'me', ON);
  expect(wrote).toBe(2); expect(Math.abs(serverNow() - Date.now())).toBeLessThan(100);
});
it('nor does one that was slow to read back: a reaction could have moved the time meanwhile (MED-060)', async () => {
  let reads = 0; seat = { at: { toMillis: () => Date.now() + (reads++ ? 0 : 6000) } }; slowRead = [8000, 100];
  await comeIn('g1', 'me', ON);
  expect(wrote).toBe(2); expect(Math.abs(serverNow() - Date.now())).toBeLessThan(200);
});
it('a reaction still on its way has no time yet, so it looks again', async () => {
  let reads = 0; seat = { get at() { return reads++ ? { toMillis: () => Date.now() } : null; } };
  await comeIn('g1', 'me', ON); expect(wrote).toBe(2);
});
it('a party that can\'t be reached is named in my download, and the rest of the file still comes (LEG-005)', async () => {
  unread = Object.assign(new Error('x'), { code: 'unavailable' });
  expect(await exportParties(['g1'], 'me')).toEqual([{ group: 'g1', missing: expect.stringContaining('couldn\'t reach') }]);
});
it('and if they all do, I am not in', async () => {
  seat = { at: { toMillis: () => Date.now() } }; slow = [8000, 8000, 8000];
  await expect(comeIn('g1', 'me', ON)).rejects.toThrow('Too slow'); expect(serverNow()).toBe(Date.now());
});
it('once I have given up waiting, a late answer changes nothing', async () => {
  seat = { at: { toMillis: () => Date.now() - 60_000 } }; let waiting = true;
  const going = comeIn('g1', 'me', ON, () => waiting); waiting = false; await going.catch(() => {});
  expect(serverNow()).toBe(Date.now());
});
it('a party the server hasn\'t heard of yet is never sat down in: it could be the next one by then (MED-060)', async () => {
  await expect(comeIn('g1', 'me', {})).rejects.toThrow('reached the server'); expect(wrote).toBe(0);
});
