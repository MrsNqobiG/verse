// Focus timer (STU-095) and Deep Study Day (STU-096). The clock runs from timestamps, so it stays right when the
// phone sleeps or the page reloads. Every length can be changed and the clock can be hidden (ACC-007, SUP-001).
export type FocusPrefs = { focus: number; brk: number; longBrk: number; longEvery: number; hideClock: boolean };
export const FOCUS_DEFAULT: FocusPrefs = { focus: 25, brk: 5, longBrk: 20, longEvery: 4, hideClock: false };
export type Phase = 'focus' | 'break' | 'long';
/** rounds: how many focus rounds this run has (1 for a single timer, more for a Deep Study Day). */
export type Run = { phase: Phase; round: number; rounds: number; endsAt: number; pausedLeft?: number; focusMin: number };

export const lengthOf = (phase: Phase, p: FocusPrefs, focusMin = p.focus) => (phase === 'focus' ? focusMin : phase === 'long' ? p.longBrk : p.brk) * 60_000;

export const startRun = (p: FocusPrefs, rounds: number, now: number, focusMin = p.focus): Run =>
  ({ phase: 'focus', round: 1, rounds, endsAt: now + focusMin * 60_000, focusMin });

/** What comes after the current phase, or null when the run is over (no break after the last round). */
export function next(run: Run, p: FocusPrefs, now: number): Run | null {
  if (run.phase === 'focus') {
    if (run.round >= run.rounds) return null;
    const phase: Phase = run.round % p.longEvery === 0 ? 'long' : 'break';
    return { ...run, phase, endsAt: now + lengthOf(phase, p), pausedLeft: undefined };
  }
  return { ...run, phase: 'focus', round: run.round + 1, endsAt: now + run.focusMin * 60_000, pausedLeft: undefined };
}
export const left = (run: Run, now: number) => Math.max(0, run.pausedLeft ?? run.endsAt - now);
export const pauseRun = (run: Run, now: number): Run => ({ ...run, pausedLeft: left(run, now) });
export const resumeRun = (run: Run, now: number): Run => ({ ...run, endsAt: now + (run.pausedLeft ?? 0), pausedLeft: undefined });
/** "Keep going" at the end of a focus round: five more minutes, offered once per round (SUP-002 hyperfocus care). */
export const extend = (run: Run, now: number): Run => ({ ...run, endsAt: now + 5 * 60_000, pausedLeft: undefined });

export const clock = (ms: number) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const totalMinutes = (rounds: number, p: FocusPrefs) =>
  rounds * p.focus + Array.from({ length: Math.max(0, rounds - 1) }, (_, i) => ((i + 1) % p.longEvery === 0 ? p.longBrk : p.brk)).reduce((a, b) => a + b, 0);

/** Break ideas for long sessions (STU-096 break reminders). */
export const BREAK_IDEAS = [
  'Stand up, stretch, refill your water.',
  'Look at something far away for a minute. Your eyes will thank you.',
  'Step outside if you can. Sunlight counts.',
  'Snack break. Not the whole biscuit tin.',
  'Text your study partner one thing you just learned.',
];
