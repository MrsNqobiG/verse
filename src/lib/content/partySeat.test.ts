import { beforeEach, expect, it, vi } from 'vitest';

// Sitting down in a party (MED-060): the seat's own server time is what sets this phone's clock.
let seat: unknown;
vi.mock('../cloud', () => ({ cloud: async () => ({ db: {} }) }));
vi.mock('firebase/firestore', () => ({ doc: () => ({}), serverTimestamp: () => 'now', updateDoc: async () => {}, getDoc: async () => ({ data: () => ({ here: seat ? { me: seat } : {} }) }) }));
const { comeIn, serverNow, setAhead } = await import('./partyCloud');
beforeEach(() => setAhead(0));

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
