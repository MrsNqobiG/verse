import { describe, expect, it } from 'vitest';
import { bodies, dot, frame, greenwich, longitudeFacing, raDec, type Vec } from './ephemeris';

// Right ascension and declination from NASA JPL Horizons (geocentric, astrometric), fetched 23 Dec 2026.
const NASA: [string, Record<string, [number, number]>][] = [
  ['2026-12-23T00:00:00Z', { Sun: [270.848, -23.433], Mercury: [264.825, -24.329], Venus: [222.969, -13.105], Moon: [73.844, 27.297], Mars: [160.823, 11.310], Jupiter: [149.023, 13.528], Saturn: [8.040, .756] }],
  ['2030-06-01T12:00:00Z', { Sun: [69.039, 22.037], Mercury: [46.757, 14.787], Venus: [33.096, 11.216], Moon: [71.735, 22.626], Mars: [67.054, 22.112], Jupiter: [227.884, -16.631], Saturn: [57.846, 18.270] }],
];
const point = ([ra, dec]: [number, number]): Vec => { const r = Math.PI / 180; return [Math.cos(dec * r) * Math.cos(ra * r), Math.cos(dec * r) * Math.sin(ra * r), Math.sin(dec * r)]; };
const apart = (a: Vec, b: Vec) => Math.acos(Math.min(1, dot(a, b))) * 180 / Math.PI;

describe('where the planets are', () => {
  it.each(NASA)('matches NASA on %s to within a degree', (when, sky) => {
    for (const b of bodies(Date.parse(when))) expect(apart(b.at, point(sky[b.name])), b.name).toBeLessThan(b.name === 'Moon' ? .7 : .25);
  });
  it('turns the Earth with the stars', () => {
    expect(greenwich(Date.parse('2000-01-01T12:00:00Z'))).toBeCloseTo(280.46, 1);
    const t = Date.parse('2026-12-23T00:00:00Z'); // the Sun is over the far side of Greenwich at midnight there
    expect(dot(frame(0, 0, t)[2], bodies(t)[0].at)).toBeLessThan(-.8);
    expect(raDec(frame(0, longitudeFacing(187, t), t)[2])[0]).toBeCloseTo(7, 5);
  });
});
