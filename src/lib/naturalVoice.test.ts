import { afterEach, describe, expect, it, vi } from 'vitest';
import { speakNatural, stopNatural } from './naturalVoice';

// Heart with a hand-driven sound card: time moves when the test moves it.
describe('Heart and her words keep one clock (BIB-013)', () => {
  afterEach(() => { stopNatural(); vi.useRealTimers(); vi.unstubAllGlobals(); });
  it('starts the sound, its fades and the words together, and waits for the last word to be heard', async () => {
    vi.useFakeTimers(); const began = Date.now(), now = () => (Date.now() - began) / 1000, late = 0.5, rate = 1000;
    const kept: Record<string, string> = { 'verse:voice-natural': 'true', 'verse:voice-ready': 'true' };
    vi.stubGlobal('localStorage', { getItem: (k: string) => kept[k] ?? null, setItem() {} });
    // Two seconds of steady sound for each verse, so four words fall half a second apart.
    vi.stubGlobal('Worker', class { onmessage?: (e: unknown) => void; postMessage(m: { id: number }) { queueMicrotask(() => this.onmessage?.({ data: { type: 'audio', id: m.id, pcm: new Float32Array(2 * rate).fill(0.3), rate } })); } });
    const starts: number[] = [], fades: number[] = [], log: [string, number][] = [];
    vi.stubGlobal('AudioContext', class {
      get currentTime() { return now(); } outputLatency = late; destination = {}; resume = async () => {};
      createBuffer = (_: number, n: number, r: number) => ({ duration: n / r, copyToChannel() {} });
      createGain = () => { let first = true; return { gain: { setValueAtTime: (_: number, t: number) => { if (first) fades.push(t); first = false; }, linearRampToValueAtTime() {} }, connect: () => ({}) }; };
      createBufferSource = () => { const src = { buffer: { duration: 0 }, onended: () => {}, connect: (to: unknown) => to, stop() {}, start: (at?: number) => { starts.push(at ?? -1); setTimeout(() => src.onended(), ((at ?? now()) - now() + 2) * 1000); } }; return src; };
    });
    expect(speakNatural(['one two three four', 'five'], 0, 0.86, (i) => log.push([`verse ${i}`, now()]), () => log.push(['end', now()]), (i, w) => log.push([`word ${i}.${w}`, now()]))).toBe(true);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(starts).toEqual(fades); expect(starts[0]).toBeGreaterThan(0);
    const at = (what: string) => log.find(([x]) => x === what)![1];
    [0, 1, 2, 3].forEach((w) => expect(at(`word 0.${w}`)).toBeCloseTo(starts[0] + late + w * 0.5, 1));
    expect(at('verse 1')).toBeGreaterThanOrEqual(starts[0] + 2 + late); // the first verse has been heard to its end
    expect(at('end')).toBeGreaterThan(at('word 1.0'));
  });
});
