// One podcast player for the whole app (MED-030). It outlives the screen that started it, so an episode carries on
// while you read or pray, and with the phone locked. Audio comes straight from the publisher, only after a tap.
import { useSyncExternalStore } from 'react';
import { stopSpeaking } from '../a11y';
import { onQuiet, quiet } from '../quiet';
import { addLast, keepPlace, keyOf, move, next, playNow, read, remove, type Item, type Listening } from './podQueue';

/** Not backed up, and cleared when the person signs out (see GUESTS in sync.ts): what you listen to stays on this phone. */
export const LISTENING_KEY = 'pod-listening';
export type State = Listening & { status: 'idle' | 'loading' | 'playing' | 'paused' | 'failed'; t: number; d: number; sleep: number | 'end' };
type Out = { get(): string | null; set(s: string): void };
const SAVE_EVERY = 30;

export function createPlayer(make: () => HTMLAudioElement, store: Out, clockNow: () => number = Date.now) {
  let s: State = { ...read(store.get()), status: 'idle', t: 0, d: 0, sleep: 0 };
  let el: HTMLAudioElement | null = null; // made when something first plays, then used for everything
  let loaded = '', savedAt = 0, goTo = 0, sleepTimer: ReturnType<typeof setTimeout> | undefined;
  const heard = new Set<() => void>();
  const set = (p: Partial<State>) => { s = { ...s, ...p }; heard.forEach((f) => f()); };
  const save = () => { const { now, queue, at, rate } = s; store.set(JSON.stringify({ now, queue, at, rate })); };
  const change = (l: Listening) => { set(l); save(); };
  const place = () => { savedAt = clockNow(); if (el && s.now && loaded === keyOf(s.now) && el.currentTime > 0) change(keepPlace(s, loaded, el.currentTime, s.d)); };
  /** Move within what's loaded. Before the episode's details arrive, only remember where to begin. */
  const jump = (t: number) => { if (el) { if (el.onloadedmetadata) goTo = t; else el.currentTime = t; } };
  const start = (from?: number) => {
    const it = s.now; if (!it) return;
    const key = keyOf(it), audio = el ??= wire(make());
    quiet('podcast'); stopSpeaking();
    if (loaded !== key || s.status === 'failed') {
      // The same element every time: phones refuse sound from a new one that wasn't started by a tap.
      loaded = key; audio.src = it.ep.audio;
      const t = from ?? s.at[key]?.t ?? 0;
      set({ t, d: s.at[key]?.d || it.ep.seconds });
      goTo = t; audio.onloadedmetadata = () => { audio.onloadedmetadata = null; if (goTo) audio.currentTime = goTo; };
    } else if (from !== undefined) { jump(from); set({ t: from }); }
    audio.defaultPlaybackRate = audio.playbackRate = s.rate;
    set({ status: 'loading' });
    // Refused (no tap) or stopped again before it began: it is simply paused. A real failure comes through onerror.
    audio.play().catch(() => { if (loaded === key && s.status === 'loading') set({ status: 'paused' }); });
  };
  const halt = () => { el?.pause(); loaded = ''; el?.removeAttribute('src'); };
  const advance = (finished: boolean) => {
    const stopHere = finished && s.sleep === 'end';
    if (!finished) place();
    change(next(s, finished)); loaded = '';
    if (stopHere) set({ sleep: 0 });
    if (s.now && !stopHere) start();
    else { el?.pause(); set({ status: s.now ? 'paused' : 'idle', t: s.now ? s.at[keyOf(s.now)]?.t ?? 0 : 0, d: s.now ? s.at[keyOf(s.now)]?.d || s.now.ep.seconds : 0 }); }
  };
  const wire = (audio: HTMLAudioElement) => {
    audio.preload = 'none';
    audio.onplaying = () => set({ status: 'playing' });
    audio.onwaiting = () => { if (!audio.paused) set({ status: 'loading' }); };
    audio.onpause = () => { if (audio.ended || !loaded || s.status === 'failed') return; place(); set({ status: 'paused' }); };
    audio.onended = () => advance(true);
    audio.onerror = () => { if (loaded) { place(); set({ status: 'failed' }); } }; // the signal may have gone mid-episode
    audio.ondurationchange = () => { if (Number.isFinite(audio.duration) && audio.duration > 0) set({ d: audio.duration }); };
    audio.ontimeupdate = () => {
      if (audio.onloadedmetadata) return; // still on its way to where you stopped
      const t = Math.floor(audio.currentTime);
      if (t !== s.t) set({ t });
      if (clockNow() - savedAt > SAVE_EVERY * 1000) place();
    };
    return audio;
  };
  const pause = () => el?.pause();
  const seek = (t: number) => { const to = Math.max(0, s.d ? Math.min(t, s.d - 1) : t); if (el && s.now && loaded === keyOf(s.now)) { jump(to); set({ t: to }); } else start(to); };
  return {
    get: () => s,
    subscribe: (f: () => void) => { heard.add(f); return () => { heard.delete(f); }; },
    /** Play an episode, from where you stopped unless a moment is given. */
    play: (item: Item, from?: number) => { if (s.now && keyOf(s.now) !== keyOf(item)) place(); change(playNow(s, item)); start(from); },
    toggle: () => { if (s.status === 'playing' || s.status === 'loading') pause(); else start(); },
    pause, seek, resume: () => start(),
    skip: (by: number) => seek(s.t + by),
    next: () => advance(false),
    add: (item: Item) => change(addLast(s, item)),
    remove: (key: string) => change(remove(s, key)),
    move: (key: string, by: -1 | 1) => change(move(s, key, by)),
    rate: (rate: number) => { if (el) el.defaultPlaybackRate = el.playbackRate = rate; change({ ...s, rate }); },
    sleep: (m: number | 'end') => {
      clearTimeout(sleepTimer); set({ sleep: m });
      if (typeof m === 'number' && m) sleepTimer = setTimeout(() => { set({ sleep: 0 }); pause(); }, m * 60_000);
    },
    /** Put the player away. The episode and its place are kept. */
    close: () => { place(); clearTimeout(sleepTimer); halt(); set({ status: 'idle', sleep: 0 }); },
    save: place,
    /** Storage changed underneath: a sign-out or an erase. Stop, and forget what was playing. */
    reload: () => { clearTimeout(sleepTimer); halt(); set({ ...read(store.get()), status: 'idle', t: 0, d: 0, sleep: 0 }); },
  };
}
export type PodPlayer = ReturnType<typeof createPlayer>;

/** Lock-screen and headset controls, where the phone has them. */
function lockScreen(p: PodPlayer) {
  const ms = navigator.mediaSession; if (!ms) return;
  const on = (a: MediaSessionAction, f: MediaSessionActionHandler) => { try { ms.setActionHandler(a, f); } catch { /* not on this phone */ } };
  let shown = '', active = false;
  p.subscribe(() => {
    const s = p.get();
    if (s.status === 'idle' || !s.now) { if (active) { active = false; shown = ''; ms.metadata = null; ms.playbackState = 'none'; for (const a of ['play', 'pause', 'seekbackward', 'seekforward', 'seekto', 'nexttrack'] as const) try { ms.setActionHandler(a, null); } catch { /* not on this phone */ } } return; }
    if (!active) {
      active = true;
      on('play', p.resume); on('pause', p.pause);
      on('seekbackward', (d) => p.skip(-(d.seekOffset ?? 15))); on('seekforward', (d) => p.skip(d.seekOffset ?? 30));
      on('seekto', (d) => { if (d.seekTime != null) p.seek(d.seekTime); }); on('nexttrack', p.next);
    }
    const key = keyOf(s.now);
    if (key !== shown) { shown = key; ms.metadata = new MediaMetadata({ title: s.now.ep.title, artist: s.now.show.title, artwork: s.now.show.image ? [{ src: s.now.show.image }] : [] }); }
    ms.playbackState = s.status === 'paused' || s.status === 'failed' ? 'paused' : 'playing';
    if (s.d > 0 && s.t <= s.d) try { ms.setPositionState({ duration: s.d, position: s.t, playbackRate: s.rate }); } catch { /* not on this phone */ }
  });
}

let one: PodPlayer | null = null;
export function podPlayer(): PodPlayer {
  if (one) return one;
  const full = 'verse:' + LISTENING_KEY;
  let ours = false;
  const p = one = createPlayer(() => new Audio(), {
    get: () => { try { return localStorage.getItem(full); } catch { return null; } },
    set: (v) => { ours = true; try { localStorage.setItem(full, v); } catch { /* no room: it still plays, and is forgotten when the app closes */ } finally { ours = false; } },
  });
  onQuiet('podcast', p.pause);
  window.addEventListener('verse-voice-state', (e) => { if ((e as CustomEvent<boolean>).detail) p.pause(); }); // the microphone would hear it
  window.addEventListener('verse-store', (e) => { const k = (e as CustomEvent).detail; if (!ours && (k === LISTENING_KEY || k === '*')) p.reload(); });
  // Signed out or erased in another tab: this one must not write the old list back.
  window.addEventListener('storage', (e) => { if (e.key === null || (e.key === full && e.newValue === null)) p.reload(); });
  window.addEventListener('pagehide', p.save);
  document.addEventListener('visibilitychange', () => { if (document.hidden) p.save(); });
  lockScreen(p);
  return p;
}
export const usePod = (): State => useSyncExternalStore((f) => podPlayer().subscribe(f), () => podPlayer().get());
