import fs from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearWord, followWords, paintWord, silences, wordAt, wordRange, wordStarts, wordsIn } from './spokenWords';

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
    // Psalm 46:10 in the King James Version, public domain.
    const b = fs.readFileSync('public/audio/ps46-10-af_heart.wav'), pcm = new Float32Array(b.buffer.slice(b.byteOffset + 44, b.byteOffset + b.length)), text = 'Be still, and know that I am God. Psalm 46, verse 10.'; // as scripts/render-voice.mjs had her say it
    const at = wordStarts(text, pcm, 24000), { from, gaps } = silences(pcm, 24000);
    expect(gaps).toHaveLength(1); expect(at[0]).toBeCloseTo(from, 2); expect(at[wordsIn(text).findIndex((w) => w.word === 'Psalm')]).toBeCloseTo(gaps[0][1], 2);
  });
});

describe('keeping time with the voice (BIB-013)', () => {
  afterEach(() => { vi.useRealTimers(); });
  const clock = (late = 0) => { vi.useFakeTimers(); const began = Date.now(); return () => (Date.now() - began) / 1000 - late; };
  it('says each word as it is heard, and the last one even when the sound runs late', () => {
    const said: [number, number][] = [], heard = clock(0.3), began = Date.now(); followWords([0, 0.4, 0.8], heard, (w) => said.push([w, Date.now() - began]));
    vi.advanceTimersByTime(1000); expect(said.map(([w]) => w)).toEqual([0, 1]); vi.advanceTimersByTime(150);
    expect(said.map(([w]) => w)).toEqual([0, 1, 2]); said.forEach(([w, ms]) => expect(Math.abs(ms - (300 + w * 400))).toBeLessThan(20));
  });
  it('skips ahead after a hold-up instead of falling behind', () => { vi.useFakeTimers(); const said: number[] = []; let now = 0; followWords([0, 0.1, 0.2, 0.3, 5], () => now, (w) => said.push(w)); now = 0.35; vi.advanceTimersByTime(100); expect(said).toEqual([0, 3]); });
  it('stops when told, and does nothing without words', () => { const said: number[] = [], stop = followWords([0, 0.4], clock(), (w) => said.push(w)); stop(); vi.advanceTimersByTime(2000); expect(said).toEqual([0]); followWords([], () => 0, () => said.push(9)); expect(said).toEqual([0]); });
});

describe('marking the word on the page (BIB-013)', () => {
  afterEach(() => { vi.unstubAllGlobals(); });
  /** Just enough of a page: an element's text, in the pieces that red letters and line breaks cut it into. */
  const page = (...parts: string[]) => {
    const nodes = parts.map((data) => ({ data }));
    vi.stubGlobal('NodeFilter', { SHOW_TEXT: 4 });
    vi.stubGlobal('document', {
      createTreeWalker: (el: { nodes: typeof nodes }) => { let i = -1; return { nextNode: () => ++i < el.nodes.length, get currentNode() { return el.nodes[i]; } }; },
      createRange: () => { const r = { from: [0, 0], to: [0, 0], setStart: (n: (typeof nodes)[number], at: number) => { r.from = [nodes.indexOf(n), at]; }, setEnd: (n: (typeof nodes)[number], at: number) => { r.to = [nodes.indexOf(n), at]; } }; return r; },
    });
    return { nodes } as unknown as Node;
  };
  const highlighter = () => { const marks = new Map<string, unknown>(); vi.stubGlobal('CSS', { highlights: marks }); vi.stubGlobal('Highlight', class { constructor(public range: unknown) {} }); return marks; };
  it('finds a word across the pieces a verse is in', () => {
    const el = page('one two ', 'three', 'four five');
    expect(wordRange(el, 1)).toMatchObject({ from: [0, 4], to: [0, 7] }); expect(wordRange(el, 2)).toMatchObject({ from: [1, 0], to: [2, 4] }); expect(wordRange(el, 3)).toMatchObject({ from: [2, 5], to: [2, 9] });
  });
  it('has nothing to mark for a word that is not there', () => { expect(wordRange(page('one two'), 2)).toBeNull(); expect(wordRange(page('one two'), -1)).toBeNull(); expect(wordRange(page(), 0)).toBeNull(); });
  it('marks one word at a time, and clears', () => {
    const marks = highlighter(), el = page('one two'); paintWord(el, 1); expect(marks.get('spoken')).toMatchObject({ range: { from: [0, 4], to: [0, 7] } });
    paintWord(el, 7); expect(marks.size).toBe(0); paintWord(el, 0); expect(marks.size).toBe(1); paintWord(null, 0); expect(marks.size).toBe(0); paintWord(el, 0); clearWord(); expect(marks.size).toBe(0);
  });
  it('leaves a browser without the highlighter alone', () => { const el = page('one two'); vi.stubGlobal('CSS', {}); expect(() => { paintWord(el, 0); clearWord(); }).not.toThrow(); });
});
