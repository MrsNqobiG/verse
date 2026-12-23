import { describe, expect, it } from 'vitest';
import { compact, searchIn } from './offlineBible';

const books = [
  { id: 'JHN', chapters: [{ chapter: { number: 1, content: [{ type: 'heading', content: ['The Word'] }, { type: 'verse', number: 1, content: ['In the beginning was the Word,', { noteId: 1 }, ' and the Word was with God.'] }, { type: 'verse', number: 2, content: ['The same was in the beginning with God.'] }] } }] },
  { id: '1JN', chapters: [{ chapter: { number: 1, content: [] } }, { chapter: { number: 2, content: [] } }, { chapter: { number: 3, content: [] } }, { chapter: { number: 4, content: [{ type: 'verse', number: 8, content: ['He that loveth not knoweth not God; for God is love.'] }] } }] },
  { id: 'XYZ', chapters: [] },
];

describe('offline Bible', () => {
  const data = compact(books);
  it('keeps only verses, under the right book names, dropping footnote markers', () => {
    expect(Object.keys(data)).toEqual(['John', '1 John']);
    expect(data.John[0]).toEqual(['In the beginning was the Word, and the Word was with God.', 'The same was in the beginning with God.']);
    expect(data['1 John'][3][7]).toBe('He that loveth not knoweth not God; for God is love.');
  });
  it('finds verses containing every word, whole words only, in Bible order', () => {
    expect(searchIn(data, 'beginning God').hits.map((h) => `${h.book} ${h.chapter}:${h.verse}`)).toEqual(['John 1:1', 'John 1:2']);
    expect(searchIn(data, 'Love').hits.map((h) => h.verse)).toEqual([8]);
    expect(searchIn(data, 'lov').total).toBe(0);
    expect(searchIn(data, '  ').total).toBe(0);
    // An exact phrase ranks above verses that only contain the words somewhere.
    expect(searchIn(data, 'with God').hits.map((h) => h.verse)).toEqual([1, 2]);
    expect(searchIn(data, 'God beginning').hits.map((h) => `${h.chapter}:${h.verse}`)).toEqual(['1:1', '1:2']);
    expect(searchIn(data, 'the beginning with').hits.map((h) => h.verse)).toEqual([2, 1]);
  });
  it('finds words in any alphabet (BIB-032)', () => {
    const other = { John: [['Ибо так возлюбил Бог мир', 'ἐν ἀρχῇ ἦν ὁ λόγος']] };
    expect(searchIn(other, 'возлюбил мир').hits.map((h) => h.verse)).toEqual([1]);
    expect(searchIn(other, 'λόγος').hits.map((h) => h.verse)).toEqual([2]);
  });
});
