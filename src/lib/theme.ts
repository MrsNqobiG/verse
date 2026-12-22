export type ThemeChoice = 'auto' | 'dark' | 'light' | 'sepia';
const STUDY_PAPER = ['ways', 'gentle', 'session', 'topics', 'people', 'books', 'compare', 'cards', 'questions', 'sermon', 'document', 'map', 'journals', 'beyond', 'method', 'growth', 'leaders', 'kids'].map((p) => `/study/${p}`);
/** Screens printed on paper. Every other screen sits on the night sky, which stays dark in any theme. */
const PAPER = ['/bible', '/study/plans', '/study/planner', '/study/focus', ...STUDY_PAPER, '/connect/partners', '/connect/room', '/connect/more', '/admin'];
/** The theme a screen is drawn in (BIB-011, ACC-018). Light and sepia turn the paper screens; on the sky, dark ink would
 *  vanish, so those keep the dark theme. Automatic reads the Bible on light paper. */
export function themeFor(choice: ThemeChoice, path: string): 'dark' | 'light' | 'sepia' {
  if (!PAPER.some((p) => path === p || path.startsWith(p + '/'))) return 'dark';
  return choice === 'auto' ? (path.startsWith('/bible') ? 'light' : 'dark') : choice;
}
