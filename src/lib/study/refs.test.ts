import { describe, expect, it } from 'vitest';
import { countRanges, firstChapter, inRange, parseRanges, rangeLabel } from './refs';

describe('parseRanges', () => {
  it('reads lists, carrying the book and chapter along', () => {
    expect(parseRanges('Genesis 3:1–6, 13; Luke 22:31–34').map(rangeLabel)).toEqual(['Genesis 3:1–6', 'Genesis 3:13', 'Luke 22:31–34']);
    expect(parseRanges('Genesis 27:46–28:5').map(rangeLabel)).toEqual(['Genesis 27:46–28:5']);
    expect(parseRanges('Psalm 23; 1 Samuel 3–4').map(rangeLabel)).toEqual(['Psalm 23', '1 Samuel 3–4']);
  });
  it('leaves out what it cannot read, and chapters that do not exist', () => {
    expect(parseRanges('nonsense; Jude 9')).toEqual([]);
    expect(countRanges('nonsense; Jude 9')).toBe(2);
  });
});
it('firstChapter opens the first passage', () => { expect(firstChapter('Ruth 1:14–18; Matthew 1:5')).toBe('Ruth 1'); expect(firstChapter('')).toBe(''); });
it('inRange handles passages that cross a chapter, and whole chapters', () => {
  const [r] = parseRanges('Genesis 27:46–28:5');
  expect([inRange(r, 27, 45), inRange(r, 27, 46), inRange(r, 28, 5), inRange(r, 28, 6)]).toEqual([false, true, true, false]);
  expect(inRange(parseRanges('Psalm 23')[0], 23, 6)).toBe(true);
});
