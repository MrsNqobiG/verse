import { describe, expect, it } from 'vitest';
import { moveFor } from './motion';
describe('which way a screen comes from (ACC-016)', () => {
  it('goes sideways between tabs, in the order they sit', () => {
    expect(moveFor('/today', '/study')).toBe('right');
    expect(moveFor('/connect', '/bible')).toBe('left');
    expect(moveFor('/connect/drop', '/connect/play')).toBe('right');
    expect(moveFor('/connect/play', '/connect')).toBe('left');
  });
  it('goes in and back out of pages', () => {
    expect(moveFor('/study', '/study/plans')).toBe('forward');
    expect(moveFor('/study/plans', '/study')).toBe('back');
    expect(moveFor('/today', '/you')).toBe('forward');
    expect(moveFor('/you', '/today', true)).toBe('back');
    expect(moveFor('/connect', '/connect/room')).toBe('forward');
  });
});
