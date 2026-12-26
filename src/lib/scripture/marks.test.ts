import { describe, expect, it } from 'vitest';
import { allHues, exportMarks, inOrder, mergeMarks, readId, stamp } from './marks';
import { cleanOptions, pageCount, READ_DEFAULTS, stepSize } from './options';

const j = JSON.stringify;
describe('marks (BIB-012)', () => {
  it('keeps both phones’ highlights, and the later change to the same verse', () => {
    const mine = { highlights: j({ 'John 3:16': 'rose', 'John 1:1': 'gold' }), 'marks-log': j({ 'highlights|John 3:16': 5, 'highlights|John 1:1': 1 }) };
    const theirs = { highlights: j({ 'John 3:16': 'green', 'Psalms 23:1': 'violet' }), 'marks-log': j({ 'highlights|John 3:16': 9, 'highlights|Psalms 23:1': 2 }) };
    const m = mergeMarks(mine, theirs);
    expect(JSON.parse(m.highlights)).toEqual({ 'John 3:16': 'green', 'John 1:1': 'gold', 'Psalms 23:1': 'violet' });
    expect(JSON.parse(m['marks-log'])['highlights|John 3:16']).toBe(9);
  });
  it('a verse cleared later on one phone stays cleared', () => {
    const m = mergeMarks({ highlights: j({}), 'marks-log': j({ 'highlights|John 3:16': 9 }) }, { highlights: j({ 'John 3:16': 'rose' }), 'marks-log': j({ 'highlights|John 3:16': 5 }) });
    expect(JSON.parse(m.highlights)).toEqual({});
  });
  it('loses nothing from builds that kept no dates, and survives rubbish', () => {
    const m = mergeMarks({ bookmarks: j(['John 1:1']), notes: 'not json' }, { bookmarks: j(['John 1:2', 'John 1:1']), notes: j({ 'John 1:1': 'hello' }) });
    expect(JSON.parse(m.bookmarks)).toEqual(['John 1:1', 'John 1:2']); expect(JSON.parse(m.notes)).toEqual({ 'John 1:1': 'hello' });
    expect(m.highlights).toBeUndefined();
  });
  it('sorts in Bible order and reads ids with numbered books', () => {
    expect(inOrder(['Revelation 1:1', '1 John 4:8', 'Genesis 2:1', 'Genesis 1:10', 'Genesis 1:9'])).toEqual(['Genesis 1:9', 'Genesis 1:10', 'Genesis 2:1', '1 John 4:8', 'Revelation 1:1']);
    expect(readId('1 John 4:8')).toEqual({ book: '1 John', chapter: 4, verse: 8 }); expect(readId('nonsense')).toBeNull();
    expect(stamp({}, 'notes', 'John 1:1', 7)).toEqual({ 'notes|John 1:1': 7 });
  });
  it('writes everything out, with the version’s notice', () => {
    const own = [{ id: 'c1', name: 'For Mum', hex: '#123456' }];
    const t = exportMarks({ marks: { 'John 3:16': 'c1' }, notes: { 'Psalms 23:1': 'He walks with me' }, bookmarks: ['John 3:16'], own }, (id) => (id === 'John 3:16' ? 'For God so loved' : undefined), 'KJV', 'Public domain');
    expect(t).toMatch(/## Psalm 23:1[\s\S]*He walks with me[\s\S]*## John 3:16\n> For God so loved \(KJV\)\n\nHighlight: For Mum. Bookmarked\./); expect(t).toMatch(/KJV: Public domain$/);
    expect(allHues([...own, { id: 'x', name: 'bad', hex: 'red;}' }])).toHaveLength(5);
  });
});
describe('reading options (BIB-011)', () => {
  it('repairs anything unknown', () => {
    expect(cleanOptions(null)).toEqual(READ_DEFAULTS);
    expect(cleanOptions({ size: 99, font: 'wingdings' as never, layout: 'paragraph', numbers: false })).toEqual({ ...READ_DEFAULTS, layout: 'paragraph', numbers: false });
  });
  it('keeps the letter spacing and ruler you chose, and nothing odd (ACC-016)', () => {
    expect(cleanOptions({ gap: 0.12, ruler: true })).toEqual({ ...READ_DEFAULTS, gap: 0.12, ruler: true });
    expect(cleanOptions({ gap: 5, ruler: 'yes' as never })).toEqual(READ_DEFAULTS);
  });
  it('steps size within its ends and counts pages', () => {
    expect(stepSize(1, 1)).toBe(1.15); expect(stepSize(2, 1)).toBe(2); expect(stepSize(0.85, -1)).toBe(0.85);
    expect(pageCount(340, 340, 40)).toBe(1); expect(pageCount(1100, 340, 40)).toBe(3);
  });
});
