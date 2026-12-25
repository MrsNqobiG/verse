import { describe, expect, it } from 'vitest';
import { CHECKIN_QUESTIONS, NUDGE_GAP, ageOn, blockedReason, canNudge, checkinQuestion, clearPages, isAdult, joinBlock, leaving, weekStart, type Group } from './chat';

const g = (over: Partial<Group> = {}): Group => ({ id: 'g', kind: 'circle', name: 'C', church: 'Grace', owner: 'a', memberIds: ['a'], names: { a: 'A' }, ...over });

describe('chat rules in the app (mirror firestore.rules)', () => {
  it('works out age from month and year', () => {
    expect(ageOn({ by: 2010, bm: 6 }, new Date(2026, 4, 1))).toBe(15);
    expect(ageOn({ by: 2010, bm: 6 }, new Date(2026, 5, 1))).toBe(16);
  });
  it('opens chat at 18 (decision 18 Dec 2026)', () => {
    const y = new Date().getFullYear();
    expect(isAdult({ by: y - 30, bm: 1, name: 'A' })).toBe(true);
    expect(isAdult({ by: y - 16, bm: 1, name: 'T' })).toBe(false);
  });
  it('blocks phone and bank numbers but not verse references (SAFE-003)', () => {
    expect(blockedReason('082 555 1234')).not.toBe('');
    expect(blockedReason('+27 (82) 555-1234')).not.toBe('');
    expect(blockedReason('acc 6201234567')).not.toBe('');
    expect(blockedReason('Romans 8:28-30 and 2 Timothy 2:15')).toBe('');
  });
  it('explains why someone cannot join', () => {
    expect(joinBlock(g(), 'b')).toBe('');
    expect(joinBlock(g({ kind: 'partner', memberIds: ['a', 'c'] }), 'b')).toMatch(/two people/);
  });
  it('says a closed or empty group is closed', () => {
    expect(joinBlock(g({ closing: true }), 'b')).toMatch(/closed/);
    expect(joinBlock(g({ memberIds: [] }), 'b')).toMatch(/closed/);
  });
  it('leaving closes the group only for the last person in it', () => {
    expect(leaving(g({ memberIds: ['a', 'b'] }), 'a')).toBe('leave');
    expect(leaving(g({ memberIds: ['a'] }), 'a')).toBe('close');
    expect(leaving(g({ memberIds: ['a'] }), 'b')).toBeNull(); expect(leaving(null, 'a')).toBeNull();
  });
  it('clears page by page, and carries on after being cut off', async () => {
    let list = Array.from({ length: 7 }, (_, i) => i), cut = true;
    const page = async () => list.slice(0, 3);
    const remove = async (x: number) => { if (x === 4 && cut) throw new Error('no signal'); list = list.filter((y) => y !== x); };
    await expect(clearPages(page, remove)).rejects.toThrow('no signal');
    expect(list).toEqual([4, 6]);
    cut = false;
    expect(await clearPages(page, remove)).toBe(2); expect(list).toEqual([]);
    expect(await clearPages(page, remove)).toBe(0);
  });
  it('waits for every removal, and a lost signal counts for more than a refusal', async () => {
    const no = (code: string) => Object.assign(new Error(code), { code }); let slow = false;
    const remove = async (x: number) => { if (x === 1) throw no('permission-denied'); await new Promise((r) => setTimeout(r, 20)); if (x === 2) throw no('unavailable'); slow = true; };
    await expect(clearPages(async () => [1, 2, 3], remove)).rejects.toThrow('unavailable'); expect(slow).toBe(true);
    await expect(clearPages(async () => [1], remove)).rejects.toThrow('permission-denied');
  });
  it('keeps the same check-in question all week and moves on each Monday (STU-104)', () => {
    const mon = Date.UTC(2026, 11, 14), sun = Date.UTC(2026, 11, 20, 23), next = Date.UTC(2026, 11, 21);
    expect(checkinQuestion(mon)).toBe(checkinQuestion(sun));
    expect(checkinQuestion(next)).not.toBe(checkinQuestion(sun));
    expect(weekStart(sun)).toBe(mon);
    expect(CHECKIN_QUESTIONS).toContain(checkinQuestion(next));
  });
  it('allows one nudge every 12 hours', () => {
    const now = Date.UTC(2026, 11, 19, 12);
    expect(canNudge([], 'a', now)).toBe(true);
    expect(canNudge([{ from: 'a', kind: 'nudge', at: now - 3600e3 }], 'a', now)).toBe(false);
    expect(canNudge([{ from: 'a', kind: 'nudge', at: now - NUDGE_GAP - 1 }], 'a', now)).toBe(true);
    expect(canNudge([{ from: 'b', kind: 'nudge', at: now }, { from: 'a', at: now }], 'a', now)).toBe(true);
  });
});
