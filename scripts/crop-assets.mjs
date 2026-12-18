// Cuts the photographic/illustrative regions out of the approved mockups so the app uses the exact imagery.
// Coordinates are in the 1449-wide display space of the mockups; scaled to the 1530-wide originals.
import sharp from 'sharp';
const K = 1530 / 1449;
const root = process.argv[2];
const S1 = `${root}/set-1-violet-sunset-core/`, S2 = `${root}/set-2-elevated-craft/`;
const jobs = [
  [S1 + '01-welcome-splash.png', 'splash-horizon', 0, 1180, 1449, 870],
  [S2 + '01-today-elevated.png', 'today-clouds', 0, 1225, 1449, 270],
  [S2 + '01-today-elevated.png', 'avatar', 1232, 228, 132, 132],
  [S2 + '03-content-hub.png', 'live-worship', 68, 690, 1312, 395],
  [S2 + '03-content-hub.png', 'short-guitar', 66, 1353, 637, 770],
  [S2 + '03-content-hub.png', 'waveform', 760, 1405, 610, 230],
  [S2 + '03-content-hub.png', 'art-table-mountain', 748, 1834, 633, 290],
  [S2 + '04-play-hub.png', 'game-wolves', 870, 1276, 512, 485],
  [S2 + '04-play-hub.png', 'game-tribes', 215, 1860, 335, 280],
  [S2 + '04-play-hub.png', 'game-holymoly', 750, 1810, 630, 330],
  [S1 + '04-connect-prayer-wall.png', 'prayer-map', 96, 705, 1258, 620],
];
for (const [src, name, x, y, w, h] of jobs) {
  await sharp(src).extract({ left: Math.round(x * K), top: Math.round(y * K), width: Math.round(w * K), height: Math.round(h * K) })
    .webp({ quality: 82 }).toFile(`public/img/${name}.webp`);
  console.log('ok', name);
}
