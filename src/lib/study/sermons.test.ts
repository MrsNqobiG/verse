import { describe, expect, it } from 'vitest';
import { findRefs } from './document';
import { newSermon, withHeard } from './sermons';

const at = new Date(2026, 11, 20, 9, 30).getTime(), h = (book: string, chapter: number, verse: number, ms: number) => ({ ref: { book, chapter, verse }, at: ms });
describe('heard verses in sermon notes (BIB-036, STU-017)', () => {
  it('starts notes when there are none that day, with references the notes page can find', () => {
    const r = withHeard([], [h('1 Corinthians', 13, 4, 12_000), h('John', 3, 16, 3_723_000)], at);
    expect(r).toMatchObject({ added: 2, id: r.all[0].id }); expect(r.all[0].notes).toBe('1 Corinthians 13:4 (0:12 in)\nJohn 3:16 (1:02:03 in)');
    expect(findRefs(r.all[0].notes).map((x) => `${x.book} ${x.chapter}:${x.verse}`)).toEqual(['1 Corinthians 13:4', 'John 3:16']);
  });
  it('adds to that day’s notes, keeps what was written, and never adds the same line twice', () => {
    const mine = { ...newSermon(at - 60_000), title: 'Grace', notes: 'My own words\n' }, other = newSermon(at - 5 * 864e5);
    const one = withHeard([mine, other], [h('John', 3, 16, 0)], at), two = withHeard(one.all, [h('John', 3, 16, 0), h('Romans', 8, 1, 60_000)], at);
    expect(one.all).toHaveLength(2); expect(one.all[1]).toBe(other);
    expect(two.added).toBe(1); expect(two.all[0]).toMatchObject({ title: 'Grace', notes: 'My own words\nJohn 3:16 (0:00 in)\nRomans 8:1 (1:00 in)' });
    expect(withHeard(two.all, [h('Romans', 8, 1, 60_000)], at).added).toBe(0);
  });
  it('leaves spacing the person typed alone, and changes nothing at all when there is nothing new', () => {
    const mine = { ...newSermon(at), notes: 'One  \n\n\n' }, one = withHeard([mine], [h('John', 3, 16, 0)], at);
    expect(one.all[0].notes).toBe('One  \n\n\nJohn 3:16 (0:00 in)');
    const typed = [{ ...one.all[0], notes: `${one.all[0].notes}\n\n` }]; expect(withHeard(typed, [h('John', 3, 16, 0)], at).all).toBe(typed);
  });
});
