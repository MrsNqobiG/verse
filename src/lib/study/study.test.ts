import { describe, expect, it } from 'vitest';
import { BOOKS } from '../bible';
import { PLANS, split, dayLabel, nextDay } from './plans';
import { meanwhileFor, LANES } from './world';
import { PEOPLE, peopleIn, familyOf, person } from './people';

describe('plans', () => {
  it('the year plan covers every chapter exactly once, in order', () => {
    const all = PLANS.find((p) => p.id === 'bible-year')!.days.flat();
    expect(all.length).toBe(BOOKS.reduce((n, [, c]) => n + c, 0));
    expect(all[0]).toEqual({ book: 'Genesis', chapter: 1 });
    expect(all.at(-1)).toEqual({ book: 'Revelation', chapter: 22 });
  });
  it('splits evenly and labels days', () => {
    const d = split(Array.from({ length: 10 }, (_, i) => ({ book: 'X', chapter: i + 1 })), 3);
    expect(d.map((x) => x.length)).toEqual([3, 4, 3]);
    expect(dayLabel(d[1])).toBe('X 4–7');
    expect(nextDay(PLANS[0], [0, 1, 3])).toBe(2);
  });
});

describe('meanwhile in the world', () => {
  it('dates every chapter it can, and says so honestly when it cannot', () => {
    let dated = 0;
    for (const [book, n] of BOOKS) for (let c = 1; c <= n; c++) {
      const m = meanwhileFor(book, c);
      if ('none' in m) expect(m.none.length).toBeGreaterThan(10);
      else { dated++; expect(m.here[0]).toBeLessThanOrEqual(m.here[1]); expect(m.lanes.length).toBeGreaterThan(0); }
    }
    expect(dated).toBeGreaterThan(1000);
  });
  it('puts Tiberius on the Rome row for Luke 19 and flags the Exodus debate', () => {
    const m = meanwhileFor('Luke', 19);
    if ('none' in m) throw new Error('undated');
    expect(m.lanes.find((l) => l.name === 'Rome')!.bands.some((b) => b.label === 'Tiberius')).toBe(true);
    const e = meanwhileFor('Exodus', 3);
    if ('none' in e) throw new Error('undated');
    expect(e.note).toMatch(/1446|1260/);
  });
  it('has no band ending before it starts', () => { for (const l of LANES) for (const b of l.bands) expect(b.from, b.label).toBeLessThan(b.to); });
});

describe('family tree', () => {
  it('every relationship points at someone real', () => {
    for (const p of PEOPLE) for (const id of [...(p.parents ?? []), ...(p.spouses ?? []), ...(p.siblings ?? []), ...(p.kin ?? []).map(([k]) => k)]) expect(person(id), `${p.id} → ${id}`).toBeTruthy();
  });
  it('finds Isaac, Rebekah, Jacob and Esau in Genesis 27, but not Haran the town', () => {
    const ids = peopleIn('Genesis', 27, 'Isaac Rebekah Jacob Esau Laban flee to Haran').map((p) => p.id);
    expect(ids).toEqual(expect.arrayContaining(['isaac', 'rebekah', 'jacob', 'esau', 'laban']));
    expect(ids).not.toContain('haran');
  });
  it("knows Jacob's family", () => {
    const f = familyOf('jacob');
    expect(f.parents.map((p) => p.id)).toEqual(['isaac', 'rebekah']);
    expect(f.siblings.map((p) => p.id)).toEqual(['esau']);
    expect(f.grandparents.map((p) => p.id)).toEqual(expect.arrayContaining(['abraham', 'sarah', 'bethuel']));
    expect(f.children).toHaveLength(13);
  });
  it('does not read Judas Iscariot as a brother of Jesus', () => {
    expect(peopleIn('Matthew', 26, 'Judas Iscariot').map((p) => p.id)).not.toContain('bro-judas');
  });
});
