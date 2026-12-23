// Bakes the real skies behind the app (user, 23 Dec 2026: the Milky Way, supernovas, Orion's belt, "a heavy emphasis on
// the Southern Cross"). Star positions, brightness and colour are the XHIP catalogue's and the figures the IAU's, both via
// d3-celestial (BSD). The Milky Way is NASA's Deep Star Maps 2020. Only the colour is ours: nothing is moved or added.
// Writes public/img/sky/<scene>.webp, src/lib/sky/figures.ts (the drawn figures) and public/img/sky/stars.json (the
// Prayer Wall's sky).   Usage: node scripts/build-sky.mjs <folder with mw.raw16, stars.6.json, constellations.lines.json>
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const src = process.argv[2], R = Math.PI / 180, W = 4096, H = 2048;
const raw = fs.readFileSync(path.join(src, 'mw.raw16')), mw = new Uint16Array(raw.buffer, raw.byteOffset, raw.length / 2);
const stars = JSON.parse(fs.readFileSync(path.join(src, 'stars.6.json'))).features.map((f) => ({ ra: f.geometry.coordinates[0], dec: f.geometry.coordinates[1], mag: f.properties.mag, bv: Number(f.properties.bv) || 0 }));
const lines = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(src, 'constellations.lines.json'))).features.map((f) => [f.id, f.geometry.coordinates]));
lines.Pointers = [[[219.9, -60.83], [210.96, -60.37]]]; // Alpha and Beta Centauri, which point at the Cross
const vec = (ra, dec) => [Math.cos(dec * R) * Math.cos(ra * R), Math.cos(dec * R) * Math.sin(ra * R), Math.sin(dec * R)];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// scene: where it looks, how wide (degrees), how it is turned, and the figures drawn over it (the first one leads)
const SCENES = {
  cross: { ra: 189.5, dec: -61.6, fov: 38, roll: 62, figures: ['Cru', 'Pointers'], gain: .86 },
  orion: { ra: 84.5, dec: -1, fov: 58, roll: 0, figures: ['Ori', 'CMa'], gain: 1.15 },
  scorpius: { ra: 262, dec: -31, fov: 62, roll: 18, figures: ['Sco', 'Sgr'], gain: .72 },
};
const PX = 1600;
const ramp = (stops) => (t) => { let i = 1; while (i < stops.length - 1 && t > stops[i][0]) i++; const [a, ca] = stops[i - 1], [b, cb] = stops[i], u = Math.min(1, Math.max(0, (t - a) / (b - a))); return ca.map((v, k) => v + (cb[k] - v) * u); };
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const NIGHT = ramp([[0, hex('#050A1A')], [.12, hex('#0B1030')], [.3, hex('#2A1F63')], [.5, hex('#5B3F9E')], [.7, hex('#9C78CF')], [.86, hex('#E3BCC9')], [1, hex('#FFE9D2')]]);
const tint = (bv) => bv < 0 ? [205, 216, 255] : bv < .4 ? [226, 230, 255] : bv < .9 ? [255, 246, 232] : bv < 1.4 ? [255, 226, 190] : [255, 204, 160];
const sample = (v) => { // bilinear; the map has right ascension 0 in the middle, growing to the left
  const x = ((((.5 - Math.atan2(v[1], v[0]) / (2 * Math.PI)) % 1) + 1) % 1) * W - .5, y = Math.min(H - 1.001, Math.max(0, (.5 - Math.asin(v[2]) / Math.PI) * H - .5));
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, o = [0, 0, 0];
  for (const [dx, dy, w] of [[0, 0, (1 - fx) * (1 - fy)], [1, 0, fx * (1 - fy)], [0, 1, (1 - fx) * fy], [1, 1, fx * fy]]) { const i = ((y0 + dy) * W + (x0 + dx + W) % W) * 3; for (let k = 0; k < 3; k++) o[k] += mw[i + k] / 65535 * w; }
  return o; };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const out = {};
for (const [name, s] of Object.entries(SCENES)) {
  const c = vec(s.ra, s.dec), east = [-Math.sin(s.ra * R), Math.cos(s.ra * R), 0], north = [c[1] * east[2] - c[2] * east[1], c[2] * east[0] - c[0] * east[2], c[0] * east[1] - c[1] * east[0]];
  const cr = Math.cos(s.roll * R), sr = Math.sin(s.roll * R), left = east.map((e, i) => e * cr - north[i] * sr), up = east.map((e, i) => e * sr + north[i] * cr); // east is to the left, as it is when you look up
  const f = PX / 2 / (2 * Math.tan(s.fov * R / 4));
  const place = (v) => { const z = dot(v, c), k = 2 * f / (1 + z); return z < .2 ? null : [PX / 2 - dot(v, left) * k, PX / 2 - dot(v, up) * k]; };
  const px = new Float32Array(PX * PX * 3);
  for (let y = 0; y < PX; y++) for (let x = 0; x < PX; x++) {
    const a = -(x + .5 - PX / 2) / f / 2, b = -(y + .5 - PX / 2) / f / 2, q = a * a + b * b, k = 1 / (1 + q);
    const v = c.map((e, i) => (e * (1 - q) + 2 * a * left[i] + 2 * b * up[i]) * k), m = sample(v);
    const l = Math.min(1, Math.max(0, (.35 * m[0] + .45 * m[1] + .2 * m[2] - .1) * 1.18 * s.gain)) ** 1.35, warm = Math.max(0, m[0] - m[2]) * 90, n = NIGHT(l), i = (y * PX + x) * 3;
    px[i] = n[0] + warm; px[i + 1] = n[1] + warm * .4; px[i + 2] = n[2]; }
  for (const st of stars) { const p = place(vec(st.ra, st.dec)); if (!p || p[0] < -30 || p[1] < -30 || p[0] > PX + 30 || p[1] > PX + 30) continue;
    const e = Math.max(0, 6.3 - st.mag), r = .75 + e * .3, amp = Math.min(1.6, .2 + e * .2), halo = e > 3 ? e * 4.6 : 0, t = tint(st.bv), reach = Math.ceil(Math.max(r * 4, halo * 2.2));
    for (let y = Math.max(0, Math.floor(p[1] - reach)); y <= Math.min(PX - 1, p[1] + reach); y++) for (let x = Math.max(0, Math.floor(p[0] - reach)); x <= Math.min(PX - 1, p[0] + reach); x++) {
      const d2 = (x - p[0]) ** 2 + (y - p[1]) ** 2, g = amp * Math.exp(-d2 / (2 * r * r)) + (halo ? .34 * Math.exp(-d2 / (2 * (halo * .62) ** 2)) : 0), i = (y * PX + x) * 3; if (g < .004) continue; const cool = [150, 132, 255], w = Math.exp(-d2 / (2 * (r * 2) ** 2));
      for (let k = 0; k < 3; k++) px[i + k] += g * (t[k] * w + cool[k] * (1 - w)); } }
  const buf = Buffer.alloc(PX * PX * 3); for (let i = 0; i < buf.length; i++) buf[i] = Math.min(255, Math.max(0, px[i]));
  const r = await sharp(buf, { raw: { width: PX, height: PX, channels: 3 } }).webp({ quality: 56, effort: 6, smartSubsample: true }).toFile(`public/img/sky/${name}.webp`);
  // the figures as paths in the picture's own pixels, and their stars with a size
  const show = s.figures.map((id) => { const L = lines[id].map((l) => l.map(([ra, dec]) => place(vec(ra, dec))).filter(Boolean).map(([x, y]) => [Math.round(x), Math.round(y)])).filter((l) => l.length > 1);
    const near = new Map(); for (const [ra, dec] of lines[id].flat()) { const v = vec(ra, dec), b = stars.filter((x) => dot(vec(x.ra, x.dec), v) > Math.cos(.12 * R)).sort((a, b) => a.mag - b.mag)[0], p = place(v); if (b && p) near.set(p.map(Math.round).join(), Math.round(b.mag * 10) / 10); }
    return { id, d: L.map((l) => 'M' + l.map((p) => p.join(' ')).join('L')).join(''), stars: [...near].map(([k, m]) => [...k.split(',').map(Number), m]) }; });
  out[name] = show; console.log(name, Math.round(r.size / 1024) + ' KB', show.map((x) => x.id + ' ' + x.stars.length).join(', '));
}
fs.writeFileSync('src/lib/sky/figures.ts', `// Made by scripts/build-sky.mjs: the real figures over each baked sky, in its own ${PX} by ${PX} space. Stars are [x, y, magnitude].\nexport const SKY_SIZE = ${PX};\nexport type Figure = { id: string; d: string; stars: number[][] };\nexport const FIGURES: Record<string, Figure[]> = ${JSON.stringify(out)};\n`);
// The Prayer Wall's sky: every star down to magnitude 4.7, some figures, and a small Milky Way.
const bright = stars.filter((s) => s.mag <= 4.7).sort((a, b) => a.mag - b.mag).map((s) => [+(((s.ra + 360) % 360).toFixed(1)), +s.dec.toFixed(1), Math.round(s.mag * 10), Math.round(s.bv * 10)]);
const figs = ['Cru', 'Cen', 'Ori', 'Sco', 'Sgr', 'CMa', 'Tau', 'Leo', 'Gem', 'UMa', 'Cas', 'Cyg', 'Car', 'Vir', 'Peg'].filter((id) => lines[id]);
fs.writeFileSync('public/img/sky/stars.json', JSON.stringify({ stars: bright, lines: Object.fromEntries(figs.map((id) => [id, lines[id].map((l) => l.map(([a, b]) => [+(((a + 360) % 360).toFixed(1)), +b.toFixed(1)]))])) }));
const small = Buffer.alloc(1024 * 512 * 3); for (let y = 0; y < 512; y++) for (let x = 0; x < 1024; x++) { const a = (.5 - (x + .5) / 1024) * 2 * Math.PI, d = (.5 - (y + .5) / 512) * Math.PI, m = sample([Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)]);
  const l = Math.min(1, Math.max(0, (.35 * m[0] + .45 * m[1] + .2 * m[2] - .1) * 1.1)), n = NIGHT(l); for (let k = 0; k < 3; k++) small[(y * 1024 + x) * 3 + k] = Math.max(0, n[k] - NIGHT(0)[k]); }
const r = await sharp(small, { raw: { width: 1024, height: 512, channels: 3 } }).webp({ quality: 60, effort: 6 }).toFile('public/img/sky/milkyway.webp');
console.log('wall', bright.length, 'stars', Math.round(fs.statSync('public/img/sky/stars.json').size / 1024) + ' KB, milky way', Math.round(r.size / 1024) + ' KB');
