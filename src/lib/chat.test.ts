import { describe, expect, it } from 'vitest';
import { ageOn, blockedReason, joinBlock, type Group, type Profile } from './chat';

const adult: Profile = { by: 1990, bm: 1, name: 'Ana' };
const teen: Profile = { by: new Date().getFullYear() - 15, bm: 1, name: 'Tia' };
const g = (over: Partial<Group> = {}): Group => ({ id: 'g', kind: 'circle', name: 'C', church: 'Grace', owner: 'a', memberIds: ['a'], names: { a: 'A' }, teens: [], watchers: [], parents: {}, ...over });

describe('chat rules in the app (mirror firestore.rules)', () => {
  it('works out age from month and year', () => {
    expect(ageOn({ by: 2010, bm: 6 }, new Date(2026, 4, 1))).toBe(15);
    expect(ageOn({ by: 2010, bm: 6 }, new Date(2026, 5, 1))).toBe(16);
  });
  it('blocks phone and bank numbers but not verse references (SAFE-003)', () => {
    expect(blockedReason('082 555 1234')).not.toBe('');
    expect(blockedReason('+27 (82) 555-1234')).not.toBe('');
    expect(blockedReason('acc 6201234567')).not.toBe('');
    expect(blockedReason('Romans 8:28-30 and 2 Timothy 2:15')).toBe('');
  });
  it('explains why someone cannot join', () => {
    expect(joinBlock(g(), 'b', adult, null, false)).toBe('');
    expect(joinBlock(g({ teens: ['t'] }), 'b', adult, null, false)).toMatch(/closed to new adults/);
    expect(joinBlock(g({ kind: 'partner', memberIds: ['a', 'c'] }), 'b', adult, null, false)).toMatch(/two people/);
    expect(joinBlock(g({ church: '' }), 't', teen, { parent: 'm', teenName: 'Tia' }, true)).toMatch(/church/);
    expect(joinBlock(g(), 't', teen, null, false)).toMatch(/parent/);
    expect(joinBlock(g(), 't', teen, { parent: 'm', teenName: 'Tia' }, false)).toMatch(/Waiting/);
    expect(joinBlock(g(), 't', teen, { parent: 'm', teenName: 'Tia' }, true)).toBe('');
  });
});
