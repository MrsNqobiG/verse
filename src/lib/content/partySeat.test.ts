import { afterEach, beforeEach, expect, it, vi } from 'vitest';

// Sitting down in a party (MED-060): the seat's own server time is what sets this phone's clock.
let seat: unknown, slow: number[] = [], wrote = 0;
vi.mock('../cloud', () => ({ cloud: async () => ({ db: {} }) }));
vi.mock('firebase/firestore', () => ({ doc: () => ({}), serverTimestamp: () => 'now', updateDoc: async () => { wrote++; vi.setSystemTime(Date.now() + (slow.shift() ?? 0)); }, getDoc: async () => ({ data: () => ({ here: seat ? { me: seat } : {} }) }) }));
const { comeIn, serverNow, setAhead } = await import('./partyCloud');
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); setAhead(0); slow = []; wrote = 0; });
afterEach(() => { vi.useRealTimers(); });

it('a seat that is gone again by the time I look means I am not in', async () => {
  seat = undefined;
  await expect(comeIn('g1', 'me')).rejects.toThrow('No seat');
  expect(Math.abs(serverNow() - Date.now())).toBeLessThan(50);
});
it('a seat with its time sets the clock', async () => {
  seat = { at: { toMillis: () => Date.now() - 60_000 } };
  await comeIn('g1', 'me');
  expect(Math.abs(serverNow() - (Date.now() - 60_000))).toBeLessThan(2000);
});
it('an answer that took too long doesn\'t set the clock: the next one does', async () => {
  seat = { at: { toMillis: () => Date.now() } }; slow = [8000, 100];
  await comeIn('g1', 'me');
  expect(wrote).toBe(2); expect(Math.abs(serverNow() - Date.now())).toBeLessThan(100);
});
it('and if they all do, I am not in', async () => {
  seat = { at: { toMillis: () => Date.now() } }; slow = [8000, 8000, 8000];
  await expect(comeIn('g1', 'me')).rejects.toThrow('Too slow'); expect(serverNow()).toBe(Date.now());
});
it('once I have given up waiting, a late answer changes nothing', async () => {
  seat = { at: { toMillis: () => Date.now() - 60_000 } }; let waiting = true;
  const going = comeIn('g1', 'me', () => waiting); waiting = false; await going.catch(() => {});
  expect(serverNow()).toBe(Date.now());
});
