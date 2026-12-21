import { describe, expect, it } from 'vitest';
import * as D from './datagames';
import { BOOKS } from '../bible';

describe('data games: the generated data', () => {
  it('every source line names its licence', () => {
    for (const d of [D.CONNECT_DATA, D.PLACE_DATA, D.WORD_DATA]) expect(d.source).toMatch(/CC BY 4\.0|public domain/);
  });
  it('connect cards have three links, three decoys, and no decoy is a link', () => {
    expect(D.CONNECT_DATA.cards.length).toBeGreaterThanOrEqual(30);
    for (const c of D.CONNECT_DATA.cards) {
      expect(c.links.length).toBe(3); expect(c.decoys.length).toBe(3);
      for (const d of c.decoys) expect(c.links.map((l) => l.ref)).not.toContain(d.ref);
      for (const v of [c, ...c.links, ...c.decoys]) expect(v.text.length).toBeGreaterThan(10);
    }
  });
  it('every place sits inside the map and is named in its verse', () => {
    const { box } = D.PLACE_DATA;
    expect(D.PLACE_DATA.places.length).toBeGreaterThanOrEqual(40);
    for (const p of D.PLACE_DATA.places) {
      expect(p.lon).toBeGreaterThanOrEqual(box.west); expect(p.lon).toBeLessThanOrEqual(box.east);
      expect(p.lat).toBeGreaterThanOrEqual(box.south); expect(p.lat).toBeLessThanOrEqual(box.north);
      expect(p.text, p.name).toContain(p.name);
      expect(p.type).not.toBe('Region');
    }
    expect(D.PLACE_DATA.land.startsWith('M')).toBe(true);
  });
  it('every word case points at the right gloss, and every reference is a real book', () => {
    const books = BOOKS.map(([b]) => b);
    for (const w of D.WORD_DATA.words) {
      expect(w.cases.length).toBeGreaterThanOrEqual(4);
      for (const c of w.cases) {
        expect(c.words[c.at]).toBe(c.gloss);
        expect(books).toContain(c.ref.replace(/ \d+:\d+$/, ''));
      }
    }
  });
});

describe('data games: engines', () => {
  it('connect rounds mix links and decoys; scoring rewards links', () => {
    const [q] = D.connectRound(3, 1);
    expect(q.options.length).toBe(6);
    expect(D.connectScore(q, q.card.links.map((l) => l.ref)).points).toBe(6);
    expect(D.connectScore(q, q.card.decoys.map((l) => l.ref)).points).toBe(0);
  });
  it('distance and points behave', () => {
    const jer = { lat: 31.7683, lon: 35.2137 }, beth = { lat: 31.7054, lon: 35.2024 };
    expect(D.km(jer, beth)).toBeGreaterThan(5); expect(D.km(jer, beth)).toBeLessThan(10);
    expect(D.placePoints(0)).toBe(1000); expect(D.placePoints(500)).toBeLessThan(20);
    const xy = D.toXY(jer), back = D.fromXY(xy.x, xy.y);
    expect(back.lat).toBeCloseTo(jer.lat, 5); expect(back.lon).toBeCloseTo(jer.lon, 5);
  });
  it('place choices include the answer once and never a place named in the verse', () => {
    for (const q of D.placesRound(9, 6)) {
      expect(q.choices.filter((c) => c.name === q.place.name).length).toBe(1);
      for (const c of q.choices) if (c.name !== q.place.name) expect(q.place.text).not.toContain(c.name);
    }
  });
  it('never counts a word the translation leaves unsaid as an answer', () => {
    for (const w of D.WORD_DATA.words) for (const c of w.cases) for (const i of [c.at, ...(c.also ?? [])]) expect(c.words[i], `${w.id} ${c.ref}`).toMatch(/\p{L}/u);
  });
  it('the word window keeps the target', () => {
    for (const w of D.WORD_DATA.words) for (const c of w.cases) { const x = D.windowOf(c); expect(x.words[x.at]).toBe(c.gloss); }
  });
  it('sword drill refs are single verses in real books', () => {
    expect(D.DRILL_POOL.length).toBeGreaterThan(60);
    for (const v of D.drillRound(1, 6)) { const s = D.splitRef(v.ref); expect(BOOKS.map(([b]) => b)).toContain(s.book); expect(s.verse).toBeGreaterThan(0); }
  });
});

describe('data games: words, places and drill points', () => {
  it('picks the asked number of different words, the same for the same seed', () => {
    const a = D.wordRound(4, 3).map((w) => w.id);
    expect(new Set(a).size).toBe(3); expect(D.wordRound(4, 3).map((w) => w.id)).toEqual(a);
    expect(new Set(Array.from({ length: 12 }, (_, s) => D.wordRound(s, 3).map((w) => w.id).join())).size).toBeGreaterThan(1);
  });
  it('takes time and slips off, but never below ten', () => {
    expect(D.drillPoints(0, 0)).toBe(100); expect(D.drillPoints(5, 0)).toBe(80); expect(D.drillPoints(0, 2)).toBe(70); expect(D.drillPoints(60, 3)).toBe(10);
  });
  it('accepts every place the same original word stands in the verse', () => {
    const c = D.WORD_DATA.words.flatMap((w) => w.cases).find((x) => x.also && x.also[0] - x.at <= 7)!;
    const w = D.windowOf(c);
    expect(w.hits).toContain(w.at); expect(w.hits).toContain(c.also![0] - w.from);
    for (const h of w.hits) expect(D.tryWord(w.hits, h, 0)).toEqual({ right: true, points: 3, over: true });
  });
  it('scores one after a miss, and gives the answer after two', () => {
    expect(D.tryWord([2], 2, 1).points).toBe(1);
    expect(D.tryWord([2], 0, 0)).toEqual({ right: false, points: 0, over: false }); expect(D.tryWord([2], 0, 1).over).toBe(true);
  });
  it('points the right way', () => {
    const o = { lat: 31, lon: 35 };
    expect([D.bearing(o, { lat: 33, lon: 35 }), D.bearing(o, { lat: 31, lon: 37 }), D.bearing(o, { lat: 29, lon: 33.6 })]).toEqual(['north', 'east', 'south-west']);
  });
  it('never offers two choices in the same spot', () => {
    for (let s = 0; s < 200; s++) for (const q of D.placesRound(s, 6)) for (const a of q.choices) for (const b of q.choices) if (a !== b) expect(D.km(a, b), `${a.name} / ${b.name}`).toBeGreaterThanOrEqual(3);
  });
  it('finds a landmark even when every famous one is a choice or next to one', () => {
    const by = (n: string) => D.PLACE_DATA.places.find((p) => p.name === n)!;
    const choices = ['Nazareth', 'Damascus', 'Bethphage', 'Rome'].map(by);
    const h = D.placeHints({ place: choices[0], choices });
    expect(h).toHaveLength(4); for (const x of h) expect(x.text).toMatch(/^[\d,]+ km [a-z-]+ of /);
    for (const x of h) for (const c of choices) expect(x.text).not.toContain(c.name);
  });
  it('the list describes the four places without naming them, each one differently', () => {
    for (let s = 0; s < 60; s++) for (const q of D.placesRound(s, 6)) {
      const h = D.placeHints(q);
      expect(h.map((x) => x.place)).toEqual(q.choices); expect(new Set(h.map((x) => x.text)).size, h.map((x) => x.text).join()).toBe(4);
      for (const x of h) expect(x.text).not.toContain(q.place.name);
    }
  });
});
