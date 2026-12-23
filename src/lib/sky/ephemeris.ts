// Where the Sun, the Moon and the planets really are, as seen from the Earth (user, 23 Dec 2026: "real representation of
// where other planets would be in relation to the Earth"). Planets: JPL's Keplerian elements for approximate positions,
// 1800 to 2050 (ssd.jpl.nasa.gov/planets/approx_pos.html). Moon: the Astronomical Almanac's low-precision series.
// Good to a fraction of a degree, checked in the tests against NASA's Horizons service. No location is used or needed.
export type Vec = readonly [number, number, number];
export type BodyName = 'Sun' | 'Moon' | 'Mercury' | 'Venus' | 'Mars' | 'Jupiter' | 'Saturn';
export type Body = { name: BodyName; at: Vec }; // at: direction from the Earth, J2000 equatorial, length 1
const RAD = Math.PI / 180, TILT = 23.43928 * RAD;
const sin = (d: number) => Math.sin(d * RAD), cos = (d: number) => Math.cos(d * RAD);
const unit = (v: Vec): Vec => { const l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l]; };
const toEquator = ([x, y, z]: Vec): Vec => [x, y * Math.cos(TILT) - z * Math.sin(TILT), y * Math.sin(TILT) + z * Math.cos(TILT)];

// a (au), e, I, L, long. of perihelion, long. of node; then each one's change a century.
const EL: Record<'Mercury' | 'Venus' | 'Earth' | 'Mars' | 'Jupiter' | 'Saturn', number[]> = {
  Mercury: [.38709927, .20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593, 3.7e-7, 1.906e-5, -.00594749, 149472.67411175, .16047689, -.12534081],
  Venus: [.72333566, .00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255, 3.9e-6, -4.107e-5, -.0007889, 58517.81538729, .00268329, -.27769418],
  Earth: [1.00000261, .01671123, -.00001531, 100.46457166, 102.93768193, 0, 5.62e-6, -4.392e-5, -.01294668, 35999.37244981, .32327364, 0],
  Mars: [1.52371034, .0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891, 1.847e-5, 7.882e-5, -.00813131, 19140.30268499, .44441088, -.29257343],
  Jupiter: [5.202887, .04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909, -1.1607e-4, -1.3253e-4, -.00183714, 3034.74612775, .21252668, .20469106],
  Saturn: [9.53667594, .05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448, -.0012506, -5.0991e-4, .00193609, 1222.49362201, -.41897216, -.28867794],
};
export const days = (ms: number) => ms / 86400000 - 10957.5; // days since J2000

function aroundSun(name: keyof typeof EL, T: number): Vec {
  const [a, e, inc, L, peri, node] = EL[name].slice(0, 6).map((v, i) => v + EL[name][i + 6] * T);
  const M = (((L - peri) % 360) + 540) % 360 - 180;
  let E = M + e / RAD * sin(M);
  for (let i = 0; i < 6; i++) E += (M - (E - e / RAD * sin(E))) / (1 - e * cos(E));
  const x = a * (cos(E) - e), y = a * Math.sqrt(1 - e * e) * sin(E), w = peri - node;
  return [(cos(w) * cos(node) - sin(w) * sin(node) * cos(inc)) * x + (-sin(w) * cos(node) - cos(w) * sin(node) * cos(inc)) * y,
    (cos(w) * sin(node) + sin(w) * cos(node) * cos(inc)) * x + (-sin(w) * sin(node) + cos(w) * cos(node) * cos(inc)) * y,
    sin(w) * sin(inc) * x + cos(w) * sin(inc) * y];
}
function moon(T: number): Vec {
  const lon = 218.32 + 481267.881 * T + 6.29 * sin(135 + 477198.87 * T) - 1.27 * sin(259.3 - 413335.36 * T) + .66 * sin(235.7 + 890534.22 * T)
    + .21 * sin(269.9 + 954397.74 * T) - .19 * sin(357.5 + 35999.05 * T) - .11 * sin(186.5 + 966404.03 * T) - 1.397 * T; // back to J2000
  const lat = 5.13 * sin(93.3 + 483202.02 * T) + .28 * sin(228.2 + 960400.89 * T) - .28 * sin(318.3 + 6003.15 * T) - .17 * sin(217.6 - 407332.21 * T);
  return [cos(lat) * cos(lon), cos(lat) * sin(lon), sin(lat)];
}

export function bodies(ms: number): Body[] {
  const T = days(ms) / 36525, home = aroundSun('Earth', T);
  const seen = (v: Vec): Vec => unit(toEquator([v[0] - home[0], v[1] - home[1], v[2] - home[2]]));
  return [{ name: 'Sun', at: seen([0, 0, 0]) }, { name: 'Moon', at: unit(toEquator(moon(T))) },
    ...(['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'] as const).map((name) => ({ name, at: seen(aroundSun(name, T)) }))];
}
/** Right ascension and declination, in degrees. */
export const raDec = (v: Vec): [number, number] => [(Math.atan2(v[1], v[0]) / RAD + 360) % 360, Math.asin(v[2]) / RAD];
/** How far the Earth has turned: the right ascension over Greenwich, in degrees. */
export const greenwich = (ms: number) => ((280.46061837 + 360.98564736629 * days(ms)) % 360 + 360) % 360;

/** The camera over a point on the Earth: right, up and towards you, in the same frame as the stars. */
export function frame(lat: number, lon: number, ms: number): [Vec, Vec, Vec] {
  const a = greenwich(ms) + lon;
  return [[-sin(a), cos(a), 0], [-sin(lat) * cos(a), -sin(lat) * sin(a), cos(lat)], [cos(lat) * cos(a), cos(lat) * sin(a), sin(lat)]];
}
export const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** The longitude to stand over so that a right ascension is straight behind the Earth. */
export const longitudeFacing = (ra: number, ms: number) => ((ra + 180 - greenwich(ms) + 540) % 360 + 360) % 360 - 180;
