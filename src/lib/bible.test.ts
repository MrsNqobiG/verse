import { describe, expect, it } from 'vitest';
import { BOOKS, parseRef, quoteMatches } from './bible';

describe('books', () => {
  it('has 66 books and 1,189 chapters (brief §7.8)', () => {
    expect(BOOKS.length).toBe(66);
    expect(BOOKS.reduce((a, [, c]) => a + c, 0)).toBe(1189);
  });
});
describe('parseRef', () => {
  it.each([
    ['John 3:16', 'John', 3, 16], ['jn3 16', 'John', 3, 16], ['Jn 3 16', 'John', 3, 16], ['psalm 23', 'Psalms', 23, undefined],
    ['1 cor 13:4-7', '1 Corinthians', 13, 4], ['1jn 4:8', '1 John', 4, 8], ['II Kings 6:6', '2 Kings', 6, 6], ['song 2:12', 'Song of Solomon', 2, 12],
  ])('%s', (q, book, ch, v) => {
    const [r] = parseRef(q as string);
    expect(r).toMatchObject({ book, chapter: ch, verse: v });
  });
  it('returns every plausible book when ambiguous', () => { expect(parseRef('ju 1').map((r) => r.book)).toEqual(['Judges', 'Jude']); });
  it('rejects chapters that do not exist', () => { expect(parseRef('Jude 2')).toEqual([]); });
});
describe('quoteMatches', () => {
  it('normalises italics brackets, curly quotes and ellipses', () => {
    expect(quoteMatches('Thy word is a lamp unto my feet', 'Thy word [is] a lamp unto my feet, and a light unto my path.')).toBe(true);
    expect(quoteMatches("Come ye yourselves apart… and rest a while", 'And he said unto them, Come ye yourselves apart into a desert place, and rest a while')).toBe(true);
    expect(quoteMatches('rest a while… Come ye', 'Come ye yourselves apart, and rest a while')).toBe(false);
    expect(quoteMatches('a threefold cord is not quickly broken', 'and a threefold cord is not quickly broken.')).toBe(true);
  });
});

import { aoText, usfm } from './bible';
describe('Free Use Bible API adapter', () => {
  it('maps books to USFM codes', () => { expect(usfm('Genesis')).toBe('GEN'); expect(usfm('John')).toBe('JHN'); expect(usfm('Song of Solomon')).toBe('SNG'); expect(usfm('Revelation')).toBe('REV'); });
  it('flattens verse pieces and drops footnote markers', () => {
    expect(aoText(['Jesus replied,', { text: '“Truly, truly, I tell you, no one can see the kingdom of God unless he is born again.', wordsOfJesus: true } as never, { noteId: 13 }, { text: '”' }]))
      .toBe('Jesus replied, “Truly, truly, I tell you, no one can see the kingdom of God unless he is born again.”');
  });
});
