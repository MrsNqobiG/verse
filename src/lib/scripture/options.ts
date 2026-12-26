// Reading options (BIB-011). The theme and larger text live with the app's accessibility settings; these are the reader's own.
export type ReadOptions = {
  font: 'sans' | 'serif' | 'easy'; size: number; line: number; margin: number;
  layout: 'verse' | 'paragraph'; move: 'scroll' | 'pages'; numbers: boolean; headings: boolean; red: boolean;
  /** Space between letters, in ems, and whether the reading ruler is out (ACC-016). */
  gap: number; ruler: boolean;
};
export const READ_DEFAULTS: ReadOptions = { font: 'sans', size: 1, line: 1, margin: 0, layout: 'verse', move: 'scroll', numbers: true, headings: true, red: false, gap: 0, ruler: false };
export const SIZES = [0.85, 1, 1.15, 1.3, 1.5, 1.75, 2];
export const LINES: [number, string][] = [[0.88, 'Close'], [1, 'Normal'], [1.2, 'Open'], [1.4, 'Airy']];
/** Extra space between letters. The widest is what WCAG 1.4.12 asks text to cope with; words open up by a third more. */
export const GAPS: [number, string][] = [[0, 'Normal'], [0.06, 'Open'], [0.12, 'Wide']];
export const MARGINS: [number, string][] = [[0, 'Narrow'], [16, 'Medium'], [32, 'Wide']];
/** Saved options may come from an older build or a restored backup: anything unknown falls back to the default. */
export function cleanOptions(x: Partial<ReadOptions> | null | undefined): ReadOptions {
  const o = { ...READ_DEFAULTS, ...(x && typeof x === 'object' ? x : {}) };
  const one = <T,>(v: T, list: readonly T[], d: T) => (list.includes(v) ? v : d);
  return {
    font: one(o.font, ['sans', 'serif', 'easy'], 'sans'), size: one(o.size, SIZES, 1), line: one(o.line, LINES.map(([n]) => n), 1), margin: one(o.margin, MARGINS.map(([n]) => n), 0),
    layout: one(o.layout, ['verse', 'paragraph'], 'verse'), move: one(o.move, ['scroll', 'pages'], 'scroll'),
    numbers: o.numbers !== false, headings: o.headings !== false, red: o.red === true,
    gap: one(o.gap, GAPS.map(([n]) => n), 0), ruler: o.ruler === true,
  };
}
export const stepSize = (size: number, d: 1 | -1) => SIZES[Math.min(SIZES.length - 1, Math.max(0, SIZES.indexOf(size) + d))] ?? 1;
/** Pages in a chapter laid out as columns of `width`, with `gap` between them. */
export const pageCount = (scrollWidth: number, width: number, gap: number) => Math.max(1, Math.round((scrollWidth + gap) / (width + gap)));
