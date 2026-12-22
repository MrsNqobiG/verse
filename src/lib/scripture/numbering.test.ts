import { describe, expect, it } from 'vitest';
import { carry, gapReason, otherReading, renumbers, toNative, toStandard } from './numbering';
import { chaptersOf, extraBooks, firstChapter, hasBook, info, mayMatch, nearest, stepChapter, versionWith } from './catalog';
import { chaptersBeside } from './align';
import { flatten, enrich } from '../offlineBible';
import { VERSIONS } from '../bible';

const at = (book: string, chapter: number, verse: number) => ({ book, chapter, verse });
describe('verse numbering (BIB-006)', () => {
  it('puts the shepherd psalm beside the shepherd psalm in Douay-Rheims', () => {
    expect(toNative('dra', at('Psalms', 23, 1))).toEqual([at('Psalms', 22, 1)]);
    expect(toStandard('dra', at('Psalms', 22, 1))).toEqual([at('Psalms', 23, 1)]);
    expect(toNative('kjv', at('Psalms', 23, 1))).toEqual([at('Psalms', 23, 1)]);
  });
  it('lines Malachi 4 up with Hebrew Malachi 3:19–24, the spec’s own example', () => {
    expect(toNative('wlc', at('Malachi', 4, 1))).toEqual([at('Malachi', 3, 19)]);
    expect(toNative('wlc', at('Malachi', 4, 6))).toEqual([at('Malachi', 3, 24)]);
    expect(toStandard('wlc', at('Malachi', 3, 24))).toEqual([at('Malachi', 4, 6)]);
  });
  it('gives a psalm title printed as its own verse to the verse after it', () => {
    expect(toStandard('wlc', at('Psalms', 51, 1))).toEqual([at('Psalms', 51, 1)]);
    expect(toStandard('wlc', at('Psalms', 51, 3))).toEqual([at('Psalms', 51, 1)]);
  });
  it('keeps the place when the reader changes version', () => {
    expect(carry('kjv', 'dra', at('Psalms', 23, 4))).toEqual(at('Psalms', 22, 4));
    expect(carry('dra', 'wlc', at('Psalms', 50, 3))).toEqual(at('Psalms', 51, 3));
    expect(carry('kjv', 'bsb', at('John', 3, 16))).toEqual(at('John', 3, 16));
  });
  it('knows a typed psalm number can mean two things', () => {
    expect(otherReading('dra', at('Psalms', 22, 1))).toEqual(at('Psalms', 23, 1));
    expect(otherReading('kjv', at('Psalms', 22, 1))).toBeNull();
    expect(renumbers('dra', at('John', 3, 16))).toBe(false);
  });
  it('every standard verse a version renumbers comes back to itself', () => {
    for (const [v] of VERSIONS) for (let c = 1; c <= 150; c++) { const s = at('Psalms', c, 2); const back = toNative(v, s).flatMap((n) => toStandard(v, n)).map((x) => `${x.chapter}:${x.verse}`); if (hasBook(v, 'Psalms')) expect(back, `${v} Psalm ${c}`).toContain(`${c}:2`); }
  });
  it('explains gaps (BIB-024)', () => {
    expect(gapReason('bsb', at('Matthew', 17, 21), 'BSB')).toMatch(/early manuscripts/);
    expect(gapReason('tsn', at('Genesis', 1, 1), 'TSN')).toMatch(/doesn't include Genesis/);
  });
});
describe('catalogue (BIB-001, BIB-003, BIB-005)', () => {
  it('has a licence record for every version, matching what the reader is shown', () => {
    for (const [v, , , api, , licence] of VERSIONS) { const i = info(v); expect(i.id).toBe(api); expect(i.commercial).toBeUndefined(); expect(/^Public domain/.test(licence)).toBe(i.publicDomain); if (i.attribution) expect(licence).toMatch(/©.*CC BY/); }
  });
  it('matches by meaning only on public-domain text (BIB-004)', () => { expect(mayMatch('kjv')).toBe(true); expect(mayMatch('lsv')).toBe(false); expect(mayMatch('swh')).toBe(false); });
  it('shows extra books only for the tradition chosen', () => {
    expect(extraBooks('protestant')).toEqual([]);
    expect(extraBooks('catholic')).toContain('Tobit'); expect(extraBooks('catholic')).not.toContain('3 Maccabees');
    expect(extraBooks('orthodox')).toEqual(expect.arrayContaining(['Tobit', '3 Maccabees', 'Psalm 151']));
  });
  it('knows each version’s own books and chapters', () => {
    expect(chaptersOf('wlc', 'Malachi')).toBe(3); expect(chaptersOf('kjv', 'Malachi')).toBe(4);
    expect(hasBook('byz', 'Genesis')).toBe(false); expect(versionWith('Tobit', 'kjv')).toBe('webu'); expect(versionWith('Tobit', 'dra')).toBe('dra');
  });
  it('steps between chapters within the books a version has', () => {
    expect(stepChapter('kjv', 'Genesis', 50, 1, 'protestant')).toEqual({ book: 'Exodus', chapter: 1 });
    expect(stepChapter('byz', 'Matthew', 1, -1, 'protestant')).toEqual({ book: 'Revelation', chapter: 22 });
    expect(stepChapter('webu', 'Malachi', 4, 1, 'catholic')).toEqual({ book: 'Tobit', chapter: 1 });
    expect(stepChapter('kjv', 'Malachi', 4, 1, 'catholic')).toEqual({ book: 'Matthew', chapter: 1 });
  });
});

describe('a book that starts at chapter 10 (BIB-005)', () => {
  it('offers the chapters the KJV prints of Greek Esther, and no others', () => {
    expect([firstChapter('kja', 'Esther (Greek)'), chaptersOf('kja', 'Esther (Greek)')]).toEqual([10, 16]);
    expect(nearest('kja', 'Esther (Greek)', 1)).toBe(10); expect(nearest('kjv', 'John', 3)).toBe(3);
    expect(stepChapter('kja', 'Esther (Greek)', 10, -1, 'catholic').book).not.toBe('Esther (Greek)');
    expect(chaptersBeside('webu', 'kja', 'Esther (Greek)', 3, [1])).toEqual([]);
  });
  it('keeps a download under the chapter’s own number', () => {
    const book = { id: 'ESG', chapters: [{ chapter: { number: 10, content: [{ type: 'verse', number: 4, content: ['Then Mardocheus said'] }] } }] };
    const chapters = flatten(enrich([book] as unknown as Parameters<typeof enrich>[0]))['Esther (Greek)'];
    expect(chapters).toHaveLength(10); expect(chapters[0]).toEqual([]); expect(chapters[9][3]).toBe('Then Mardocheus said');
  });
});
