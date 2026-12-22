// Verse cards (BIB-040, SHR-001, SHR-003): a picture of a verse with its reference and version, alt text, and a link back.
import { APP_NAME } from '../brand';
import { refLabel, type Ref, type VersionId } from '../bible';
import { info, notice, short } from './catalog';

export type Style = { id: string; name: string; stops: string[]; ink: string; soft: string; font: 'serif' | 'sans' };
export const STYLES: Style[] = [
  { id: 'twilight', name: 'Twilight', stops: ['#0B1B3F', '#4B2E83', '#B4648F'], ink: '#FFFFFF', soft: '#F3E3EE', font: 'serif' },
  { id: 'sunrise', name: 'Sunrise', stops: ['#FBE3C6', '#F7C9A9', '#EBB4C4'], ink: '#2A1B3D', soft: '#4A3350', font: 'serif' },
  { id: 'cloud', name: 'Cloud', stops: ['#FFFFFF', '#EEF0FF', '#E3DCF6'], ink: '#0B1B3F', soft: '#4A4668', font: 'sans' },
  { id: 'parchment', name: 'Parchment', stops: ['#F7F0E3', '#EFE4CF'], ink: '#261F18', soft: '#5A4E42', font: 'serif' },
  { id: 'garden', name: 'Garden', stops: ['#0F3B36', '#1F6A58'], ink: '#FFFFFF', soft: '#DDF3E8', font: 'sans' },
  { id: 'night', name: 'Night', stops: ['#050A1A', '#0D1430'], ink: '#FAF8FF', soft: '#D5D3EA', font: 'sans' },
];
export const SHAPES = [['square', 'Square', 1080, 1080], ['tall', 'Story', 1080, 1920], ['wide', 'Wide', 1600, 900]] as const;
export type Shape = (typeof SHAPES)[number][0];

/** Break text into lines no wider than `max`, measured by `width`. */
export function wrap(text: string, max: number, width: (s: string) => number): string[] {
  const out: string[] = []; let line = '';
  for (const w of text.split(/\s+/).filter(Boolean)) { const t = line ? `${line} ${w}` : w; if (line && width(t) > max) { out.push(line); line = w; } else line = t; }
  return line ? [...out, line] : out;
}
/** The largest type size at which the verse fits the space. */
export function fit(text: string, w: number, h: number, width: (s: string, size: number) => number, from = 84, to = 26): { size: number; lines: string[] } {
  for (let size = from; ; size -= 2) { const lines = wrap(text, w, (s) => width(s, size)); if (size <= to || (lines.length * size * 1.36 <= h && lines.every((l) => width(l, size) <= w))) return { size, lines }; }
}
const clean = (t: string) => t.replace(/[¶]/g, '').replace(/\s+/g, ' ').trim();
export const cardAlt = (text: string, ref: Ref, v: VersionId) => `${clean(text)} ${refLabel(ref)}, ${notice(v).name}.`;
/** The licence line some versions need wherever their words go (BIB-003). */
export const cardCredit = (v: VersionId) => (info(v).publicDomain ? '' : `${short(v)} ${notice(v).licence}`);
/** `ref` is in standard numbering, so the link lands on the same words in any version. */
export const verseLink = (origin: string, ref: Ref, v: VersionId) => `${origin}/bible?ref=${encodeURIComponent(refLabel(ref).replace('–', '-'))}&v=${v}`;

export function drawCard(c: HTMLCanvasElement, o: { text: string; label: string; version: VersionId; style: Style; shape: Shape; link: string }) {
  const [, , W, H] = SHAPES.find(([id]) => id === o.shape)!; c.width = W; c.height = H;
  const g = c.getContext('2d'); if (!g) return;
  const bg = g.createLinearGradient(0, 0, W * 0.5, H); o.style.stops.forEach((s, i) => bg.addColorStop(i / (o.style.stops.length - 1), s));
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const css = getComputedStyle(document.documentElement), face = css.getPropertyValue(o.style.font === 'serif' ? '--font-scripture-serif' : '--font-body').trim() || 'serif', plain = css.getPropertyValue('--font-body').trim() || 'sans-serif';
  const pad = Math.round(W * 0.09), w = W - pad * 2, foot = 210, font = (n: number, f = face, wt = 400) => `${wt} ${n}px ${f}`;
  const { size, lines } = fit(clean(o.text), w, H - pad * 2 - foot, (s, n) => { g.font = font(n); return g.measureText(s).width; });
  g.textBaseline = 'alphabetic'; g.fillStyle = o.style.ink; g.font = font(size);
  g.textAlign = 'left'; g.direction = info(o.version).dir === 'rtl' ? 'rtl' : 'ltr'; const x = g.direction === 'rtl' ? W - pad : pad; if (g.direction === 'rtl') g.textAlign = 'right';
  const lh = size * 1.36, top = pad + Math.max(0, (H - pad * 2 - foot - lines.length * lh) / 2) + size;
  lines.forEach((l, i) => g.fillText(l, x, top + i * lh));
  g.textAlign = 'left'; g.direction = 'ltr'; g.font = font(38, plain, 600); g.fillText(`${o.label} · ${short(o.version)}`, pad, H - pad - 84);
  g.fillStyle = o.style.soft; g.font = font(24, plain); const credit = cardCredit(o.version); if (credit) g.fillText(credit, pad, H - pad - 40, w);
  g.fillText(`${APP_NAME} · ${o.link.replace(/^https?:\/\//, '').replace(/\?.*/, '')}`, pad, H - pad, w);
}
