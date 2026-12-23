// Grades real Hubble and Spitzer photographs to the app's sky: champagne core, violet arms, blue edges (user, 22 Dec 2026:
// "more galaxy photos with the same colour composition as our current one"). Shapes and detail are the photograph's own;
// only colour, sky background and edges change. Output is light on black, added over the stars like the galaxy we render.
// Sources are NASA Image Library files; the credits are shown in You, About.   Usage: node scripts/grade-sky-photos.mjs [name ...]
import sharp from 'sharp';
const SRC = { // out: [NASA id, core x, core y (0 to 1), how far the galaxy reaches (0 to 1 of the width), exposure]
  m81: ['PIA09579', .51, .49, .62, 1.0], ngc1300: ['GSFC_20171208_Archive_e002154', .49, .47, .56, 1.15], m83: ['GSFC_20171208_Archive_e001262', .47, .5, .46, 1.35],
  sombrero: ['PIA15226', .5, .5, .6, .9], m106: ['GSFC_20171208_Archive_e001558', .49, .46, .62, 1.05],
  // two exploded stars (user, 23 Dec 2026: "supernovas and those kinds of things")
  crab: ['PIA03606', .5, .5, .56, 1.1], cassiopeia: ['PIA03519', .5, .5, .52, 1.25] };
const only = process.argv.slice(2);
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const ramp = (stops) => (t) => { let i = 1; while (i < stops.length - 1 && t > stops[i][0]) i++; const [a, ca] = stops[i - 1], [b, cb] = stops[i], u = Math.min(1, Math.max(0, (t - a) / (b - a))); return ca.map((v, k) => v + (cb[k] - v) * u); };
const ARMS = ramp([[0, [0, 0, 0]], [.14, hex('#1B1650')], [.36, hex('#4A3AA8')], [.6, hex('#8F78EA')], [.82, hex('#D6C2F7')], [1, hex('#FFF6EE')]].map(([t, c]) => [t, c]));
const HEART = ramp([[0, [0, 0, 0]], [.14, hex('#2C1640')], [.36, hex('#7A4468')], [.6, hex('#C98A7E')], [.82, hex('#F9CFA4')], [1, hex('#FFF3E2')]].map(([t, c]) => [t, c]));
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const get = async (id) => { const j = await (await fetch(`https://images-api.nasa.gov/asset/${id}`)).json(); const l = j.collection.items.map((i) => i.href);
  const u = l.find((h) => /~large\.jpg/.test(h)) ?? l.find((h) => /~orig\.jpg/.test(h)) ?? l.find((h) => /~medium\.jpg/.test(h)); return Buffer.from(await (await fetch(u.replace('http:', 'https:'))).arrayBuffer()); };
await Promise.all(Object.entries(SRC).filter(([n]) => !only.length || only.includes(n)).map(async ([name, [id, cx, cy, reach, gain]]) => {
  const { data, info } = await sharp(await get(id), { limitInputPixels: false }).resize(1100, 1100, { fit: 'inside' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info, lum = new Float32Array(W * H); for (let i = 0; i < W * H; i++) lum[i] = (.3 * data[i * 3] + .5 * data[i * 3 + 1] + .2 * data[i * 3 + 2]) / 255;
  const sorted = Float32Array.from(lum).sort(), black = sorted[Math.floor(W * H * .12)] + .025, white = sorted[Math.floor(W * H * .9985)], out = Buffer.alloc(W * H * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, t = Math.min(1, Math.max(0, (lum[i] - black) / (white - black)) ** .92 * gain);
    const d = Math.hypot(x / W - cx, (y / H - cy) * H / W) / reach, warm = 1 - smooth(.08, .5, d), a = ARMS(t), h = HEART(t);
    const edge = (1 - smooth(.72, 1, d)) * (1 - smooth(.8, 1, Math.abs(x / W * 2 - 1))) * (1 - smooth(.8, 1, Math.abs(y / H * 2 - 1)));
    for (let k = 0; k < 3; k++) { const own = data[i * 3 + k] * t; const v = ((a[k] * (1 - warm) + h[k] * warm) * .88 + own * .12) * edge; out[i * 3 + k] = v < 3 ? 0 : v; } }
  const r = await sharp(out, { raw: { width: W, height: H, channels: 3 } }).webp({ quality: 58, effort: 6, smartSubsample: true }).toFile(`public/img/sky-${name}.webp`); console.log(name, W, H, Math.round(r.size / 1024) + ' KB'); }));
