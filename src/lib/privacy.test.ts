import { beforeEach, describe, expect, it } from 'vitest';
import { CONSENT_DEFAULTS, eraseData, exportData, storedSummary } from './privacy';

const mem = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k),
};
Object.defineProperty(globalThis.localStorage, 'length', { get: () => mem.size });
const keysOf = () => [...mem.keys()];
(globalThis as any).Object.keys = new Proxy(Object.keys, { apply: (t, _, [o]) => (o === globalThis.localStorage ? keysOf() : t(o)) });

describe('privacy', () => {
  beforeEach(() => { mem.clear(); mem.set('verse:name', '"Thandi"'); mem.set('verse:bible:kjv:John:3', '[]'); mem.set('other:app', 'x'); });
  it('starts with every optional consent off', () => { expect(Object.values(CONSENT_DEFAULTS).every((v) => v === false)).toBe(true); });
  it('exports personal data but not cached Bible text or other apps', () => {
    const d = JSON.parse(exportData()).data; expect(d).toEqual({ name: 'Thandi' });
  });
  it('erases only Verse data', () => { eraseData(); expect(keysOf()).toEqual(['other:app']); });
  it('can keep offline Bible text', () => { eraseData(false); expect(keysOf().sort()).toEqual(['other:app', 'verse:bible:kjv:John:3']); });
  it('remembers which versions are downloaded when their text is kept', () => { mem.set('verse:offline:kjv', 'true'); eraseData(false); expect(keysOf()).toContain('verse:offline:kjv'); eraseData(); expect(keysOf()).toEqual(['other:app']); });
  it('summarises what is stored', () => { expect(storedSummary()).toMatchObject({ personal: 1, chapters: 1 }); });
});
