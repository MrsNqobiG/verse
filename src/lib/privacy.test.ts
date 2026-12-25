import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONSENT_DEFAULTS, CONSENT_VERSION, agreed, eraseData, logConsent, exportData, storedSummary } from './privacy';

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
  it('leaves out groups another account on this phone is leaving (STU-102)', () => {
    mem.set('verse:study-leaving', JSON.stringify([{ uid: 'someone', gid: 'g1', name: 'Their Circle' }, { uid: 'me', gid: 'g2', name: 'My Circle' }]));
    expect(exportData('me')).toContain('My Circle'); expect(exportData('me')).not.toContain('Their Circle');
    expect(exportData()).not.toMatch(/Circle|study-leaving/);
  });
  it('erases only Verse data', () => { eraseData(); expect(keysOf()).toEqual(['other:app']); });
  it('keeps the note for someone else\'s unfinished leave, without the name (STU-102)', () => {
    mem.set('verse:study-leaving', JSON.stringify([{ uid: 'someone', gid: 'g1', name: 'Their Circle', at: 5 }, { uid: 'me', gid: 'g2', name: 'My Circle', at: 6 }]));
    eraseData(true, 'me'); expect(JSON.parse(mem.get('verse:study-leaving')!)).toEqual([{ uid: 'someone', gid: 'g1', name: '', at: 5 }]);
    eraseData(true, 'someone'); expect(keysOf()).toEqual(['other:app']);
  });
  it('can keep offline Bible text', () => { eraseData(false); expect(keysOf().sort()).toEqual(['other:app', 'verse:bible:kjv:John:3']); });
  it('remembers which versions are downloaded when their text is kept', () => { mem.set('verse:offline:kjv', 'true'); eraseData(false); expect(keysOf()).toContain('verse:offline:kjv'); eraseData(); expect(keysOf()).toEqual(['other:app']); });
  it('summarises what is stored', () => { expect(storedSummary()).toMatchObject({ personal: 1, chapters: 1 }); });
});

describe('writing down each choice (LEG-002)', () => {
  const log = () => JSON.parse(mem.get('verse:consent-log')!) as { what: string; yes: boolean; at: string; version: string }[];
  const told = vi.fn(); const set = globalThis.localStorage.setItem;
  beforeEach(() => { mem.clear(); told.mockClear(); vi.stubGlobal('window', { dispatchEvent: told }); vi.useFakeTimers({ now: Date.UTC(2026, 11, 23, 8) }); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); globalThis.localStorage.setItem = set; });
  it('keeps when, what and which wording, and tells the rest of the app', () => {
    expect(logConsent('usage', true)).toBe(true);
    expect(log()).toEqual([{ what: 'usage', yes: true, at: '2026-12-23T08:00:00.000Z', version: CONSENT_VERSION }]);
    expect(told.mock.calls[0][0]).toMatchObject({ type: 'verse-store', detail: 'consent-log' });
  });
  it('keeps the newest 200, and always the last word on each choice', () => {
    logConsent('usage', true); for (let i = 0; i < 230; i++) logConsent('reminders', i % 2 === 0);
    expect(log()).toHaveLength(201); expect(log()[0].what).toBe('usage'); expect(agreed('usage', CONSENT_VERSION)).toBe(true); expect(agreed('reminders', CONSENT_VERSION)).toBe(false);
  });
  it('says so when the phone has no room, without breaking', () => {
    globalThis.localStorage.setItem = () => { throw new Error('full'); };
    expect(logConsent('usage', true)).toBe(false); expect(agreed('usage', CONSENT_VERSION)).toBe(false); expect(told).not.toHaveBeenCalled();
  });
  it('takes a yes only for the wording it was given to', () => {
    logConsent('usage', true); expect(agreed('usage', '2026-01-01')).toBe(true); expect(agreed('usage', '2099-01-01')).toBe(false);
    logConsent('usage', false); expect(agreed('usage', '2026-01-01')).toBe(false); expect(agreed('sync', '2026-01-01')).toBe(false);
  });
});
