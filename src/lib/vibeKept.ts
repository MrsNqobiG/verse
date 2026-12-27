// The solo Vibe Check results someone keeps under You (GAM-107): the last one from each quiz, and when.
// A forgotten one leaves only the quiz and the time, so an older copy on another phone can't bring it back.
import { peek } from './pending';
import { write } from './store';

export const VIBES_KEY = 'vibe-results';
export type Vibe = { r: string; at: number };
export type Vibes = Record<string, Vibe>;

/** Only what really is a result. The first version kept just its name, with no time, so anything later beats it. */
const sound = (x: unknown): Vibes => Object.fromEntries(Object.entries(x && typeof x === 'object' ? x : {})
  .map(([quiz, v]): [string, Vibe] => [quiz, typeof v === 'string' ? { r: v, at: 0 } : v])
  .filter(([, v]) => typeof v?.r === 'string' && Number.isFinite(v?.at)));
export const vibes = (): Vibes => sound(peek<unknown>(VIBES_KEY, {}));

/** Two phones' copies: for each quiz the later one counts. At the same moment, forgotten wins. */
export function mergeVibes(a: string | null | undefined, b: string | null | undefined): string {
  const read = (s: string | null | undefined) => { try { return sound(JSON.parse(s || '{}')); } catch { return {}; } };
  const out = read(a);
  for (const [quiz, v] of Object.entries(read(b))) { const o = out[quiz]; if (!o || v.at > o.at || (v.at === o.at && v.r < o.r)) out[quiz] = v; }
  return JSON.stringify(out);
}

// Always later than what it replaces, even if a phone's clock runs behind.
const put = (quiz: string, r: string) => { const now = vibes(); write(VIBES_KEY, { ...now, [quiz]: { r, at: Math.max(Date.now(), (now[quiz]?.at ?? 0) + 1) } }, true); };
export const keepVibe = (quiz: string, r: string) => put(quiz, r);
/** Forgets the result that was on screen. False if a different one is there now, which is left alone. */
export function forgetVibe(quiz: string, shown: Vibe): boolean {
  const now = vibes()[quiz];
  if (now?.r !== shown.r || now.at !== shown.at) return false;
  put(quiz, ''); return true;
}
