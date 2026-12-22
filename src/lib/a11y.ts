import { speakNatural, stopNatural } from './naturalVoice';
// Two-input / two-output layer (brief §11): read-aloud (OS TTS), voice commands (OS speech recognition), eye-dwell select.
// Read-aloud voice: prefer the phone's natural (neural) English voices over the default robotic one,
// at an unhurried pace. Ranked by name hints the major platforms use for their best voices.
const GOOD = [/natural/i, /neural/i, /premium/i, /enhanced/i, /siri/i, /google uk english female/i, /google us english/i, /samantha|ava|zoe|serena|allison|aria|jenny|sonia|libby|emma/i];
export function bestVoice(voices: SpeechSynthesisVoice[] = typeof speechSynthesis === 'undefined' ? [] : speechSynthesis.getVoices()): SpeechSynthesisVoice | null {
  const en = voices.filter((v) => /^en(-|_|$)/i.test(v.lang));
  if (!en.length) return null;
  const rank = (v: SpeechSynthesisVoice) => { const i = GOOD.findIndex((r) => r.test(v.name)); return (i < 0 ? 99 : i) + (v.localService ? 0 : 0.5) - (/compact|eloquence|espeak|robot/i.test(v.name) ? -200 : 0); };
  return [...en].sort((a, b) => rank(a) - rank(b))[0];
}
/** Speak calmly: sentence by sentence with short pauses, a slightly lower pitch and a slower rate. */
export function speak(text: string, onEnd?: () => void) {
  stopNatural();
  const sentences = text.replace(/\s+/g, ' ').match(/[^.!?;:]+[.!?;:]*\s*/g) ?? [text];
  if (speakNatural(sentences, 0, listenRate(), () => {}, () => onEnd?.())) return true;
  if (!('speechSynthesis' in window)) return false;
  speechSynthesis.cancel();
  const voice = bestVoice();
  const parts = text.replace(/\s+/g, ' ').match(/[^.!?;:]+[.!?;:]*\s*/g) ?? [text];
  parts.forEach((t, i) => {
    const u = new SpeechSynthesisUtterance(t.trim());
    if (voice) { u.voice = voice; u.lang = voice.lang; }
    u.rate = listenRate(); u.pitch = 0.94; u.volume = 1;
    if (i === parts.length - 1) u.onend = () => onEnd?.();
    speechSynthesis.speak(u);
  });
  return true;
}
// Some browsers load voices late; touching the list early makes the first Listen use the good voice.
if (typeof speechSynthesis !== 'undefined') { speechSynthesis.getVoices(); speechSynthesis.addEventListener?.('voiceschanged', () => speechSynthesis.getVoices()); }
export const stopSpeaking = () => { stopNatural(); if ('speechSynthesis' in window) speechSynthesis.cancel(); };

let dwellOff: (() => void) | null = null;
/** Look (hover/gaze cursor) at any control for --dwell-ms to activate it. Works with OS eye-tracking pointers. */
export function setDwell(on: boolean, ms = 900) {
  dwellOff?.(); dwellOff = null;
  document.documentElement.dataset.dwell = String(on);
  if (!on) return;
  let t = 0, el: HTMLElement | null = null;
  const over = (e: PointerEvent) => {
    const target = (e.target as HTMLElement).closest<HTMLElement>('button,a,[role=tab],[role=radio],input');
    if (target === el) return;
    el?.classList.remove('dwelling'); clearTimeout(t); el = target;
    if (!el) return;
    el.classList.add('dwelling');
    t = window.setTimeout(() => { el?.classList.remove('dwelling'); if (el instanceof HTMLInputElement) el.focus(); else el?.click(); el = null; }, ms);
  };
  document.addEventListener('pointerover', over);
  dwellOff = () => { document.removeEventListener('pointerover', over); clearTimeout(t); };
}

type SR = { start(): void; stop(): void; continuous: boolean; lang: string; onresult: (e: any) => void; onend: () => void };
let rec: SR | null = null;
/** Whether voice control is listening right now, and a way to tell every screen when that changes. */
export const voiceActive = () => rec !== null;
export const announceVoice = (on: boolean) => window.dispatchEvent(new CustomEvent('verse-voice-state', { detail: on }));
/** Continuous voice commands. Phrases are matched loosely; anything else is dispatched as a "verse-voice" event screens can use. */
export function setVoice(on: boolean, go: (path: string) => void, onState?: (on: boolean) => void) {
  const Ctor = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  if (!on) { rec?.stop(); rec = null; onState?.(false); return true; }
  if (!Ctor) return false;
  rec = new Ctor() as SR;
  rec.continuous = true; rec.lang = navigator.language || 'en-ZA';
  rec.onresult = (e) => {
    const said = String(e.results[e.results.length - 1][0].transcript).toLowerCase().trim();
    const nav: [RegExp, string][] = [[/\btoday|home\b/, '/today'], [/\bbible\b/, '/bible'], [/\bstudy\b/, '/study'], [/\bcontent|watch|music\b/, '/content'], [/\bplay|games?\b/, '/connect/play'], [/\bconnect|prayer\b/, '/connect']];
    const hit = nav.find(([r]) => r.test(said) && /^(open|go to|show)?\s*\w+$/.test(said.replace(/^(open|go to|show)\s+/, '')));
    if (/\bsounds? (on|off)\b/.test(said)) window.dispatchEvent(new CustomEvent('verse-voice-sound', { detail: /on\b/.test(said) }));
    else if (hit) go(hit[1]); else window.dispatchEvent(new CustomEvent('verse-voice', { detail: said }));
  };
  rec.onend = () => { if (rec) try { rec.start(); } catch { /* already running */ } };
  rec.start(); onState?.(true);
  return true;
}

/** Listening pace chosen in the reader (0.7 to 1.3). The calm default is 0.86. */
export const listenRate = () => { const r = Number(JSON.parse(localStorage.getItem('verse:listen-rate') ?? '0.86')); return r >= 0.6 && r <= 1.4 ? r : 0.86; };
/** A voice on this phone for another language. An English voice reading Setswana helps nobody, so there is no stand-in. */
export const voiceFor = (lang: string, voices: SpeechSynthesisVoice[] = typeof speechSynthesis === 'undefined' ? [] : speechSynthesis.getVoices()) => voices.filter((v) => v.lang.toLowerCase().split(/[-_]/)[0] === lang).sort((a, b) => Number(b.localService) - Number(a.localService))[0] ?? null;
/** Read verses one at a time from `start`, reporting which verse is being read so the reader can highlight it. */
export function speakVerses(texts: string[], start: number, onVerse: (i: number) => void, onEnd: () => void, lang = 'en') {
  stopNatural();
  const english = lang === 'en';
  if (english && speakNatural(texts, start, listenRate(), onVerse, onEnd)) return true;
  if (!('speechSynthesis' in window)) return false;
  speechSynthesis.cancel();
  const voice = english ? bestVoice() : voiceFor(lang); if (!english && !voice) return false; const rate = listenRate();
  texts.slice(start).forEach((t, k) => {
    const u = new SpeechSynthesisUtterance(t.replace(/\s+/g, ' ').trim());
    if (voice) { u.voice = voice; u.lang = voice.lang; }
    u.rate = rate; u.pitch = 0.94;
    u.onstart = () => onVerse(start + k);
    if (start + k === texts.length - 1) u.onend = () => onEnd();
    speechSynthesis.speak(u);
  });
  return true;
}

/** True when this browser can turn speech into text (Chrome, Edge, Safari). */
export const canHear = () => typeof window !== 'undefined' && !!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
/** Listen for one phrase and hand back what was said. Returns a stop function, or null if unsupported. */
export function hearOnce(onText: (said: string) => void, onEnd: () => void): (() => void) | null {
  const Ctor = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  if (!Ctor) return null;
  const r = new Ctor() as SR & { interimResults: boolean; onerror: () => void };
  r.continuous = false; r.interimResults = false; r.lang = navigator.language || 'en-ZA';
  r.onresult = (e) => onText(String(e.results[0][0].transcript).trim());
  r.onerror = () => onEnd(); r.onend = onEnd;
  try { r.start(); } catch { onEnd(); return null; }
  return () => r.stop();
}
