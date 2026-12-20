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
  it('the word window keeps the target', () => {
    for (const w of D.WORD_DATA.words) for (const c of w.cases) { const x = D.windowOf(c); expect(x.words[x.at]).toBe(c.gloss); }
  });
  it('sword drill refs are single verses in real books', () => {
    expect(D.DRILL_POOL.length).toBeGreaterThan(60);
    for (const v of D.drillRound(1, 6)) { const s = D.splitRef(v.ref); expect(BOOKS.map(([b]) => b)).toContain(s.book); expect(s.verse).toBeGreaterThan(0); }
  });
});
