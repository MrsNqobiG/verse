// Shareable cards (CON-061, SHR-001): an answered prayer or a badge, drawn on a canvas with the words as alt text.
// Shared only when the person taps share on their own item (SHR-005). Nothing identifies them unless they add it.
import { notify } from '../../ui/kit';

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number) {
  const out: string[] = []; let line = '';
  for (const w of text.split(/\s+/)) { const t = line ? `${line} ${w}` : w; if (ctx.measureText(t).width > width && line) { out.push(line); line = w; } else line = t; }
  if (line) out.push(line);
  return out;
}
export async function drawCard(kicker: string, text: string, foot: string): Promise<Blob | null> {
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1080;
  const ctx = c.getContext('2d'); if (!ctx) return null;
  const g = ctx.createLinearGradient(0, 0, 1080, 1080); g.addColorStop(0, '#0B1B3F'); g.addColorStop(.6, '#4B2E83'); g.addColorStop(1, '#7A4D9F');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1080, 1080);
  ctx.fillStyle = 'rgba(247,178,103,.9)'; ctx.font = '600 38px system-ui, sans-serif'; ctx.fillText(kicker.toUpperCase(), 90, 170);
  ctx.fillStyle = '#FAF8FF'; ctx.font = '400 54px Georgia, serif';
  const lines = wrap(ctx, text.length > 260 ? text.slice(0, 257) + '…' : text, 900).slice(0, 9);
  lines.forEach((l, i) => ctx.fillText(l, 90, 290 + i * 74));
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
