import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Minimal Web Audio stand-in: records started oscillators.
const started: number[] = [];
class FakeParam { value = 0; setValueAtTime() { return this; } linearRampToValueAtTime() { return this; } exponentialRampToValueAtTime() { return this; } }
class FakeNode { connect() { return this; } }
class FakeOsc extends FakeNode { type = 'sine'; frequency = new FakeParam(); start(t: number) { started.push(t); } stop() {} }
class FakeGain extends FakeNode { gain = new FakeParam(); }
class FakeCtx { currentTime = 0; state = 'running'; destination = new FakeNode(); createOscillator() { return new FakeOsc(); } createGain() { return new FakeGain(); } resume() { return Promise.resolve(); } }

const store = new Map<string, string>();
(globalThis as any).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), clear: () => store.clear() };
(globalThis as any).window = { dispatchEvent: () => true };
(globalThis as any).CustomEvent ??= class { constructor(public type: string, public init?: unknown) {} };

async function load() {
  vi.resetModules();
  return import('./sound');
}

describe('sound engine', () => {
  beforeEach(() => {
    started.length = 0;
    localStorage.clear();
    (globalThis as any).AudioContext = FakeCtx;
    (globalThis as any).speechSynthesis = { speaking: false };
    vi.useFakeTimers();
  });
  afterEach(() => { vi.useRealTimers(); delete (globalThis as any).AudioContext; });

  it('achievement is a rising run of at least four notes', async () => {
    const { SOUNDS } = await load();
    const a = SOUNDS.achievement;
    expect(a.length).toBeGreaterThanOrEqual(4);
    for (let i = 1; i < a.length; i++) expect(a[i].t).toBeGreaterThanOrEqual(a[i - 1].t);
    expect(Math.max(...a.map((n) => n.f))).toBeGreaterThan(a[0].f);
  });

  it('plays when on, and not when off', async () => {
    const s = await load();
    expect(s.play('tap')).toBe(true);
    expect(started.length).toBeGreaterThan(0);
    s.setSoundPrefs({ on: false, volume: 0.5 });
    vi.advanceTimersByTime(100);
    expect(s.play('tap')).toBe(false);
  });

  it('stays quiet while the read-aloud voice is speaking', async () => {
    const s = await load();
    (globalThis as any).speechSynthesis.speaking = true;
    expect(s.play('success')).toBe(false);
  });

  it('drops the same sound repeated within 40 ms', async () => {
    const s = await load();
    expect(s.play('tap')).toBe(true);
    expect(s.play('tap')).toBe(false);
    vi.advanceTimersByTime(50);
    expect(s.play('tap')).toBe(true);
  });

  it('clamps stored volume to 0–1', async () => {
    const s = await load();
    s.setSoundPrefs({ on: true, volume: 7 });
    expect(s.getSoundPrefs().volume).toBe(1);
    s.setSoundPrefs({ on: true, volume: -2 });
    expect(s.getSoundPrefs().volume).toBe(0);
  });

  it('returns false without throwing when Web Audio is unavailable', async () => {
    delete (globalThis as any).AudioContext;
    const s = await load();
    expect(() => s.play('tap')).not.toThrow();
    expect(s.play('nav')).toBe(false);
  });
});
