import { expect, it } from 'vitest';
import { isReported } from './moderation';

it('knows the reported message from another put in its place (SAFE-002, MED-060)', () => {
  const m = { id: 'm1', from: 'ben', text: 'Pinned 12:34', ref: 'aaaaaaaaaaa@754', kind: 'pin' as const }, r = { mid: 'm1', about: 'ben', text: m.text, ref: m.ref, kind: m.kind };
  expect(isReported(r, m)).toBe(true); expect(isReported(r, { ...m, text: '', hidden: true })).toBe(true); // removed already
  expect(isReported({ ...r, ref: undefined, kind: undefined }, m)).toBe(true); // an older app didn't say what it pointed to
  for (const other of [{ id: 'm2' }, { from: 'cal' }, { text: 'Something else' }, { ref: 'bbbbbbbbbbb@754' }, { kind: undefined }, { ref: 'bbbbbbbbbbb@754', text: '', hidden: true }]) expect(isReported(r, { ...m, ...other })).toBe(false);
});
