// Grades the chosen space photos for Verse: more violet, more vivid, deeper blacks, darker where text sits.
// Usage: node scripts/grade-galaxies.mjs <source folder>   (writes public/img/space-*.webp)
import sharp from 'sharp';
import path from 'node:path';
const src = process.argv[2];
const W = 1080, H = 1920;
const JOBS = [
  // [source, output, crop position, zoom, extra violet 0–1]
  ['g1.jpg', 'space-milkyway', 'centre', 1, 0],
  ['g4.jpg', 'space-galaxy-core', 'centre', 2.6, .1],   // the panorama's core, close up
  ['g5.jpg', 'space-rosette', 'right', 1, 0],           // 'right' keeps the source's labelled inset out of frame
  ['g7.png', 'space-lagoon', 'centre', 1, .3],
  ['g8.jpg', 'space-spiral', 'centre', 1, .15],
];
const svg = (s) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${s}</svg>`);
// A violet wash that lifts purples, then a darkening veil: lighter in the upper middle, deep at the edges and bottom.
const wash = svg(`<rect width="100%" height="100%" fill="#7B3FE4"/>`);
const veil = svg(`<defs>
  <radialGradient id="v" cx="50%" cy="38%" r="75%"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#C9B8F0"/><stop offset="1" stop-color="#3A2470"/></radialGradient>
  <linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#fff"/><stop offset="1" stop-color="#4A3580"/></linearGradient></defs>
  <rect width="100%" height="100%" fill="url(#v)"/><rect width="100%" height="100%" fill="url(#b)"/>`);
for (const [file, out, pos, zoom, extra] of JOBS) {
  let img = sharp(path.join(src, file)).resize(Math.round(W * zoom), Math.round(H * zoom), { fit: 'cover', position: pos });
  if (zoom > 1) img = sharp(await img.toBuffer()).extract({ left: Math.round((W * zoom - W) / 2), top: Math.round((H * zoom - H) / 2), width: W, height: H });
  const base = await img
    .modulate({ saturation: 1.35 })
    .linear(1.28, -34)            // more contrast, darker darks
    .toBuffer();
  await sharp(base)
    .composite([{ input: wash, blend: 'soft-light' }, ...(extra ? [{ input: svg(`<rect width="100%" height="100%" fill="#6A2FD8" fill-opacity="${extra}"/>`), blend: 'overlay' }] : []), { input: veil, blend: 'multiply' }])
    .modulate({ saturation: 1.12 })
    .webp({ quality: 80, effort: 6 })
    .toFile(`public/img/${out}.webp`);
  console.log(out);
}
