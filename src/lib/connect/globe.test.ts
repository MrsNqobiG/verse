import { describe, expect, it } from 'vitest';
import { COUNTRY_CODES } from './countries';
import { facing, glow, lightsFor, project, shortWay } from './globe';
import { PLACES } from './places';

const post = (cc: string, answered?: number) => ({ cc, answered });
describe('the turning Earth (CON-001, CON-004)', () => {
  it('puts the faced place in the middle and the far side behind', () => {
    const p = project([-30, 24], { lat: -30, lon: 24 });
    expect([p.x, p.y, p.z].map((n) => Math.round(n * 1e6) / 1e6 + 0)).toEqual([0, 0, 1]);
    expect(project([0, 180], { lat: 0, lon: 0 }).z).toBeCloseTo(-1);
    expect(project([0, 90], { lat: 0, lon: 0 }).x).toBeCloseTo(1); // east is on the right
    expect(project([90, 0], { lat: 0, lon: 0 }).y).toBeCloseTo(1); // north is up
  });
  it('turns the short way, across the date line too', () => {
    expect(shortWay(170, -170)).toBe(20);
    expect(shortWay(-170, 170)).toBe(-20);
    expect(shortWay(10, 370)).toBe(0);
  });
  it('lights only countries with open requests, and none for requests without a country', () => {
    expect(lightsFor([post('ZA'), post('ZA'), post('BR'), post(''), post('NG', 5)]).map((l) => [l.cc, l.n])).toEqual([['ZA', 2], ['BR', 1]]);
  });
  it('makes the request brought to you the brightest, however busy another country is', () => {
    const [busy, small] = lightsFor([...Array(500).fill(post('US')), post('LS')]);
    expect(glow(small, 'LS')).toBeGreaterThan(glow(busy, 'LS'));
    expect(glow(busy, null)).toBeGreaterThan(glow(small, null));
  });
  it('knows where countries are, and stays quiet about any it does not', () => {
    for (const [cc, [lat, lon]] of Object.entries(PLACES)) { expect(COUNTRY_CODES, cc).toContain(cc); expect(Math.abs(lat)).toBeLessThanOrEqual(90); expect(Math.abs(lon)).toBeLessThanOrEqual(180); }
    expect(facing('ZZ')).toBeNull();
    expect(facing('ZA')!.lon).toBe(24);
  });
});
