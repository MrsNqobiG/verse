// Speech to text (ARC-008, BIB-033): one microphone, shared fairly. The browser's own recogniser does the hearing (free;
// LEGAL_REVIEW: Chrome and Safari may send the sound to Google or Apple to do it, so the consent wording must say so).
// lib/spoken.ts works out what was meant. Two recognisers can't run at once, so voice control steps aside while someone
// dictates and picks up again after; it also ignores the app's own voice reading aloud.
import { appSounding, quiet } from './quiet';
import { bestHeard, commandFor } from './spoken';

type Alt = { transcript: string };
type Result = ArrayLike<Alt> & { isFinal: boolean };
type Heard = { resultIndex: number; results: ArrayLike<Result> };
type SR = { start(): void; stop(): void; abort(): void; continuous: boolean; interimResults: boolean; maxAlternatives: number; lang: string;
  onresult: ((e: Heard) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null };
type SRWindow = { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR };
const Ctor = () => typeof window === 'undefined' ? undefined : (window as unknown as SRWindow).SpeechRecognition ?? (window as unknown as SRWindow).webkitSpeechRecognition;

/** True when this browser can turn speech into text (Chrome, Edge, Safari). */
export const canHear = () => !!Ctor();
/** Verses and commands are in English here, so listen for English, in the person's own accent when the phone has one set. */
export const hearingLang = (langs: readonly string[] = navigator.languages ?? [navigator.language]) => langs.find((l) => /^en(-|$)/i.test(l)) ?? 'en-ZA';

export type Trouble = 'blocked' | 'no-mic' | 'silence' | 'offline' | 'other';
export const TROUBLE: Record<Trouble, string> = {
  blocked: 'The microphone is blocked for this app. Allow it in your browser\'s site settings, then tap the mic again.',
  'no-mic': 'No microphone was found.',
  silence: 'Didn\'t catch that. Tap the mic and try again.',
  offline: 'Listening needs a connection on this phone. You can still type.',
  other: 'Listening stopped. Tap the mic to try again.',
};
const troubleFrom = (e: string): Trouble | null => e === 'aborted' ? null : e === 'not-allowed' || e === 'service-not-allowed' ? 'blocked' : e === 'audio-capture' ? 'no-mic' : e === 'no-speech' ? 'silence' : e === 'network' ? 'offline' : 'other';
const guesses = (r: Result) => Array.from({ length: r.length }, (_, i) => String(r[i].transcript).trim());

/** Said once, by whichever button first opens the microphone, so no way in can skip it (POPIA). */
export const MIC_NOTICE = 'Your browser turns your voice into text, and may do that online.';
function tellOnce() {
  try { if (localStorage.getItem('verse:mic-told') === 'true') return; localStorage.setItem('verse:mic-told', 'true'); } catch { /* storage off: say it every time */ }
  window.dispatchEvent(new CustomEvent('verse-note', { detail: MIC_NOTICE }));
}

/** The reader's own "Before you speak" sheet says the same and more, so it isn't said a second time. */
export const noticeGiven = () => { try { localStorage.setItem('verse:mic-told', 'true'); } catch { /* storage off */ } };

export type Dictation = { onPartial?: (text: string) => void; onText: (text: string) => void; onEnd: (trouble: Trouble | null) => void };
let dictating = false;
/** Listens for one phrase. Shows words as they come, hands back the best reading, and always calls onEnd exactly once. */
export function hearOnce({ onPartial, onText, onEnd }: Dictation): (() => void) | null {
  const C = Ctor(); if (!C || dictating) return null;
  const r = new C(); let partial = '', done = false, over = false, stopped = false, trouble: Trouble | null = null, timer = 0;
  const finish = () => {
    if (over) return; over = true; window.clearTimeout(timer); dictating = false; r.onresult = r.onerror = r.onend = null;
    // Safari can end without ever marking the words final: what was on screen is what was said.
    if (!done && partial) { done = true; onText(bestHeard([partial])); }
    onEnd(done || stopped ? null : trouble ?? 'silence'); resumeVoice();
  };
  const patience = (ms: number) => { window.clearTimeout(timer); timer = window.setTimeout(() => { try { r.stop(); } catch { /* already over */ } window.setTimeout(finish, 900); }, ms); };
  r.continuous = false; r.interimResults = true; r.maxAlternatives = 5; r.lang = hearingLang();
  r.onresult = (e) => {
    if (done) return;
    const parts = Array.from({ length: e.results.length }, (_, i) => e.results[i]), last = parts[parts.length - 1];
    partial = parts.map((p) => String(p[0].transcript).trim()).join(' ').trim();
    if (!parts.every((p) => p.isFinal)) { if (partial) onPartial?.(partial); patience(2200); return; }
    const before = parts.slice(0, -1).map((p) => String(p[0].transcript).trim()).join(' ');
    const said = bestHeard(guesses(last).map((g) => `${before} ${g}`.trim()));
    if (said) { done = true; onText(said); try { r.stop(); } catch { /* already over */ } patience(400); }
  };
  r.onerror = (e) => { trouble = troubleFrom(e.error); };
  r.onend = finish;
  dictating = true; pauseVoice(); tellOnce();
  const go = (again: boolean) => { try { r.start(); patience(9000); } catch { if (again && !over) window.setTimeout(() => go(false), 260); else { trouble = 'other'; finish(); } } }; // voice control may still be letting go of the mic
  go(true);
  return () => { stopped = true; try { r.stop(); } catch { /* already over */ } patience(300); };
}

// ---- Voice control: listens until it is switched off
/** The screen gets first go at what was heard: true if it was meant for something on it (components/VoiceLayer.tsx). */
let onScreen: ((guesses: string[]) => boolean) | null = null;
export const hearFor = (f: typeof onScreen) => { onScreen = f; return () => { if (onScreen === f) onScreen = null; }; };
// Words arrive a moment after they're said, so the end of a reading can still be on its way when the sound has stopped.
let loudAt = 0, watching: ReturnType<typeof setInterval> | undefined;
const ourselves = () => { if (appSounding()) loudAt = Date.now(); return Date.now() - loudAt < 1500; };

type Control = { go: (path: string) => void; onState?: (on: boolean) => void; onTrouble?: (t: Trouble) => void; stopTalking: () => void };
let control: Control | null = null, rec: SR | null = null, retry = 0, fails = 0;
export const voiceActive = () => control !== null;
export const announceVoice = (on: boolean) => window.dispatchEvent(new CustomEvent('verse-voice-state', { detail: on }));

function listen() {
  const C = Ctor(); if (!C || !control || rec || dictating || document.hidden) return;
  const r = new C(), began = Date.now(); let fatal: Trouble | null = null;
  r.continuous = true; r.interimResults = false; r.maxAlternatives = 3; r.lang = hearingLang();
  r.onresult = (e) => {
    for (let i = e.resultIndex; i < e.results.length; i++) {
      if (!e.results[i].isFinal || !control) continue;
      const words = guesses(e.results[i]), heard = words.map(commandFor), c = heard.find((h) => !('say' in h)) ?? heard[0];
      if (!c) continue; fails = 0;
      if ('stop' in c) { control.stopTalking(); quiet('microphone'); loudAt = 0; continue; }
      // That was us: reading aloud, a recording or a video. "Close" still works, or a player that can't be paused would shut voice out.
      if (ourselves() && !words.some((w) => /^\W*close\W*$/i.test(w))) continue;
      if (onScreen?.(words)) continue;
      if ('go' in c) control.go(c.go);
      else if ('sound' in c) window.dispatchEvent(new CustomEvent('verse-voice-sound', { detail: c.sound }));
      else window.dispatchEvent(new CustomEvent('verse-voice', { detail: c.say }));
    }
  };
  r.onerror = (e) => { const t = troubleFrom(e.error); if (t === 'blocked' || t === 'no-mic') fatal = t; };
  r.onend = () => {
    if (rec === r) rec = null; if (!control) return;
    if (fatal) { const c = control; stopVoice(); c.onTrouble?.(fatal); return; }
    // Browsers stop by themselves after a while: start again at once, but ease off if it keeps falling over.
    fails = Date.now() - began > 4000 ? 0 : fails + 1;
    if (fails > 6) { const c = control; stopVoice(); c.onTrouble?.('other'); return; }
    window.clearTimeout(retry); retry = window.setTimeout(listen, Math.min(8000, 250 * 2 ** fails));
  };
  rec = r;
  try { r.start(); } catch { rec = null; window.clearTimeout(retry); retry = window.setTimeout(listen, 600); }
}
const letGo = () => { window.clearTimeout(retry); const r = rec; rec = null; if (r) { r.onend = r.onresult = r.onerror = null; try { r.abort(); } catch { /* already over */ } } };
const pauseVoice = letGo;
const resumeVoice = () => { if (control) { window.clearTimeout(retry); retry = window.setTimeout(listen, 350); } };
/** For something else that listens for a while (Listen for verses): voice control waits until the mic is given back. Null if it is in use. */
export function borrowMic(): (() => void) | null {
  if (dictating) return null; dictating = true; pauseVoice(); tellOnce(); let back = false;
  return () => { if (back) return; back = true; dictating = false; resumeVoice(); };
}
const onHide = () => { if (document.hidden) letGo(); else resumeVoice(); };
/** Switches voice control on. False if this browser can't listen. */
export function startVoice(c: Control): boolean {
  if (!canHear()) return false;
  tellOnce(); letGo(); control = c; fails = 0; clearInterval(watching); watching = setInterval(ourselves, 400); document.addEventListener('visibilitychange', onHide); listen(); c.onState?.(true);
  return true;
}
export function stopVoice() { const c = control; control = null; clearInterval(watching); letGo(); document.removeEventListener('visibilitychange', onHide); c?.onState?.(false); }
