// Shareable cards (CON-061, SHR-001): an answered prayer or a badge, drawn on a canvas with the words as alt text.
// Shared only when the person taps share on their own item (SHR-005). Nothing identifies them unless they add it.
import { notify } from '../../ui/kit';

type Width = (text: string, size: number) => number;
function wrap(text: string, width: number, wide: (t: string) => number) {
  const out: string[] = []; let line = '';
  for (const w of text.split(/\s+/)) { const t = line ? `${line} ${w}` : w; if (wide(t) > width && line) { out.push(line); line = w; } else line = t; }
  if (line) out.push(line);
  return out;
}
/** The words at the biggest size that fits them all. Each new line in the text starts a new line on the card, so a list
 *  (a group's results, one a line) is never cut short. */
export function layout(text: string, wide: Width) {
  const said = !text.includes('\n') && text.length > 260 ? text.slice(0, 257) + '…' : text;
  for (let size = 54; ; size -= 4) {
    const step = Math.round(size * 1.37), lines = said.split('\n').flatMap((l) => wrap(l, 900, (t) => wide(t, size)));
    if (lines.length * step <= 666 || size <= 22) return { size, step, lines };
  }
}
export async function drawCard(kicker: string, text: string, foot: string): Promise<Blob | null> {
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1080;
  const ctx = c.getContext('2d'); if (!ctx) return null;
  const g = ctx.createLinearGradient(0, 0, 1080, 1080); g.addColorStop(0, '#0B1B3F'); g.addColorStop(.6, '#4B2E83'); g.addColorStop(1, '#7A4D9F');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1080, 1080);
  ctx.fillStyle = 'rgba(247,178,103,.9)'; ctx.font = '600 38px system-ui, sans-serif'; ctx.fillText(kicker.toUpperCase(), 90, 170);
  ctx.fillStyle = '#FAF8FF'; const face = (size: number) => { ctx.font = `400 ${size}px Georgia, serif`; };
  const { size, step, lines } = layout(text, (t, s) => { face(s); return ctx.measureText(t).width; });
  face(size); lines.forEach((l, i) => ctx.fillText(l, 90, 290 + i * step));
  ctx.fillStyle = 'rgba(250,248,255,.7)'; ctx.font = '400 34px system-ui, sans-serif'; ctx.fillText(foot, 90, 960);
  return new Promise((ok) => c.toBlob(ok, 'image/png'));
}
/** Native share with the image where the browser can, else the text (copied when there's no share sheet). */
export async function shareCard(kicker: string, text: string, foot = 'Shared from Verse') {
  const plain = `${kicker}: ${text} (${foot})`;
  try {
    const blob = await drawCard(kicker, text, foot);
    const file = blob ? new File([blob], 'verse-card.png', { type: 'image/png' }) : null;
    if (file && navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file], text: plain, title: kicker });
    if (navigator.share) return await navigator.share({ text: plain });
    await navigator.clipboard.writeText(plain); notify('Copied. Paste it wherever you like.');
  } catch { /* share sheet closed */ }
}
