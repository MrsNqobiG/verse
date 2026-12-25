import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { silences, wordAt, wordStarts, wordsIn } from './spokenWords';

/** Sound made of tones and silences: [seconds, loud?]. */
const sound = (rate: number, ...parts: [number, boolean][]) => Float32Array.from(parts.flatMap(([s, on]) => Array.from({ length: Math.round(s * rate) }, (_, i) => (on ? 0.3 * Math.sin(i / 3) : 0))));
describe('the word being read (BIB-013)', () => {
  it('counts words the same way in the voice and on the page', () => {
    expect(wordsIn('¶ In the\nbeginning,  God').map((w) => w.word)).toEqual(['In', 'the', 'beginning,', 'God']);
    const t = 'For God so loved'; expect([0, 3, 4, 7, 11, 99].map((i) => wordAt(t, i))).toEqual([0, 0, 1, 1, 3, 3]); expect(wordAt('  a', 0)).toBe(-1);
  });
  it('pins each pause to its punctuation, however uneven the reading', () => {
    // "Jesus wept," drawn out, then six quick words in one.
    const at = wordStarts('Jesus wept, and then they all went home', sound(8000, [0.2, false], [1.4, true], [0.5, false], [1, true], [0.3, false]), 8000);
    expect(at).toHaveLength(8); expect(at[0]).toBeCloseTo(0.2, 1); expect(at[2]).toBeCloseTo(2.1, 1); expect(at[7]).toBeLessThan(3.1); for (let i = 1; i < at.length; i++) expect(at[i]).toBeGreaterThan(at[i - 1]);
  });
  it('is not thrown by a breath with no punctuation, a stop with no pause, or no sound at all', () => {
    const breath = wordStarts('one two three four', sound(8000, [1, true], [0.4, false], [1, true]), 8000); expect(breath).toHaveLength(4); expect(breath[3]).toBeLessThan(2.4);
    expect(wordStarts('one, two, three', sound(8000, [1.5, true]), 8000)).toHaveLength(3);
    expect(wordStarts('one two', new Float32Array(8000), 8000)).toEqual([0, expect.closeTo(0.5, 1)]); expect(wordStarts('', new Float32Array(10), 8000)).toEqual([]);
  });
  it('follows a real recording of Heart', () => {
    const b = fs.readFileSync('public/audio/ps46-10-af_heart.wav'), pcm = new Float32Array(b.buffer.slice(b.byteOffset + 44, b.byteOffset + b.length)), text = 'Be still, and know that I am God. Psalm 46, verse 10.'; // as scripts/render-voice.mjs had her say it
    const at = wordStarts(text, pcm, 24000), { from, gaps } = silences(pcm, 24000);
    expect(gaps).toHaveLength(1); expect(at[0]).toBeCloseTo(from, 2); expect(at[wordsIn(text).findIndex((w) => w.word === 'Psalm')]).toBeCloseTo(gaps[0][1], 2);
  });
});
