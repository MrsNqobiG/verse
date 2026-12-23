// A picture for every game, in the look of the first three thumbnails: rose-gold line art on night blue and violet.
// Pictures made from the prompt checklist go in public/img/games/<id>.webp, and their ids in DRAWN. Until a game has one,
// it gets its own frame and its symbol drawn in the same line, so the shelf never shows a gap.
import type { CSSProperties } from 'react';
import type { LucideIcon } from 'lucide-react';

const FIRST: Record<string, string> = { wolves: '/img/game-wolves.webp', tribes: '/img/game-tribes.webp', 'holy-moly': '/img/game-holymoly.webp' };
const DRAWN = new Set<string>([]);
export const pictureOf = (id: string): string | undefined => FIRST[id] ?? (DRAWN.has(id) ? `/img/games/${id}.webp` : undefined);

/** Line frames on a 100 by 100 square, with the panes of glass that catch the light. */
export const FRAMES: { lines: string; panes: string }[] = [
  { lines: 'M14 14H86V86H14ZM50 -4L14 14M50 -4L86 14M104 50L86 14M104 50L86 86M50 104L86 86M50 104L14 86M-4 50L14 86M-4 50L14 14M14 34L34 14M86 66L66 86', panes: 'M14 14H34L14 34ZM86 86H66L86 66Z' },
  { lines: 'M50 6L94 50L50 94L6 50ZM50 17L83 50L50 83L17 50ZM0 0L28 28M100 0L72 28M0 100L28 72M100 100L72 72M0 28H28V0M100 72H72V100', panes: 'M0 0H28V28H0ZM72 72H100V100H72Z' },
  { lines: 'M16 100V46A34 34 0 0 1 84 46V100M24 100V46A26 26 0 0 1 76 46V100M0 20L20 0M100 20L80 0M0 62H16M84 62H100M0 82H16M84 82H100', panes: 'M0 0H20L0 20ZM84 62H100V82H84Z' },
  { lines: 'M50 50m-41 0a41 41 0 1 0 82 0a41 41 0 1 0 -82 0M50 50m-34 0a34 34 0 1 0 68 0a34 34 0 1 0 -68 0M50 0V9M50 91V100M0 50H9M91 50H100M0 0L21 21M100 0L79 21M0 100L21 79M100 100L79 79', panes: 'M100 0L79 21A41 41 0 0 0 50 9V0ZM0 100L21 79A41 41 0 0 0 50 91V100Z' },
  { lines: 'M0 25H100M0 75H100M25 0V100M75 0V100M0 0L25 25M100 0L75 25M0 100L25 75M100 100L75 75M37 0A13 13 0 0 0 63 0M37 100A13 13 0 0 1 63 100M0 37A13 13 0 0 1 0 63M100 37A13 13 0 0 0 100 63', panes: 'M75 0H100L75 25ZM0 100H25V75Z' },
  { lines: 'M50 4L90 27V73L50 96L10 73V27ZM50 4V-2M90 27L104 19M90 73L104 81M50 96V104M10 73L-4 81M10 27L-4 19M20 33L50 15L80 33V67L50 85L20 67Z', panes: 'M50 4L90 27L80 33L50 15ZM10 73L50 96V85L20 67Z' },
];
/** The same game always gets the same frame. */
export const frameOf = (id: string) => [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

export function GameArt({ id, icon: I }: { id: string; icon: LucideIcon }) {
  const src = pictureOf(id), h = frameOf(id), f = FRAMES[h % FRAMES.length], g = `ga-${id}`;
  if (src) return <img className="game-art" src={src} alt="" loading="lazy" decoding="async" />;
  return <span className="game-art drawn" style={{ ['--turn' as string]: `${(h >> 5) % 4 * 45 + 115}deg` } as CSSProperties} aria-hidden="true">
    <svg viewBox="0 0 100 100"><defs><linearGradient id={g} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#6D4FA8" /><stop offset="1" stopColor="#D08C9C" /></linearGradient></defs>
      <path d={f.panes} fill={`url(#${g})`} opacity=".6" /><path d={f.lines} fill="none" stroke="#D9A08F" strokeWidth=".9" strokeLinejoin="round" opacity=".62" /></svg>
    <I strokeWidth={1.05} />
  </span>;
}
