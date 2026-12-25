// Natural voice player: sends text a verse at a time to the voice worker and plays the result with Web Audio,
// preparing the next verse while the current one plays, so there are no gaps.
// Falls back to the phone's own voice (a11y.speakVerses) until the natural voice has been downloaded and switched on.

import { wordStarts } from './spokenWords';

export const VOICES = [
  ['af_heart', 'Heart', 'Warm and gentle'],
  ['af_bella', 'Bella', 'Bright and friendly'],
  ['bf_emma', 'Emma', 'Soft British'],
  ['am_michael', 'Michael', 'Calm and low'],
] as const;
export type VoiceId = (typeof VOICES)[number][0];

const read = <T,>(k: string, d: T): T => { try { const v = localStorage.getItem(`verse:${k}`); return v == null ? d : (JSON.parse(v) as T); } catch { return d; } };
export const naturalOn = () => read<boolean>('voice-natural', false) === true;
export const naturalReady = () => read<boolean>('voice-ready', false) === true;
/** Off by default: Heart reads everything so the app has one voice. On: human recordings where they exist. */
export const preferHuman = () => read<boolean>('voice-human', false) === true;
/** Verse has one voice: Heart. */
export const chosenVoice = (): VoiceId => 'af_heart';

let worker: Worker | null = null;
let ctx: AudioContext | null = null;
let run = 0; // bumps on every stop, so late audio from an old request is ignored
let current: AudioBufferSourceNode | null = null;
const waiting = new Map<number, (r: { pcm: Float32Array; rate: number } | null) => void>();
let nextId = 1;
let onProgress: ((p: number) => void) | null = null;
let onReady: (() => void) | null = null;

function getWorker() {
  if (worker) return worker;
  worker = new Worker(new URL('./voice.worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = (e) => {
    const m = e.data;
    if (m.type === 'progress') onProgress?.(m.value);
    else if (m.type === 'ready') { localStorage.setItem('verse:voice-ready', 'true'); onReady?.(); }
    else if (m.type === 'audio') { waiting.get(m.id)?.({ pcm: m.pcm, rate: m.rate }); waiting.delete(m.id); }
    else if (m.type === 'error') { waiting.get(m.id)?.(null); waiting.delete(m.id); if (m.id === -1) onReady?.(); }
  };
  return worker;
}

/** Download (once) and warm up the natural voice. */
export function prepareNatural(progress: (p: number) => void): Promise<boolean> {
  return new Promise((resolve) => {
    onProgress = progress;
    onReady = () => resolve(naturalReady());
    getWorker().postMessage({ type: 'load' });
  });
}

// Recently spoken verses are kept, so replaying or going back a verse is instant.
const made = new Map<string, Promise<{ pcm: Float32Array; rate: number } | null>>();
const synth = (text: string, speed: number) => {
  const key = `${chosenVoice()}|${speed.toFixed(2)}|${text}`;
  const hit = made.get(key); if (hit) return hit;
  const job = new Promise<{ pcm: Float32Array; rate: number } | null>((resolve) => {
    const id = nextId++; waiting.set(id, resolve);
    getWorker().postMessage({ type: 'say', id, text, voice: chosenVoice(), speed });
  });
  made.set(key, job); if (made.size > 120) made.delete(made.keys().next().value!);
  return job;
};

/** Speak verses from `start`; returns false when the natural voice isn't available, so callers fall back. */
export function speakNatural(texts: string[], start: number, speed: number, onVerse: (i: number) => void, onEnd: () => void, onWord?: (i: number, word: number) => void): boolean {
  if (!naturalOn() || !naturalReady()) return false;
  stopNatural();
  const my = ++run;
  ctx ??= new AudioContext();
  void ctx.resume();
  const clean = (t: string) => t.replace(/[¶¶]/g, '').replace(/\s+/g, ' ').trim();
  // Kokoro's own speed is natural at about 0.9 to 1.1, so map the reader's pace into that band.
  const pace = Math.min(1.15, Math.max(0.8, 0.9 + (speed - 0.86) * 0.6));
  // Prepare two verses ahead, so slower phones build a small buffer while the first verse plays.
  const ahead = (i: number) => (i < texts.length ? synth(clean(texts[i]), pace) : Promise.resolve(null));
  ahead(start); ahead(start + 1); ahead(start + 2);
  (async () => {
    for (let i = start; i < texts.length; i++) {
      const got = await ahead(i);
      if (my !== run) return;
      void ahead(i + 3);
      if (!got) continue;
      const buf = ctx!.createBuffer(1, got.pcm.length, got.rate); buf.copyToChannel(new Float32Array(got.pcm), 0); // copy: the cached original stays intact
      const src = ctx!.createBufferSource(); src.buffer = buf;
      // A short, soft fade at each edge so verses join smoothly, plus a breath between them.
      const gain = ctx!.createGain(); const t0 = ctx!.currentTime;
      gain.gain.setValueAtTime(0, t0); gain.gain.linearRampToValueAtTime(1, t0 + 0.03);
      gain.gain.setValueAtTime(1, t0 + Math.max(0.05, buf.duration - 0.06)); gain.gain.linearRampToValueAtTime(0, t0 + buf.duration);
      src.connect(gain).connect(ctx!.destination);
      current = src; onVerse(i);
      let tick = 0; const at = onWord ? wordStarts(clean(texts[i]), got.pcm, got.rate) : [];
      // Asked of the audio clock each time, so a busy phone skips a word instead of falling behind.
      const words = (from: number) => {
        const now = ctx!.currentTime - t0 - (ctx!.outputLatency || 0); let w = from; while (w + 1 < at.length && at[w + 1] <= now) w++;
        if (w > from || (w === from && at[w] <= now)) onWord!(i, w); const next = at[w] > now ? w : w + 1;
        if (next < at.length) tick = window.setTimeout(() => { if (my === run) words(next); }, Math.max(15, (at[next] - now) * 1000));
      };
      await new Promise<void>((r) => { src.onended = () => r(); src.start(); if (at.length) words(0); });
      clearTimeout(tick);
      if (my !== run) return;
      await new Promise((r) => setTimeout(r, 260));
    }
    if (my === run) { current = null; onEnd(); }
  })();
  return true;
}

export function stopNatural() {
  run++;
  try { current?.stop(); } catch { /* already stopped */ }
  current = null;
}
