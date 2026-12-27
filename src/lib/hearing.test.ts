import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hearFor, hearingLang, hearOnce, MIC_NOTICE, startVoice, stopVoice, voiceActive } from './hearing';
import { sounds } from './quiet';

// A stand-in for the browser's recogniser: the test says what it hears.
class Fake { static all: Fake[] = []; static live = 0; on = false; onresult: any; onerror: any; onend: any; constructor() { Fake.all.push(this); }
  start() { if (Fake.live) throw new Error('InvalidStateError'); this.on = true; Fake.live++; } stop() { this.end(); } abort() { this.end(); }
  end() { if (!this.on) return; this.on = false; Fake.live--; this.onend?.(); }
  hear(final: boolean, ...alts: string[]) { const r = Object.assign(alts.map((transcript) => ({ transcript })), { isFinal: final }); this.onresult?.({ resultIndex: 0, results: [r] }); }
  fail(error: string) { this.onerror?.({ error }); this.end(); } }
const last = () => Fake.all[Fake.all.length - 1];
beforeEach(() => {
  vi.useFakeTimers(); Fake.all = []; Fake.live = 0;
  // Just enough browser for the code under test; timers go to the fake clock.
  vi.stubGlobal('window', Object.assign(new EventTarget(), { webkitSpeechRecognition: Fake, setTimeout: (f: () => void, ms: number) => setTimeout(f, ms), clearTimeout: (id: number) => clearTimeout(id) }));
  vi.stubGlobal('document', Object.assign(new EventTarget(), { hidden: false }));
  vi.stubGlobal('navigator', { language: 'en-ZA', languages: ['en-ZA'] });
});
afterEach(() => { stopVoice(); vi.runOnlyPendingTimers(); vi.useRealTimers(); vi.unstubAllGlobals(); });
const dictate = () => { const log: string[] = []; const stop = hearOnce({ onPartial: (t) => log.push(`~${t}`), onText: (t) => log.push(t), onEnd: (t) => log.push(`end ${t}`) }); return { log, stop }; };

describe('dictation (BIB-033)', () => {
  it('shows words as they come, then the best reading, and ends once', () => {
    const { log } = dictate(); last().hear(false, 'john three'); last().hear(true, 'john tree 16 a', 'John 3 16'); vi.runAllTimers();
    expect(log).toEqual(['~john three', 'John 3:16', 'end null']);
  });
  it('keeps what was said when the phone never marks it final', () => { const { log } = dictate(); last().hear(false, 'peace be still'); last().end(); expect(log).toEqual(['~peace be still', 'peace be still', 'end null']); });
  it.each([['not-allowed', 'blocked'], ['audio-capture', 'no-mic'], ['no-speech', 'silence'], ['network', 'offline']])('says why it stopped: %s', (e, t) => { const { log } = dictate(); last().fail(e); vi.runAllTimers(); expect(log).toEqual([`end ${t}`]); });
  it('gives up politely when nobody speaks, and stays quiet when you stop it yourself', () => {
    const a = dictate(); vi.advanceTimersByTime(12_000); expect(a.log).toEqual(['end silence']);
    const b = dictate(); b.stop!(); vi.runAllTimers(); expect(b.log).toEqual(['end null']);
  });
  it('listens in English, in the accent the person has set', () => { expect(hearingLang(['zu-ZA', 'en-GB'])).toBe('en-GB'); expect(hearingLang(['pt-BR'])).toBe('en-ZA'); });
});
describe('the microphone notice (POPIA)', () => {
  const ways: [string, () => unknown][] = [['dictation', () => dictate().stop!()], ['voice control', () => { startVoice({ go: vi.fn(), stopTalking: vi.fn() }); stopVoice(); }]];
  it.each(ways)('is given once, first time in, by %s', (_, open) => {
    const kept = new Map<string, string>(), said: string[] = [];
    vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v) });
    window.addEventListener('verse-note', (e) => said.push((e as CustomEvent<string>).detail));
    open(); vi.runAllTimers(); open();
    expect(said).toEqual([MIC_NOTICE]);
  });
});
describe('voice control (ACC-003)', () => {
  it('really lets go of the microphone when it is switched off', () => { startVoice({ go: vi.fn(), stopTalking: vi.fn() }); expect(Fake.live).toBe(1); stopVoice(); vi.advanceTimersByTime(20_000); expect(Fake.live).toBe(0); expect(voiceActive()).toBe(false); });
  const on = () => { const go = vi.fn(), trouble = vi.fn(), state = vi.fn(); startVoice({ go, onTrouble: trouble, onState: state, stopTalking: vi.fn() }); return { go, trouble, state }; };
  it('switches off and says so when the microphone is blocked, instead of trying for ever', () => {
    const v = on(); last().fail('not-allowed'); vi.advanceTimersByTime(60_000);
    expect(v.trouble).toHaveBeenCalledWith('blocked'); expect(voiceActive()).toBe(false); expect(v.state).toHaveBeenLastCalledWith(false); expect(Fake.all).toHaveLength(1);
  });
  it('keeps listening when the browser stops by itself', () => { const v = on(); vi.advanceTimersByTime(60_000); last().end(); vi.advanceTimersByTime(500); expect(Fake.all).toHaveLength(2); last().hear(true, 'open bible'); expect(v.go).toHaveBeenCalledWith('/bible'); });
  it('asks the screen first, and moves on only when it was not for the screen', () => {
    const asked: string[][] = []; let mine = true; const off = hearFor((g) => { asked.push(g); return mine; });
    const v = on(); last().hear(true, 'study', 'steady'); expect(asked).toEqual([['study', 'steady']]); expect(v.go).not.toHaveBeenCalled();
    mine = false; last().hear(true, 'study'); expect(v.go).toHaveBeenCalledWith('/study'); off();
  });
  it('never takes the app for a person: only "stop" is heard while a recording or video plays, and just after', () => {
    const film = sounds('test', { paused: false as boolean }), asked = vi.fn(() => false), off = hearFor(asked), hushed: string[] = [];
    window.addEventListener('verse-quiet', (e) => hushed.push((e as CustomEvent<string>).detail));
    const v = on(); vi.advanceTimersByTime(500); last().hear(true, 'go to study'); expect(asked).not.toHaveBeenCalled(); expect(v.go).not.toHaveBeenCalled();
    last().hear(true, 'Close.'); expect(asked).toHaveBeenCalledTimes(1);
    film.paused = true; last().hear(true, 'go to study'); expect(v.go).not.toHaveBeenCalled(); // the tail of what was playing
    vi.advanceTimersByTime(2000); last().hear(true, 'go to study'); expect(v.go).toHaveBeenCalledTimes(1);
    film.paused = false; last().hear(true, 'stop'); expect(hushed).toContain('microphone'); film.paused = true;
    last().hear(true, 'go to bible'); expect(v.go).toHaveBeenLastCalledWith('/bible'); off(); // stopping it by voice leaves no wait
  });
  it('steps aside for dictation and comes back after', () => {
    on(); const { log } = dictate(); expect(Fake.live).toBe(1); last().hear(true, 'Psalm 23'); vi.advanceTimersByTime(3000);
    expect(log).toEqual(['Psalms 23', 'end null']); expect(Fake.live).toBe(1); expect(voiceActive()).toBe(true);
  });
});
