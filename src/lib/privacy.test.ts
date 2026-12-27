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
  it('exports personal data but not cached Bible text, other apps or the names of people who played games here', () => {
    mem.set('verse:games:night', '{"names":["Thabo"]}'); mem.set('verse:games:names', '["Thabo"]'); mem.set('verse:games:people', '{}');
    const d = JSON.parse(exportData()).data; expect(d).toEqual({ name: 'Thandi' });
  });
  it('exports game progress without the names an old record can still hold', () => {
    mem.set('verse:games:records', '{"plays":{"snap":4},"wins":{"Thabo":3},"h2h":{"snap|Lerato|Thabo":[1,3]},"badges":["first"],"daily":{},"points":9}');
    expect(exportData()).not.toContain('Thabo'); expect(JSON.parse(exportData()).data['games:records']).toEqual({ plays: { snap: 4 }, badges: ['first'], daily: {}, points: 9 });
  });
  const note = (uid: string, gid: string) => mem.set(`leaving-verse:${uid}:${gid}`, JSON.stringify({ uid, gid, try: 't', at: 5 }));
  it('leaves out groups another account on this phone is leaving (STU-102)', () => {
    note('someone', 'g1'); note('me', 'g2');
    expect(JSON.parse(exportData('me')).data['study-leaving']).toEqual([{ uid: 'me', gid: 'g2', try: 't', at: 5 }]);
    expect(exportData()).not.toContain('study-leaving');
  });
  it('erases only Verse data', () => { eraseData(); expect(keysOf()).toEqual(['other:app']); });
  it('keeps the note for someone else\'s unfinished leave (STU-102)', () => {
    note('someone', 'g1'); note('me', 'g2');
    eraseData(true, 'me'); expect(keysOf().sort()).toEqual(['leaving-verse:someone:g1', 'other:app']);
    eraseData(true, 'someone'); expect(keysOf()).toEqual(['other:app']);
  });
  it('that note is never backed up, also not by a version from before it existed', () => { note('someone', 'g1'); expect(keysOf().filter((k) => k.startsWith('verse:') && k.includes('someone'))).toEqual([]); });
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
