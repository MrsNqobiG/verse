// Renders the app's sky once, offline, as two stills every phone can show (MASTERY 7, 20; Stellara, 20 Dec 2026).
//   public/img/sky-galaxy.webp  a tilted spiral galaxy on black, added over the stars as light
//   public/img/sky-stars.webp   the star field and faint nebula behind it
// It is our own work: a density model of a barred spiral (arms, bulge, dust, star-forming knots) lit in the Stellara
// colours. No photograph or third-party asset is used. Same seed, same sky.   Usage: node scripts/render-sky.mjs [scale]
import sharp from 'sharp';

const K = Number(process.argv[2] ?? 1);
let s = 20261220;
const rnd = () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Value noise and fractal sums.
const P = new Float32Array(65536).map(() => rnd());
const cell = (x, y) => P[((x & 255) + (y & 255) * 256) & 65535];
const noise = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return (cell(xi, yi) * (1 - a) + cell(xi + 1, yi) * a) * (1 - b) + (cell(xi, yi + 1) * (1 - a) + cell(xi + 1, yi + 1) * a) * b; };
const fbm = (x, y, n = 5) => { let v = 0, a = .5; for (let i = 0; i < n; i++) { v += a * noise(x, y); const t = x * 1.62 - y * 1.18; y = x * 1.18 + y * 1.62 + 7.3; x = t + 3.1; a *= .5; } return v; };
const ridge = (x, y, n = 5) => { let v = 0, a = .5; for (let i = 0; i < n; i++) { v += a * (1 - Math.abs(2 * noise(x, y) - 1)); const t = x * 1.62 - y * 1.18; y = x * 1.18 + y * 1.62 + 11.7; x = t + 5.9; a *= .5; } return v; };

// Linear-light Stellara colours.
const lin = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);
const CORE = lin('#FFDCC0'), GOLD = lin('#FF9F5C'), VIOLET = lin('#A45BE0'), BLUE = lin('#6A7BFF'), STAR = lin('#E6E8FF'), PINK = lin('#F07FB8'), WARM = lin('#FFE2C2'), COOL = lin('#CBD6FF');

function blur(buf, w, h, r) { // three box passes per channel, close to a gaussian
  const tmp = new Float32Array(buf.length);
  const pass = (src, dst, n, m, sn, sm) => { for (let j = 0; j < m; j++) for (let c = 0; c < 3; c++) { let sum = 0; const o = j * sm + c;
    for (let i = -r; i <= r; i++) sum += src[o + Math.min(n - 1, Math.max(0, i)) * sn];
    for (let i = 0; i < n; i++) { dst[o + i * sn] = sum / (2 * r + 1); sum += src[o + Math.min(n - 1, i + r + 1) * sn] - src[o + Math.max(0, i - r) * sn]; } } };
  for (let k = 0; k < 3; k++) { pass(buf, tmp, w, h, 3, w * 3); pass(tmp, buf, h, w, w * 3, 3); }
  return buf;
}
/** A star: a tight core and a faint halo, spread over a few pixels. */
function star(buf, w, h, x, y, r, col, e) {
  const R = Math.ceil(r * 3), x0 = Math.floor(x), y0 = Math.floor(y);
  for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const px = x0 + i, py = y0 + j; if (px < 0 || py < 0 || px >= w || py >= h) continue;
    const d2 = (px - x) ** 2 + (py - y) ** 2, g = Math.exp(-d2 / (r * r * .5)) * e, o = (py * w + px) * 3;
    buf[o] += col[0] * g; buf[o + 1] += col[1] * g; buf[o + 2] += col[2] * g; }
}
const tone = (v) => { const x = v * (2.51 * v + .03) / (v * (2.43 * v + .59) + .14); return Math.min(1, Math.max(0, x)) ** (1 / 2.2); }; // ACES-like

async function galaxy() {
  const W = Math.round(1500 * K), H = Math.round(1100 * K), buf = new Float32Array(W * H * 3);
  const PA = -.42, cp = Math.cos(PA), sp = Math.sin(PA), INC = .40, SCALE = W * .40, ARMS = 2, PITCH = Math.tan(.29);
  const density = new Float32Array(W * H);
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const X = (px - W / 2) / SCALE, Y = (py - H / 2) / SCALE;
    const xr = X * cp + Y * sp, yr = (-X * sp + Y * cp), dx = xr, dy = yr / INC; // onto the disc
    const wx = fbm(dx * 3.1 + 9, dy * 3.1, 4) - .47, wy = fbm(dx * 3.1, dy * 3.1 + 21, 4) - .47;
    const ax = dx + wx * .16, ay = dy + wy * .16, r = Math.hypot(ax, ay) + 1e-4, th = Math.atan2(ay, ax);
    if (r > 1.5) continue;
    const phase = ARMS * (th - Math.log(r / .1) / PITCH);
    const arm = Math.pow(.5 + .5 * Math.cos(phase), 3.2), spur = Math.pow(.5 + .5 * Math.cos(phase * 1.5 + 2.1), 5) * .35;
    const lane = Math.pow(.5 + .5 * Math.cos(phase + .95), 7); // dust hugs the inside of each arm
    const cloud = fbm(ax * 7 + 40, ay * 7, 6), fine = ridge(ax * 11, ay * 11 + 60, 5);
    const fall = Math.exp(-r / .36) * (1 - smooth(.82, 1.32, r)), inner = smooth(.05, .24, r);
    const stars = (arm + spur) * inner * fall * (.35 + 1.9 * Math.pow(cloud * 1.6, 2.2));
    const disc = fall * .16 * (.6 + cloud * .7);
    const dust = Math.min(3, (lane * 1.9 + .35 * smooth(.55, .8, fine)) * smooth(.04, .16, r) * (1 - smooth(.6, 1.1, r)) * Math.pow(fine * 1.35, 3));
    // The bulge is round, so it is not squashed by the tilt as much as the disc is.
    const rb = Math.hypot(xr, yr / .72), bulge = 2.7 * Math.exp(-rb / .052) + .62 * Math.exp(-rb / .13);
    const mix = smooth(.16, .98, r), knot = arm * inner * fall * smooth(.60, .74, fbm(ax * 15 + 80, ay * 15, 3) + .08) * 1.6;
    const tr = Math.exp(-dust * .85), tg = Math.exp(-dust * 1.15), tb = Math.exp(-dust * 1.5), o = (py * W + px) * 3;
    for (let c = 0; c < 3; c++) {
      const arms = VIOLET[c] * (1 - mix) * .9 + BLUE[c] * mix + STAR[c] * .10;
      buf[o + c] = (stars * 2.35 * arms + disc * (GOLD[c] * (1 - mix) + VIOLET[c] * mix) * 1.5 + knot * PINK[c] * 1.4) * [tr, tg, tb][c]
        + bulge * (CORE[c] * .7 + GOLD[c] * .5) * (.55 + .45 * [tr, tg, tb][c]);
    }
    density[py * W + px] = stars + disc * .5;
  }
  // Resolved stars, thickest where the disc is.
  let put = 0; for (let i = 0; i < 6e6 && put < 52000 * K * K; i++) { const x = rnd() * W, y = rnd() * H, d = density[(y | 0) * W + (x | 0)]; if (rnd() > d * 1.3) continue; put++;
    const big = rnd() ** 14; star(buf, W, H, x, y, (.62 + big * 1.1) * Math.max(1, K), rnd() < .24 ? GOLD : rnd() < .4 ? BLUE : STAR, .16 + .5 * rnd() ** 3 + big * 2.4); }
  // Light spreading in the lens.
  const near = blur(buf.map((v) => Math.max(0, v - .42)), W, H, Math.round(7 * K)), far = blur(buf.slice(), W, H, Math.round(46 * K));
  const out = Buffer.alloc(W * H * 3); // on black: the app adds it as light (mix-blend-mode: screen), so the edges vanish
  for (let i = 0; i < W * H; i++) {
    const x = (i % W) / W * 2 - 1, y = Math.floor(i / W) / H * 2 - 1, edge = 1 - smooth(.70, 1, Math.max(Math.abs(x), Math.abs(y)));
    for (let k = 0; k < 3; k++) { const v = tone((buf[i * 3 + k] + near[i * 3 + k] * .7 + far[i * 3 + k] * .34) * 1.05) * edge * 255; out[i * 3 + k] = v < .8 ? 0 : Math.min(255, Math.max(0, v + (rnd() - .5) * 2)); }
  }
  return sharp(out, { raw: { width: W, height: H, channels: 3 } }).resize(Math.round(1200 * K)).webp({ quality: 66, effort: 6, smartSubsample: true }).toFile('public/img/sky-galaxy.webp');
}

async function stars() {
  const W = Math.round(1080 * K), H = Math.round(1620 * K), buf = new Float32Array(W * H * 3), base = lin('#050A1A');
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x / W * 2.2, v = y / W * 2.2, q = fbm(u + 3, v + 1, 4), n = fbm(u + q * 1.5, v + q * 1.1 + 5, 6);
    const band = Math.exp(-(((u - 1.1) * .86 + (v - 1.6) * .52) ** 2) / .5); // a slanting river of light
    const veil = smooth(.40, .78, n) * (.22 + band), o = (y * W + x) * 3;
    const warm = smooth(.5, .72, fbm(u * 1.3 + 30, v * 1.3, 4)) * band;
    for (let c = 0; c < 3; c++) buf[o + c] = base[c] + veil * (VIOLET[c] * .058 + BLUE[c] * .05) + warm * veil * PINK[c] * .035;
  }
  for (let i = 0; i < 1500 * K * K; i++) { const m = rnd() ** 9, x = rnd() * W, y = rnd() * H; star(buf, W, H, x, y, (.55 + m * 1.25) * Math.max(1, K), rnd() < .16 ? WARM : rnd() < .3 ? COOL : STAR, .03 + .16 * rnd() ** 3 + m * 1.5); }
  const glow = blur(buf.map((v) => Math.max(0, v - .3)), W, H, Math.round(4 * K)), out = Buffer.alloc(W * H * 3);
  for (let i = 0; i < out.length; i++) out[i] = Math.min(255, ((buf[i] + glow[i] * 1.6) ** (1 / 2.2)) * 255 + (rnd() - .5) * 1.6); // a breath of grain stops banding
  return sharp(out, { raw: { width: W, height: H, channels: 3 } }).webp({ quality: 66, effort: 6 }).toFile('public/img/sky-stars.webp');
}

const t = Date.now();
const [g, st] = [await galaxy(), await stars()];
console.log(`galaxy ${Math.round(g.size / 1024)} KB, stars ${Math.round(st.size / 1024)} KB, ${Math.round((Date.now() - t) / 1000)}s`);
