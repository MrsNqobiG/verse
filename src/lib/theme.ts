export type ThemeChoice = 'auto' | 'dark' | 'light' | 'sepia';
/** The settings under "Look and feel" that reach every screen. `easy` came later, so older saves don't have it. */
export type A11y = { dwell: boolean; big: boolean; theme: ThemeChoice; easy?: boolean };
export const A11Y: A11y = { dwell: false, big: false, theme: 'auto' };
/** Larger text and easy-read letters, set on the page itself. Called before the first paint, so words don't jump. */
export function dress(root: { dataset: DOMStringMap }, a: Partial<A11y> | null) {
  root.dataset.big = String(a?.big === true);
  root.dataset.dyslexiaFont = String(a?.easy === true);
}
const STUDY_PAPER = ['ways', 'gentle', 'session', 'topics', 'people', 'books', 'compare', 'cards', 'questions', 'sermon', 'document', 'map', 'journals', 'beyond', 'method', 'growth', 'leaders', 'kids'].map((p) => `/study/${p}`);
/** Screens printed on paper. Every other screen sits on the night sky, which stays dark in any theme. */
const PAPER = ['/bible', '/study/plans', '/study/planner', '/study/focus', ...STUDY_PAPER, '/connect/partners', '/connect/room', '/connect/more', '/admin'];
/** The theme a screen is drawn in (BIB-011, ACC-018). Light and sepia turn the paper screens; on the sky, dark ink would
 *  vanish, so those keep the dark theme. Automatic reads the Bible on light paper. */
export function themeFor(choice: ThemeChoice, path: string): 'dark' | 'light' | 'sepia' {
  if (!PAPER.some((p) => path === p || path.startsWith(p + '/'))) return 'dark';
  return choice === 'auto' ? (path.startsWith('/bible') ? 'light' : 'dark') : choice;
}
