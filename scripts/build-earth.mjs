// Builds what the turning Earth on the Prayer Wall needs (CON-001): a night map in the app's colours, and where each
// country sits on it.
//   node scripts/build-earth.mjs <8k night map jpg> <8k day map jpg> <ne_50m_admin_0_countries.geojson>
// Maps: "8k earth nightmap" and "8k earth daymap" by Solar System Scope, CC BY 4.0, based on NASA imagery (Wikimedia
// Commons). City lights come from the first, mountains, deserts and rivers from the second.
// Positions: Natural Earth 1:50m countries v5.1.2, public domain: its own label points, never placed by hand.
import { readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
const [, , map, daymap, countries] = process.argv;
const W = 4096, H = 2048, K = W / 1536;
const raw = (f) => sharp(f).resize(W, H, { kernel: 'lanczos3' }).removeAlpha().raw().toBuffer();
const data = await raw(map), day = await raw(daymap);
// Relief: how much brighter or darker the ground is than the ground around it.
const near = await sharp(day, { raw: { width: W, height: H, channels: 3 } }).blur(26).raw().toBuffer();
// Land, from the same public domain outlines, so coasts read clearly at phone size. Coasts only: country
// borders are left out, because some are disputed and a prayer wall takes no side.
const { features } = JSON.parse(readFileSync(countries, 'utf8'));
const ring = (r) => 'M' + r.map(([x, y]) => `${((x + 180) / 360 * W).toFixed(1)} ${((90 - y) / 180 * H).toFixed(1)}`).join('L') + 'Z';
const d = features.flatMap(({ geometry: g }) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).flatMap((p) => p.map(ring))).join('');
const layer = (attrs, blur) => { const i = sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%"/><path d="${d}" ${attrs}/></svg>`)); return (blur ? i.blur(blur) : i).removeAlpha().extractChannel(0).raw().toBuffer(); };
const land = await layer('fill="#fff"'), soft = await layer('fill="#fff" stroke="#fff"', 2.4 * K);
const out = Buffer.alloc(W * H * 3);
for (let i = 0; i < W * H; i++) {
  const r = data[i * 3], g = data[i * 3 + 1], b = data[i * 3 + 2];
  // City light is warm in the source, sea and land are blue: split the two, then tint land and sea to the app's night.
  const city = Math.min(1, Math.max(0, (r - b * .72 - 12) / 80)), base = Math.min(1, (r * .3 + g * .4 + b * .3) / 90);
  const lum = (d) => d[i * 3] * .35 + d[i * 3 + 1] * .45 + d[i * 3 + 2] * .2, here = lum(day), relief = Math.max(-1, Math.min(1, (here - lum(near)) / 42)), ground = Math.min(1, here / 210);
  const l = land[i] / 255, b0 = soft[i] / 255, e = 4 * b0 * (1 - b0) * .55;
  const c = [6 + base * 20 + l * (12 + ground * 58 + relief * 20) + e * 44, 12 + base * 26 + l * (16 + ground * 60 + relief * 22) + e * 54, 38 + base * 46 + l * (40 + ground * 74 + relief * 30) + e * 92], glow = [255, 196, 128];
  for (let k = 0; k < 3; k++) out[i * 3 + k] = Math.max(0, Math.min(255, c[k] * (1 - city * .85) + glow[k] * city * .82));
}
const img = () => sharp(out, { raw: { width: W, height: H, channels: 3 } });
await img().webp({ quality: 72, effort: 6 }).toFile('public/img/earth-map.webp'); // sharp screens
await img().resize(1536, 768).webp({ quality: 74, effort: 6 }).toFile('public/img/earth-map-small.webp'); // first to arrive, and enough for small screens

const at = {};
for (const { properties: p } of features) {
  const cc = [p.ISO_A2_EH, p.ISO_A2].find((x) => /^[A-WYZ][A-Z]$/.test(x)); // X-codes are unofficial; the app's country list has none
  if (cc && !at[cc]) at[cc] = [Math.round(p.LABEL_Y), Math.round(p.LABEL_X)];
}
const packed = Object.keys(at).sort().map((cc) => `${cc}${at[cc].join(',')}`).join(' ').replace(/(.{1,150})( |$)/g, "  + '$1$2'\n").trim().replace(/^\+ /, '');
writeFileSync('src/lib/connect/places.ts', `// Made by scripts/build-earth.mjs. Where each country sits, to the nearest degree: Natural Earth 1:50m countries v5.1.2
// (public domain), its own label points. A country it has no point for simply has no light on the globe.
const PACKED = ${packed};

/** ISO country code to [latitude, longitude], in degrees. */
export const PLACES: Record<string, [number, number]> = Object.fromEntries(PACKED.trim().split(' ')
  .map((p) => [p.slice(0, 2), p.slice(2).split(',').map(Number) as [number, number]]));
`);
console.log(Object.keys(at).length, 'countries');
