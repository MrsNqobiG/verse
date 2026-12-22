import { afterEach, describe, expect, it, vi } from 'vitest';
import { aoBlocks, aoSegs, readThrough, segText, type Provider } from './provider';

const red = (text: string) => ({ text, wordsOfJesus: true });
describe('chapter shape', () => {
  it('marks the words of Jesus without changing the text', () => {
    const segs = aoSegs(['Jesus answered,', red('Verily, verily, I say unto thee,'), { noteId: 4 }, 'he said.']);
    expect(segs.filter((s) => s.j).map((s) => s.t.trim())).toEqual(['Verily, verily, I say unto thee,']);
    expect(segText(segs)).toBe('Jesus answered, Verily, verily, I say unto thee, he said.');
  });
  it('closes up punctuation across a red edge', () => { expect(segText(aoSegs(['He said, “', red('Follow Me'), ',” and he did.']))).toBe('He said, “Follow Me,” and he did.'); });
  it('turns the King James paragraph marks into paragraphs', () => {
    expect(aoBlocks([{ type: 'verse', number: 1, content: ['One.'] }, { type: 'verse', number: 2, content: ['¶ Two.'] }])).toEqual([{ k: 'v', n: 1, segs: [{ t: 'One.' }] }, { k: 'p' }, { k: 'v', n: 2, segs: [{ t: 'Two.' }] }]);
  });
  it('keeps headings, psalm titles and paragraphs, and drops empty verses', () => {
    expect(aoBlocks([{ type: 'heading', content: ['The Word'] }, { type: 'line_break' }, { type: 'line_break' }, { type: 'hebrew_subtitle', content: ['A Psalm of David.'] }, { type: 'verse', number: 1, content: ['In the beginning'] }, { type: 'verse', number: 2, content: [{ noteId: 1 }] }]))
      .toEqual([{ k: 'h', t: 'The Word' }, { k: 'p' }, { k: 's', t: 'A Psalm of David.' }, { k: 'v', n: 1, segs: [{ t: 'In the beginning' }] }]);
  });
});
describe('provider layer (BIB-002, BIB-003)', () => {
  const kept = new Map<string, Response>();
  const fakeCaches = () => vi.stubGlobal('caches', { open: async () => ({ match: async (k: string) => kept.get(k)?.clone(), put: async (k: string, r: Response) => { kept.set(k, r); } }) });
  afterEach(() => { vi.unstubAllGlobals(); kept.clear(); });
  const make = (over: Partial<Provider>): Provider => ({ id: 'x', credit: 'X', policy: { store: true, download: true }, chapter: async () => ({ blocks: [{ k: 'v', n: 1, segs: [{ t: 'one' }] }] }), ...over });
  const source = { ref: 'r', usfm: 'JHN', chapter: 1 };
  it('keeps a chapter so the second look needs no network', async () => {
    fakeCaches(); const chapter = vi.fn(make({}).chapter); const provider = make({ chapter });
    await readThrough('a', [{ provider, source }]); await readThrough('a', [{ provider, source }]);
    expect(chapter).toHaveBeenCalledTimes(1);
  });
  it('never keeps text whose licence forbids it, and reports use when asked to', async () => {
    fakeCaches(); const report = vi.fn();
    const provider = make({ policy: { store: false, download: false }, report, chapter: async () => ({ blocks: [], report: 'token' }) });
    await readThrough('b', [{ provider, source }]);
    expect(kept.size).toBe(0); expect(report).toHaveBeenCalledWith('token');
  });
  it('falls back to the next provider, and says so when none has it', async () => {
    fakeCaches(); const down = make({ chapter: async () => { throw new Error('busy'); } });
    expect((await readThrough('c', [{ provider: down, source }, { provider: make({ id: 'y' }), source }])).blocks).toHaveLength(1);
    expect(kept.size).toBe(0);
    await expect(readThrough('d', [{ provider: down, source }])).rejects.toThrow('busy');
  });
});
