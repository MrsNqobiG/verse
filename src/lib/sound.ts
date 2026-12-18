// Interaction sounds, synthesised with Web Audio: no files, no network, no licensing.
// Spec: docs/superpowers/specs/2026-12-12-sounds-design.md
export type SoundName = 'tap' | 'toggleOn' | 'toggleOff' | 'nav' | 'success' | 'send' | 'error' | 'achievement';
export type Note = { f: number; t: number; d: number; g: number; type?: OscillatorType };

// Warm major-pentatonic family around C5.
const C5 = 523.25, D5 = 587.33, E5 = 659.25, G5 = 783.99, A5 = 880, C6 = 1046.5, E6 = 1318.5, G6 = 1568, C7 = 2093;
export const SOUNDS: Record<SoundName, Note[]> = {
  tap: [{ f: G5, t: 0, d: 0.06, g: 0.35 }],
  toggleOn: [{ f: E5, t: 0, d: 0.07, g: 0.3 }, { f: A5, t: 0.05, d: 0.09, g: 0.3 }],
  toggleOff: [{ f: A5, t: 0, d: 0.07, g: 0.28 }, { f: E5, t: 0.05, d: 0.09, g: 0.28 }],
  nav: [{ f: C5, t: 0, d: 0.12, g: 0.18, type: 'triangle' }, { f: G5, t: 0.03, d: 0.14, g: 0.12 }],
  success: [{ f: E5, t: 0, d: 0.1, g: 0.32 }, { f: C6, t: 0.08, d: 0.2, g: 0.3 }],
  send: [{ f: D5, t: 0, d: 0.07, g: 0.26 }, { f: G5, t: 0.04, d: 0.07, g: 0.24 }, { f: D5 * 2, t: 0.08, d: 0.14, g: 0.2 }],
  error: [{ f: 349.23, t: 0, d: 0.12, g: 0.26, type: 'triangle' }, { f: 293.66, t: 0.1, d: 0.18, g: 0.24, type: 'triangle' }],
  // Rising arpeggio, a held chord and a high shimmer: the reward sound for real milestones.
  achievement: [
    { f: C5, t: 0, d: 0.16, g: 0.3 }, { f: E5, t: 0.08, d: 0.16, g: 0.3 }, { f: G5, t: 0.16, d: 0.18, g: 0.3 },
    { f: C6, t: 0.24, d: 0.5, g: 0.32 }, { f: E6, t: 0.3, d: 0.45, g: 0.16 }, { f: G6, t: 0.36, d: 0.5, g: 0.12 },
    { f: C7, t: 0.42, d: 0.6, g: 0.07, type: 'triangle' },
  ],
};

const KEY = 'verse:sound';
type Prefs = { on: boolean; volume: number };
const clamp = (v: number) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0.5);
let prefs: Prefs = (() => {
  try { const p = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return p ? { on: p.on !== false, volume: clamp(p.volume) } : { on: true, volume: 0.5 }; }
  catch { return { on: true, volume: 0.5 }; }
})();
export const getSoundPrefs = (): Prefs => ({ ...prefs });
export function setSoundPrefs(p: Prefs) {
  prefs = { on: !!p.on, volume: clamp(p.volume) };
  try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* storage full or blocked */ }
  window.dispatchEvent(new CustomEvent('verse-sound-prefs', { detail: getSoundPrefs() }));
}

let ctx: AudioContext | null = null;
const last: Partial<Record<SoundName, number>> = {};
function audio(): AudioContext | null {
  if (ctx) return ctx;
  const Ctor = (globalThis as any).AudioContext || (globalThis as any).webkitAudioContext;
  if (!Ctor) return null;
  try { ctx = new Ctor(); } catch { return null; }
  return ctx;
}

/** Plays a named sound. Returns false when off, while read-aloud is speaking, on a too-quick repeat, or without Web Audio. */
export function play(name: SoundName): boolean {
  if (!prefs.on || prefs.volume === 0) return false;
  if ((globalThis as any).speechSynthesis?.speaking) return false;
  const now = Date.now();
  if (now - (last[name] ?? -1e9) < 40) return false;
  const ac = audio();
  if (!ac) return false;
  last[name] = now;
  if (ac.state === 'suspended') ac.resume().catch(() => {});
  const master = ac.createGain();
  master.gain.value = prefs.volume * 0.35;
  master.connect(ac.destination);
  const t0 = ac.currentTime + 0.005;
  for (const n of SOUNDS[name]) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = n.type ?? 'sine';
    o.frequency.setValueAtTime(n.f, t0 + n.t);
    g.gain.setValueAtTime(0.0001, t0 + n.t);
    g.gain.linearRampToValueAtTime(n.g, t0 + n.t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + n.t + n.d);
    o.connect(g); g.connect(master);
    o.start(t0 + n.t); o.stop(t0 + n.t + n.d + 0.02);
  }
  return true;
}

/** Light vibration where supported (Android); ignored elsewhere and when sounds are off. */
export function haptic(pattern: number | number[]) {
  if (!prefs.on) return;
  try { navigator.vibrate?.(pattern); } catch { /* unsupported */ }
}
