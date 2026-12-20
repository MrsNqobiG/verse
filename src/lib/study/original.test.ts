import { describe, expect, it } from 'vitest';
import { definitionParagraphs, isRtl, langTag, linkLabel, linkRefs, strength, strongsKey } from './original';

describe('original languages (STU-014, STU-042)', () => {
  it('turns any Strong\'s number into the lexicon key', () => {
    expect(strongsKey('G0746')).toBe('G0746');
    expect(strongsKey('G746')).toBe('G0746');
    expect(strongsKey('H1254a')).toBe('H1254');
    expect(strongsKey('h430')).toBe('H0430');
    expect(strongsKey('')).toBe('');
  });
  it('splits a lexicon definition into readable paragraphs', () => {
    expect(definitionParagraphs('ἀρχή\n\n__1. beginning, origin;\n\n__(a) absol.\n\n†')).toEqual(['ἀρχή', '1. beginning, origin;', '(a) absol.']);
    expect(definitionParagraphs('καί,\n\nconj.,\n\nand\n\nI. Copulative.\n\n1. Connecting single words;')).toEqual(['καί, conj., and', 'I. Copulative.', '1. Connecting single words;']);
    expect(definitionParagraphs('just one line')).toEqual(['just one line']);
  });
  it('makes lexicon references tappable and leaves the rest as text', () => {
    const p = linkRefs('of Christ, Rev.22:13; ἐν ἀ., Jhn.1:1-2; Xyz.1:1');
    expect(p).toEqual(['of Christ, ', { ref: 'Revelation 22:13', label: 'Rev.22:13' }, '; ἐν ἀ., ', { ref: 'John 1:1', label: 'Jhn.1:1-2' }, '; Xyz.1:1']);
    expect(linkRefs('see 1Co.15:24')).toEqual(['see ', { ref: '1 Corinthians 15:24', label: '1Co.15:24' }]);
    expect(linkRefs('Jhn.99:1 is not a chapter')).toEqual(['Jhn.99:1 is not a chapter']);
  });
  it('tags languages for screen readers and reading direction', () => {
    expect([langTag('greek'), langTag('hebrew'), langTag('aramaic')]).toEqual(['grc', 'hbo', 'arc']);
    expect([isRtl('greek'), isRtl('hebrew'), isRtl('aramaic')]).toEqual([false, true, true]);
  });
});

describe('connections (STU-045)', () => {
  it('labels references and link strength in plain words', () => {
    expect(linkLabel({ book: 'Psalms', chapter: 23, verse: 1 })).toBe('Psalm 23:1');
    expect(linkLabel({ book: '1 John', chapter: 4, verse: 9, endVerse: 10 })).toBe('1 John 4:9–10');
    expect([strength(935), strength(40), strength(3)]).toEqual(['Strong link', 'Clear link', 'Worth a look']);
  });
});

describe('every occurrence (STU-014)', () => {
  it('decodes index refs to book, chapter and verse', async () => {
    const { decodeRef } = await import('./original');
    expect(decodeRef(42001001)).toEqual({ book: 'John', chapter: 1, verse: 1 });
    expect(decodeRef(0 * 1e6 + 50 * 1e3 + 26)).toEqual({ book: 'Genesis', chapter: 50, verse: 26 });
    expect(decodeRef(65022021)).toEqual({ book: 'Revelation', chapter: 22, verse: 21 });
  });
});
