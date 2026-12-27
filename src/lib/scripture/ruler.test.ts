import { describe, expect, it } from 'vitest';
import { fitRuler, linesOf } from './ruler';

const line = (top: number, height = 20) => ({ top, bottom: top + height });
describe('the reading ruler (ACC-016)', () => {
  const lines = [line(100), line(125), line(150), line(190), line(215)];
  it('reads one line where a line is in several pieces, and leaves out verse numbers', () => {
    expect(linesOf([line(125), line(100), line(101), line(96, 11), line(150)])).toEqual([{ top: 100, bottom: 121 }, line(125), line(150)]);
    expect(linesOf([])).toEqual([]);
  });
  it('sits on the two lines nearest to where it was', () => { expect(fitRuler(lines, 131)).toEqual({ top: 125, bottom: 170 }); expect(fitRuler(lines, 9999)).toEqual({ top: 190, bottom: 235 }); });
  it('moves a line at a time, across the space between verses, and stops at both ends', () => {
    expect(fitRuler(lines, 125, 1)).toEqual({ top: 150, bottom: 210 }); expect(fitRuler(lines, 150, -1)).toEqual({ top: 125, bottom: 170 });
    expect(fitRuler(lines, 100, -1)?.top).toBe(100); expect(fitRuler(lines, 190, 1)?.top).toBe(190);
  });
  it('copes with one line, or none', () => { expect(fitRuler([line(100)], 300, 1)).toEqual(line(100)); expect(fitRuler([], 300)).toBeNull(); });
});
