import { beforeEach, describe, expect, it, vi } from 'vitest';
import { leaveFor, wayBack } from './wayBack';

const kept = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
beforeEach(() => kept.clear());

describe('the way back after signing in', () => {
  it('goes back once', () => { leaveFor('/connect/drop', 1000); expect(wayBack(2000)).toBe('/connect/drop'); expect(wayBack(2000)).toBeNull(); });
  it('forgets after an hour', () => { leaveFor('/connect', 0); expect(wayBack(3600001)).toBeNull(); });
  it('never leaves the app', () => { for (const p of ['https://elsewhere.example', '//elsewhere.example', 'connect']) { leaveFor(p, 0); expect(wayBack(1), p).toBeNull(); } });
});
