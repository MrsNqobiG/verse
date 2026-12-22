// One place for movement between states (ACC-016). Where the browser can (Chrome, Edge, Safari 18), a change of screen or
// tab becomes one continuous move: shared parts travel, the rest crossfades. Everywhere else, and with reduced motion,
// the change simply happens. Timing lives in styles/motion.css.
import { flushSync } from 'react-dom';

type VT = { ready: Promise<void>; finished: Promise<void>; updateCallbackDone: Promise<void> };
type Doc = Document & { startViewTransition?: (cb: () => void) => VT };
export type Move = 'forward' | 'back' | 'left' | 'right' | 'swap';

export const calm = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

let turn = 0;
/** Runs a state change as one continuous move. `how` says which way the new view comes from. */
export function morph(change: () => void, how: Move = 'swap') {
  const d = document as Doc;
  if (!d.startViewTransition || calm() || d.hidden) { change(); return; }
  const mine = ++turn, root = d.documentElement;
  root.dataset.move = how;
  const t = d.startViewTransition(() => flushSync(change));
  t.ready.catch(() => { /* a newer move took over */ });
  t.updateCallbackDone.catch(() => { /* reported where it was thrown */ });
  t.finished.catch(() => {}).finally(() => { if (mine === turn) delete root.dataset.move; });
}

const TABS = ['today', 'bible', 'study', 'content', 'connect'];
const CONNECT = ['connect', 'drop', 'partners', 'play', 'more'];
/** Which way a new screen comes from: sideways between tabs in the order they sit, forward into a page, back out of it. */
export function moveFor(from: string, to: string, pop = false): Move {
  const a = from.split('/').filter(Boolean), b = to.split('/').filter(Boolean);
  if (a[0] === 'connect' && b[0] === 'connect') {
    const i = CONNECT.indexOf(a[1] ?? 'connect'), j = CONNECT.indexOf(b[1] ?? 'connect');
    if (i >= 0 && j >= 0) return j > i ? 'right' : 'left';
  }
  const i = TABS.indexOf(a[0]), j = TABS.indexOf(b[0]);
  if (i >= 0 && j >= 0 && i !== j) return j > i ? 'right' : 'left';
  return pop || b.length < a.length ? 'back' : 'forward';
}
