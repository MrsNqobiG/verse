// Overlays the traced logo path on the reference image: node scripts/trace-logo.cjs
const s = require('sharp');
const { P } = require('./logo-path.cjs');
(async () => {
  const src = '../kit/gab-design-kit/logo-marks/gab-logo-speaking-lips.jpg';
  const { width, height } = await s(src).metadata();
  const k = width / 1932;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><g transform="scale(${k})"><path d="${P}" fill="none" stroke="#00ffff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g></svg>`;
  const full = await s(src).composite([{ input: Buffer.from(svg) }]).png().toBuffer();
  await s(full).extract({ left: Math.round(520 * k), top: Math.round(460 * k), width: Math.round(1000 * k), height: Math.round(700 * k) }).resize(1000).toFile('../shots/trace.png');
  console.log(width, height);
})();
