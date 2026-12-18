// Builds full-screen backgrounds from the approved mockups with the LIVE parts (text, controls, cards, dock, status bar)
// erased by a feathered blur, so the app redraws them as real accessible elements on the exact artwork.
// Rects are in the mockups' 1449-wide display coordinates (x, y, w, h). Usage: node scripts/clean-bg.mjs <kit/screens>
import sharp from 'sharp';
const K = 1530 / 1449, root = process.argv[2];
const JOBS = {
  splash: ['set-1-violet-sunset-core/01-welcome-splash.png', [[395, 420, 660, 370], [330, 760, 790, 300], [260, 1075, 930, 125], [0, 0, 1449, 140], [180, 1985, 1090, 300], [570, 2270, 310, 115], [455, 2490, 540, 75]]],
  today: ['set-2-elevated-craft/01-today-elevated.png', [[55, 225, 185, 125], [0, 0, 1449, 140], [235, 240, 700, 110], [1205, 200, 190, 190], [270, 605, 910, 70], [150, 715, 1160, 310],
    [290, 1060, 870, 200], [585, 1490, 280, 65], [0, 1575, 1449, 235], [60, 1935, 1330, 285], [60, 2265, 1330, 255]]],
  bible: ['set-1-violet-sunset-core/03-bible-reader-cloudlight.png', [[55, 195, 470, 160], [0, 0, 1449, 150], [55, 405, 1345, 175], [55, 600, 1345, 200], [25, 850, 1405, 1400], [50, 2250, 1350, 300]]],
  study: ['set-2-elevated-craft/02-guided-study.png', [[290, 85, 870, 130], [380, 155, 720, 55], [70, 270, 1320, 200], [50, 535, 1350, 150], [50, 770, 1360, 530], [0, 1310, 1449, 1266]]],
  // Content hub: the page backdrop (cards erased) and, separately, each card's artwork with only its text erased.
  content: ['set-2-elevated-craft/03-content-hub.png', [[50, 200, 130, 100], [0, 0, 1449, 140], [180, 195, 1269, 115], [0, 355, 1449, 130], [0, 520, 1449, 2056]]],
  'content-cards': ['set-2-elevated-craft/03-content-hub.png', [[100, 572, 725, 130], [110, 1080, 790, 160], [1165, 1068, 170, 165], [90, 2130, 400, 115],
    [765, 2130, 580, 115], [765, 1655, 440, 120], [1205, 1670, 160, 80]],
    { hero: [66, 540, 1317, 744], tall: [66, 1352, 637, 913], music: [748, 1352, 635, 436], art: [748, 1830, 635, 435] }],
  // Play hub and Prayer Wall: backdrop with everything below the header erased (the VERSE lockup stays as artwork), plus card art.
  play: ['set-2-elevated-craft/04-play-hub.png', [[50, 185, 310, 110], [0, 0, 1449, 140], [600, 180, 250, 115], [1140, 180, 290, 115], [0, 330, 1449, 2246]]],
  'play-cards': ['set-2-elevated-craft/04-play-hub.png', [[250, 580, 950, 62], [345, 660, 765, 232], [115, 925, 1230, 145], [110, 1320, 680, 405],
    [95, 2125, 410, 150], [775, 2125, 570, 150]],
    { room: [66, 530, 1317, 592], wolves: [66, 1273, 1317, 489], tribes: [66, 1805, 637, 502], holy: [748, 1805, 635, 502] }],
  connect: ['set-1-violet-sunset-core/04-connect-prayer-wall.png', [[50, 175, 210, 145], [0, 0, 1449, 140], [520, 180, 420, 115], [1150, 180, 280, 115], [0, 370, 1449, 2206]]],
  'connect-cards': ['set-1-violet-sunset-core/04-connect-prayer-wall.png', [[104, 578, 920, 115], [95, 1305, 1260, 165]], { map: [70, 536, 1309, 951] }],
};
for (const [name, [file, rects, crops]] of Object.entries(JOBS)) {
  const src = sharp(`${root}/${file}`);
  const { width: W, height: H } = await src.metadata();
  const { data } = await src.clone().removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const fill = Buffer.from(data);
  // vertical interpolation between the rows just above and below each rect (sky gradients run vertically)
  for (const [x0, y0, w, h] of rects.map((r) => r.map((v) => Math.round(v * K)))) {
    const top = Math.max(0, y0 - 6), bot = Math.min(H - 1, y0 + h + 6);
    for (let x = Math.max(0, x0); x < Math.min(W, x0 + w); x++) {
      const avg = (yy) => [0, 1, 2].map((c) => { let t = 0, n = 0; for (let d = -4; d <= 4; d++) { const xx = Math.min(W - 1, Math.max(0, x + d)); t += data[(yy * W + xx) * 3 + c]; n++; } return t / n; });
      const a = avg(top), b = avg(bot);
      for (let y = y0; y < y0 + h && y < H; y++) { const t = (y - top) / Math.max(1, bot - top); for (let c = 0; c < 3; c++) fill[(y * W + x) * 3 + c] = a[c] * (1 - t) + b[c] * t; }
    }
  }
  const filled = await sharp(fill, { raw: { width: W, height: H, channels: 3 } }).blur(16).png().toBuffer();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%" fill="black"/>${rects.map(([x, y, w, h]) =>
    `<rect x="${x * K + 8}" y="${y * K + 8}" width="${w * K - 16}" height="${h * K - 16}" fill="white"/>`).join('')}</svg>`;
  const mask = await sharp(Buffer.from(svg)).blur(6).greyscale().raw().toBuffer();
  const patch = await sharp(filled).joinChannel(mask, { raw: { width: W, height: H, channels: 1 } }).png().toBuffer();
  const out = sharp(data, { raw: { width: W, height: H, channels: 3 } }).composite([{ input: patch }]);
  if (crops) {
    const flat = await out.png().toBuffer();
    for (const [c, r] of Object.entries(crops)) {
      const [left, top, width, height] = r.map((v) => Math.round(v * K));
      await sharp(flat).extract({ left, top, width, height }).webp({ quality: 86 }).toFile(`public/img/card-${c}.webp`);
    }
  } else await out.webp({ quality: 84 }).toFile(`public/img/bg-${name}.webp`);
  console.log('bg', name);
}
