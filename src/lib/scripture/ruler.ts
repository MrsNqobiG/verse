// Where the reading ruler sits (ACC-016). It fits itself to real lines of text, two at a time, so it never cuts through a word.
export type Line = { top: number; bottom: number };
/** The lines of text in these boxes, top to bottom. Verse numbers are small and sit high, so they don't count as lines. */
export function linesOf(boxes: Line[]): Line[] {
  const tall = Math.max(0, ...boxes.map((b) => b.bottom - b.top)), out: Line[] = [];
  for (const b of boxes.filter((x) => x.bottom - x.top > tall * 0.8 && x.bottom > x.top).sort((x, y) => x.top - y.top)) {
    const last = out[out.length - 1];
    if (last && (b.top + b.bottom) / 2 < last.bottom) last.bottom = Math.max(last.bottom, b.bottom); else out.push({ top: b.top, bottom: b.bottom });
  }
  return out;
}
/** The ruler nearest to `at`, moved `d` lines: from one line to the end of the next, so the line you just read stays in it. */
export function fitRuler(lines: Line[], at: number, d: -1 | 0 | 1 = 0): Line | null {
  if (!lines.length) return null;
  let near = 0; lines.forEach((l, i) => { if (Math.abs(l.top - at) < Math.abs(lines[near].top - at)) near = i; });
  const i = Math.max(0, Math.min(near + d, lines.length - 2));
  return { top: lines[i].top, bottom: (lines[i + 1] ?? lines[i]).bottom };
}
