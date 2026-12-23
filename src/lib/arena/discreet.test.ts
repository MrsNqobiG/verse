import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../cloud', () => ({ pullBackup: vi.fn(), pushBackup: vi.fn() }));
import { apply, clearPersonal, snapshot } from '../sync';
import { cardFix, staysHidden, type Discreet } from './discreet';

const m = new Map<string, string>();
const store = new Proxy({ getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } as unknown as Storage,
  { ownKeys: () => [...m.keys()], getOwnPropertyDescriptor: (_, k) => (m.has(k as string) ? { enumerable: true, configurable: true, value: m.get(k as string) } : undefined) });
const place = (): Discreet => JSON.parse(store.getItem('verse:connect-place') ?? '{"discreet":false}');
const before = () => JSON.parse(store.getItem('verse:arena-joined')!).hidden as boolean;
const card = { cc: '', hide: true };

describe('signing out and back in never ends discreet mode (DISC-001)', () => {
  beforeEach(() => { m.clear(); store.setItem('verse:connect-place', '{"cc":"","discreet":true}'); store.setItem('verse:arena-joined', '{"uid":"ana","hidden":true}'); });
  it('with no backup, the card stays hidden for good', () => {
    clearPersonal(store, new Map());
    expect(place().discreet).toBe(false); expect(before()).toBe(true); // the setting is gone, the memory of the card isn't
    expect(cardFix(place(), before(), card)).toBeNull(); expect(staysHidden(place(), before(), card)).toBe(true);
  });
  it('an old backup that says discreet mode is off is not a new decision', () => {
    clearPersonal(store, new Map()); apply({ 'connect-place': '{"cc":"ZA","discreet":false}', 'arena-release': '{"uid":"ana"}' }, store);
    expect(place().discreet).toBe(false); expect(store.getItem('verse:arena-release')).toBeNull(); // never taken from a backup
    expect(cardFix(place(), before(), card)).toBeNull();
  });
  it('and the switch being turned off is never backed up', () => {
    store.setItem('verse:arena-release', '{"uid":"ana"}'); expect(snapshot(store, new Map())).not.toHaveProperty('arena-release');
  });
  it('with a backup, it stays hidden before the backup is back and after', () => {
    const saved = snapshot(store, new Map()); clearPersonal(store, new Map());
    expect(cardFix(place(), before(), card)).toBeNull();
    apply(saved, store);
    expect(place().discreet).toBe(true); expect(cardFix(place(), before(), card)).toBeNull();
  });
});
describe('the discreet switch and the card', () => {
  it('on hides the country, whatever the card says', () => {
    expect(cardFix({ discreet: true }, false, { cc: 'ZA' })).toEqual({ cc: '', hide: true });
    expect(cardFix({ discreet: true }, true, { cc: '', hide: false }, true)).toEqual({ cc: '', hide: true });
  });
  it('off lets the card go, but only on the phone that had hidden it', () => {
    expect(cardFix({ discreet: false }, true, card, true)).toEqual({ hide: false });
    expect(cardFix({ discreet: false }, false, card, true)).toBeNull(); // another phone is the discreet one
    expect(cardFix({ discreet: false }, true, { cc: 'ZA', hide: false }, true)).toBeNull();
  });
  it('a country, or rows still to be relabelled, is never called hidden', () => {
    for (const c of [{ cc: 'ZA', hide: false }, { cc: '', hide: false }, { ...card, tidy: true }, null]) expect(staysHidden({ discreet: true }, true, c)).toBe(false);
    expect(staysHidden({ discreet: false }, false, card)).toBe(false);
  });
});
