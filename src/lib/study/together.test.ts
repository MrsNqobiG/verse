import { describe, expect, it } from 'vitest';
import { ICONS, addNode, newMap } from './mapping';
import { LEFT, LIMIT, STUCK_MS, WHAT_LABEL, chaptersIn, goalLine, groupMap, journalDraft, mapDraft, minsLeft, names, roleIn, seated, sealed, textProblem, visible, type Shared } from './together';

const g = { memberIds: ['me', 'ben', 'cal'], names: { me: 'Me', ben: 'Ben', cal: 'Cal' } };
const note = (id: string, at: number, text = id, over = {}): Shared => ({ id, at, text, from: 'ben', kind: 'note', on: 's', icon: ICONS[0], ...over }) as Shared;
const link = (id: string, a: string, b: string): Shared => ({ id, at: 9, text: 'because', from: 'ben', kind: 'link', on: 's', a, b });

describe('one thing at a time, seen before it is sent (STU-032, STU-105)', () => {
  it('a journal page shares the person\'s words and never the prompts or blanks', () => {
    expect(journalDraft({ ref: 'Psalm 13', lines: [{ a: ' How long ' }, { a: ' ' }, { a: 'Still here' }] }))
      .toEqual({ what: 'journal', ref: 'Psalm 13', text: 'How long\n\nStill here' });
  });
  it('a sealed letter stays sealed until its day', () => {
    expect(sealed({ openOn: '2027-12-23' }, '2026-12-23')).toBe(true);
    expect(sealed({ openOn: '2026-12-23' }, '2026-12-23')).toBe(false);
    expect(sealed({}, '2026-12-23')).toBe(false);
  });
  it('a map goes as words', () => {
    const d = mapDraft(addNode(newMap('Luke 19', 'Luke 19', 0), { text: 'Zacchaeus' }, 'n1'));
    expect(d).toMatchObject({ what: 'map', ref: 'Luke 19' }); expect(d.text).toContain('Zacchaeus');
  });
  it('says why something can\'t go', () => {
    expect(textProblem('  ', LIMIT.comment)).toMatch(/nothing here/);
    expect(textProblem('x'.repeat(1003), LIMIT.comment)).toMatch(/3 characters/);
    expect(textProblem('call 082 555 1234', LIMIT.comment)).toMatch(/phone or bank/);
    expect(textProblem('Romans 8:28-30', LIMIT.comment)).toBe('');
    expect(Object.keys(WHAT_LABEL)).toEqual(['study', 'insight', 'journal', 'map']);
  });
  it('keeps people hidden on this phone out, and names who said Amen', () => {
    expect(visible([{ from: 'ben' }, { from: 'cal' }], ['ben'])).toEqual([{ from: 'cal' }]);
    expect(names([], g, 'me')).toBe(''); expect(names(['ben'], g, 'me')).toBe('Ben');
    expect(names(['ben', 'me', 'gone'], g, 'me')).toBe('You, Ben and someone who left');
  });
});
describe('group goals (STU-103)', () => {
  it('counts chapters between everyone', () => {
    expect(chaptersIn('Mark')).toBe(16); expect(chaptersIn('Nope')).toBe(0);
    expect(goalLine({ total: 16, read: [] })).toMatch(/16 chapters to share/); expect(goalLine({ total: 1, read: [] })).toMatch(/1 chapter to/);
    expect(goalLine({ total: 16, read: [1, 2, 2] })).toBe('2 of 16 chapters read between you.'); expect(goalLine({ total: 2, read: [1, 2] })).toMatch(/All of it/);
  });
});
describe('group study (STU-018)', () => {
  it('knows who leads, and when anyone may', () => {
    const at = 1e12;
    expect(roleIn({ leader: 'me', at }, g, 'me', at)).toBe('leading'); expect(roleIn({ leader: 'ben', at }, g, 'me', at)).toBe('following');
    expect(roleIn({ leader: 'ben', at }, g, 'me', at + STUCK_MS + 1)).toBe('stuck'); expect(roleIn({ leader: 'left', at }, g, 'me', at)).toBe('stuck');
    expect(roleIn({ leader: '', at }, g, 'me', at)).toBe('ended');
    expect(roleIn({ leader: LEFT, at }, g, 'me', at)).toBe('stuck'); // the leader left the group: still running, for anyone to pick up
  });
  it('builds one map from everyone\'s notes, and drops links to notes that are gone', () => {
    const m = groupMap([note('b', 2), link('l1', 'a', 'b'), note('a', 1), note('c', 3, '', { hidden: true }), link('l2', 'a', 'c')], { ref: 'Luke 19', key: 'c' });
    expect(m.nodes.map((n) => n.id)).toEqual(['a', 'b']); expect(m.edges).toEqual([{ a: 'a', b: 'b', why: 'because' }]); expect(m.key).toBeUndefined();
    const more = groupMap([note('b', 2), note('a', 1), note('d', 4)], { ref: 'Luke 19', key: 'a' });
    expect(more.nodes.slice(0, 2)).toEqual(m.nodes); expect(more.key).toBe('a');
  });
});
describe('the quiet room (STU-107)', () => {
  it('shows only who is still here, and how long is left', () => {
    expect(seated([{ uid: 'a', until: 50 }, { uid: 'b', until: 5 }, { uid: 'c', until: 20 }], 10).map((c) => c.uid)).toEqual(['c', 'a']);
    expect(minsLeft(61_000, 0)).toBe(2); expect(minsLeft(0, 5)).toBe(0);
  });
});
