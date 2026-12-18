import { describe, expect, it } from 'vitest';
import { BOOKS } from '../bible';
import { meanwhileFor, LANES } from './world';
import { PEOPLE, peopleIn, familyOf, person } from './people';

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
