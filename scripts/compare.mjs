// Renders app routes in a 390x693 frame (the mockups' phone frame: 1530x2720 = 390x693 @3.923x)
// and writes mockup | app | 50% overlay sheets to ../shots/cmp-<name>.png.
// Usage: node scripts/compare.mjs [name ...]   (dev server on :5174)
import sharp from 'sharp';
import { spawn } from 'node:child_process';
import { writeFileSync, unlinkSync, mkdirSync } from 'node:fs';

const KIT = '../kit/gab-design-kit/screens/';
const S = {
  splash: ['welcome', 'set-1-violet-sunset-core/01-welcome-splash.png'],
  today: ['today', 'set-2-elevated-craft/01-today-elevated.png'],
  bible: ['bible', 'set-1-violet-sunset-core/03-bible-reader-cloudlight.png'],
  study: ['study', 'set-2-elevated-craft/02-guided-study.png'],
  content: ['content', 'set-2-elevated-craft/03-content-hub.png'],
  play: ['connect/play', 'set-2-elevated-craft/04-play-hub.png'],
  connect: ['connect', 'set-1-violet-sunset-core/04-connect-prayer-wall.png'],
};
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const OUT = (await import('node:path')).resolve('../shots').replace(/\\/g, '/') + '/';
mkdirSync(OUT, { recursive: true });
const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(S);

const shoot = (route, file) => new Promise((res) => {
  writeFileSync('public/_cmp.html', `<!doctype html><body style="margin:0;background:#000"><iframe src="/${route}?cmp=1" width="390" height="693" style="border:0;display:block"></iframe>`);
  const p = spawn(EDGE, ['--headless=new', `--user-data-dir=${process.env.TEMP}/verse-cmp-${route.replace(/\W/g, '')}`, '--disable-gpu', '--hide-scrollbars',
    '--force-device-scale-factor=3.923', '--virtual-time-budget=6000', '--window-size=520,693', `--screenshot=${file}`, 'http://localhost:5174/_cmp.html']);
  const t = setTimeout(() => p.kill(), 30000);
  p.on('exit', () => { clearTimeout(t); res(); });
});

for (const n of names) {
  const [route, mock] = S[n];
  const raw = `${OUT}raw-${n}.png`;
  await shoot(route, raw);
  const app = await sharp(raw).extract({ left: 0, top: 0, width: 1530, height: 2720 }).png().toBuffer().catch(async () =>
    sharp(raw).resize(1530, 2720, { fit: 'cover', position: 'left top' }).png().toBuffer());
  const m = await sharp(KIT + mock).resize(1530, 2720).png().toBuffer();
  const over = await sharp(m).composite([{ input: await sharp(app).ensureAlpha(0.5).png().toBuffer(), blend: 'over' }]).png().toBuffer();
  const W = 765, H = 1360;
  const tiles = await Promise.all([m, app, over].map(async (b, i) => ({ input: await sharp(b).resize(W, H).png().toBuffer(), left: i * (W + 10), top: 0 })));
  await sharp({ create: { width: 3 * W + 20, height: H, channels: 3, background: '#000' } }).composite(tiles).png().toFile(`${OUT}cmp-${n}.png`);
  unlinkSync(raw);
  console.log('cmp', n);
}
try { unlinkSync('public/_cmp.html'); } catch {}

