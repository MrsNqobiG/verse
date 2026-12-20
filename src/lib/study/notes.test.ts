import { describe, expect, it } from 'vitest';
import { citesIn, classify, linkKind, splitNote } from './notes';

// Real BSB footnotes (public domain), as the Free Use Bible API serves them.
describe('BSB footnotes sorted (STU-042, STU-045)', () => {
  it('finds manuscript differences', () => {
    expect(classify('Some early manuscripts do not include John 7:53 through John 8:11.').kind).toBe('manuscript');
    expect(classify('ECM, BYZ, and TR After the LORD').kind).toBe('manuscript');
    expect(classify('DSS, LXX, Vulgate, and Syriac; most MT like a lion at my hands and feet').kind).toBe('manuscript');
    expect(classify('WH in tongues').kind).toBe('manuscript');
  });
  it('finds translation choices', () => {
    expect(classify('Or as it rose').kind).toBe('translation');
    expect(classify('Literally he did not know her').kind).toBe('translation');
    expect(classify('Greek Aram, a variant of Ram; also in verse 4; see 1 Chronicles 2:9–10.').kind).toBe('translation');
  });
  it('finds quotations both ways, but not "see" pointers', () => {
    expect(classify('Hosea 11:1')).toMatchObject({ kind: 'quote', citedIn: false, cites: [{ book: 'Hosea', chapter: 11, verse: 1 }] });
    expect(classify('Cited in Matthew 27:46 and Mark 15:34')).toMatchObject({ kind: 'quote', citedIn: true });
    expect(classify('Cited in Matthew 27:46 and Mark 15:34').cites).toHaveLength(2);
    expect(classify('See Micah 5:2.').kind).toBe('note');
    expect(classify('Jesus means The LORD saves.').kind).toBe('note');
  });
  it('splits a footnote into its parts', () => {
    expect(splitNote(4, 'Or when You are judged; Psalm 51:4 (see also LXX)').map((n) => n.kind)).toEqual(['translation', 'quote']);
    expect(splitNote(4, 'LXX This One bears our sins and is pained for us; cited in Matthew 8:17 and 1 Peter 2:24').map((n) => n.kind)).toEqual(['manuscript', 'quote']);
  });
  it('reads ranges and numbered books', () => {
    expect(citesIn('Psalm 14:1–3 and 1 Peter 2:24')).toEqual([{ book: 'Psalms', chapter: 14, verse: 1, endVerse: 3 }, { book: '1 Peter', chapter: 2, verse: 24, endVerse: undefined }]);
    expect(citesIn('Hosea 99:1')).toEqual([]);
  });
});

describe('Connections labels (STU-045)', () => {
  const m123 = { book: 'Matthew', chapter: 1, verse: 23 };
  const isa = { book: 'Isaiah', chapter: 7, verse: 14 };
  const notes = splitNote(23, 'Literally they will call His name Immanuel; Isaiah 7:14 (see also DSS)');
  it('calls it fulfilment only when the Bible says so', () => {
    expect(linkKind(m123, isa, notes, 'All this took place to fulfill what the Lord had said through the prophet')).toBe('fulfilment');
    expect(linkKind(m123, isa, notes, 'Behold, the virgin will be with child')).toBe('quote');
  });
  it('reads quotations from the quoted side too', () => {
    const ps = { book: 'Psalms', chapter: 22, verse: 1 };
    expect(linkKind(ps, { book: 'Matthew', chapter: 27, verse: 46 }, splitNote(1, 'Cited in Matthew 27:46 and Mark 15:34'), '')).toBe('quote');
  });
  it('marks parallel accounts and leaves the rest as shared themes', () => {
    expect(linkKind({ book: 'Mark', chapter: 1, verse: 2 }, { book: 'Luke', chapter: 7, verse: 27 }, [], '')).toBe('parallel');
    expect(linkKind({ book: '2 Kings', chapter: 25, verse: 1 }, { book: '2 Chronicles', chapter: 36, verse: 17 }, [], '')).toBe('parallel');
    expect(linkKind({ book: 'John', chapter: 1, verse: 1 }, { book: 'Genesis', chapter: 1, verse: 1 }, [], '')).toBe('theme');
  });
});
