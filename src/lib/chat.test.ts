import { describe, expect, it } from 'vitest';
import { ageOn, blockedReason, isAdult, joinBlock, type Group } from './chat';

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
});
