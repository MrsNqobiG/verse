import { describe, expect, it, vi } from 'vitest';
vi.mock('./cloud', () => ({ pullBackup: vi.fn(), pushBackup: vi.fn() }));
import { apply, snapshot, syncable } from './sync';

const fake = (init: Record<string, string>) => {
  const m = new Map(Object.entries(init));
  const s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m } as unknown as Storage & { m: Map<string, string> };
  return new Proxy(s, { ownKeys: () => [...m.keys()], getOwnPropertyDescriptor: (_, k) => (m.has(k as string) ? { enumerable: true, configurable: true, value: m.get(k as string) } : undefined) });
};

describe('sync', () => {
  it('keeps device-only data off the backup', () => {
    expect(syncable('verse:highlights')).toBe(true);
    for (const k of ['verse:bible:kjv:John:3', 'verse:audio:BSB:JHN:3', 'verse:consents', 'verse:signin-email', 'verse:sync-meta', 'other:x']) expect(syncable(k)).toBe(false);
  });
  it('snapshots only syncable keys, without the prefix', () => {
    const s = fake({ 'verse:name': '"Thandi"', 'verse:consents': '{}', 'verse:bible:kjv:John:3': '[]', 'x': '1' });
    expect(snapshot(s)).toEqual({ name: '"Thandi"' });
  });
  it('applies a backup, keeps local-only keys and ignores device-only ones', () => {
    const s = fake({ 'verse:name': '"Old"', 'verse:notes': '[1]' });
    expect(apply({ name: '"New"', plans: '[2]', consents: '{"sync":false}' }, s)).toEqual(['name', 'plans']);
    expect((s as any).m.get('verse:notes')).toBe('[1]');
    expect((s as any).m.get('verse:consents')).toBeUndefined();
  });
});

describe('Bible marks across phones (BIB-012)', () => {
  it('merges highlights verse by verse and lets a later deletion stand', () => {
    const s = fake({ 'verse:highlights': '{"John 3:16":"rose"}', 'verse:marks-log': '{"highlights|John 3:16":5,"highlights|Psalms 23:1":9}' });
    apply({ highlights: '{"Psalms 23:1":"gold","Romans 8:28":"green"}', 'marks-log': '{"highlights|Psalms 23:1":2,"highlights|Romans 8:28":3}' }, s);
    expect(JSON.parse(s.getItem('verse:highlights')!)).toEqual({ 'John 3:16': 'rose', 'Romans 8:28': 'green' });
  });
  it('keeps download flags and the mic answer on the phone they belong to', () => {
    for (const k of ['verse:offline:kjv', 'verse:speech-ok']) expect(syncable(k)).toBe(false);
  });
});

describe('marks saved before standard numbering (BIB-006, BIB-012)', () => {
  const old = { version: '"dra"', highlights: '{"Psalms 22:2":"rose","John 3:16":"gold"}', notes: '{"Psalms 22:2":"mine"}', bookmarks: '["Psalms 22:2"]' };
  it('moves a Douay-Rheims Psalm 22 highlight to Psalm 23, once', async () => {
    const { upgradeMarks } = await import('./scripture/upgrade'); const { toStandard } = await import('./scripture/numbering');
    const to = toStandard('dra', { book: 'Psalms', chapter: 22, verse: 2 })[0], id = `Psalms ${to.chapter}:${to.verse}`; expect(to.chapter).toBe(23);
    const now = await upgradeMarks(old);
    expect(JSON.parse(now.highlights)).toEqual({ [id]: 'rose', 'John 3:16': 'gold' }); expect(JSON.parse(now.notes)).toEqual({ [id]: 'mine' }); expect(JSON.parse(now.bookmarks)).toEqual([id]);
    expect(await upgradeMarks({ ...old, ...now })).toEqual({});
  });
  it('leaves dated marks and KJV marks where they are', async () => {
    const { upgradeMarks } = await import('./scripture/upgrade');
    expect(JSON.parse((await upgradeMarks({ version: '"dra"', highlights: '{"Psalms 22:2":"rose"}', 'marks-log': '{"highlights|Psalms 22:2":9}' })).highlights)).toEqual({ 'Psalms 22:2': 'rose' });
    expect(await upgradeMarks({ ...old, version: '"kjv"' })).toEqual({ 'marks-standard': 'true' });
  });
  it('keeps what the phone heard at church on the phone (BIB-037)', () => { expect(syncable('verse:heard')).toBe(false); });
});

describe('shared devices (LEG-001)', () => {
  it("never mixes one person's data into another's backup", async () => {
    const { onSignIn } = await import('./sync');
    expect(onSignIn({}, 'a')).toBe('merge');
    expect(onSignIn({ uid: 'a', dirty: true }, 'a')).toBe('merge');
    expect(onSignIn({ uid: 'a', at: 1, dirty: false }, 'b')).toBe('replace');
    expect(onSignIn({ uid: 'a', at: 1, dirty: true }, 'b')).toBe('hold');
    // signed in without sync: never backed up, so never silently replaced or merged
    expect(onSignIn({ uid: 'a' }, 'b')).toBe('hold');
  });
  it('clears personal data but keeps device-only data', async () => {
    const { clearPersonal } = await import('./sync');
    const m = new Map(Object.entries({ 'verse:journal:x': '"j"', 'verse:consents': '{}', 'verse:bible:kjv:John:3': '[]' }));
    const s = new Proxy({ getItem: (k: string) => m.get(k) ?? null, removeItem: (k: string) => void m.delete(k) } as unknown as Storage,
      { ownKeys: () => [...m.keys()], getOwnPropertyDescriptor: (_, k) => (m.has(k as string) ? { enumerable: true, configurable: true, value: m.get(k as string) } : undefined) });
    expect(clearPersonal(s)).toEqual(['journal:x']);
    expect([...m.keys()]).toEqual(['verse:consents', 'verse:bible:kjv:John:3']);
  });
});

describe('claiming a shared device', () => {
  const setup = (init: Record<string, string>) => {
    const m = new Map(Object.entries(init));
    const ls = new Proxy({ getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) },
      { ownKeys: (o) => [...Reflect.ownKeys(o), ...m.keys()], getOwnPropertyDescriptor: (o, k) => (m.has(k as string) ? { enumerable: true, configurable: true, value: m.get(k as string) } : Reflect.getOwnPropertyDescriptor(o, k)) });
    vi.stubGlobal('localStorage', ls);
    vi.stubGlobal('window', { dispatchEvent: () => true, addEventListener: () => {} });
    vi.stubGlobal('CustomEvent', class { constructor(public type: string, public init?: unknown) {} });
    return m;
  };
  it("lets the second person keep the first person's unsaved data only by removing it", async () => {
    const { claimDevice } = await import('./sync');
    const m = setup({ 'verse:journal:x': '"A wrote this"', 'verse:sync-meta': '{"uid":"a"}' });
    const signOut = vi.fn(async () => {});
    expect(await claimDevice('b', () => false, signOut)).toBe(false);
    expect(signOut).toHaveBeenCalled();
    expect(m.get('verse:journal:x')).toBe('"A wrote this"');
    expect(await claimDevice('b', () => true, signOut)).toBe(true);
    expect(m.has('verse:journal:x')).toBe(false);
    expect(JSON.parse(m.get('verse:sync-meta')!).uid).toBe('b');
  });
});

describe('startSync never wipes a backup', () => {
  const env = (init: Record<string, string>) => {
    const m = new Map(Object.entries(init));
    vi.stubGlobal('localStorage', new Proxy({ getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) },
      { ownKeys: (o) => [...Reflect.ownKeys(o), ...m.keys()], getOwnPropertyDescriptor: (o, k) => (m.has(k as string) ? { enumerable: true, configurable: true, value: m.get(k as string) } : Reflect.getOwnPropertyDescriptor(o, k)) }));
    vi.stubGlobal('window', { dispatchEvent: () => true, addEventListener: () => {}, removeEventListener: () => {}, setTimeout, });
    vi.stubGlobal('CustomEvent', class { constructor(public type: string, public init?: unknown) {} });
    return m;
  };
  it('pulls and merges before the first push, even with signed-out changes', async () => {
    const cloud = await import('./cloud'); const { startSync } = await import('./sync');
    env({ 'verse:plans': '"new phone"', 'verse:sync-meta': '{"uid":"a","dirty":true}' });
    vi.mocked(cloud.pullBackup).mockResolvedValueOnce({ data: { journal: '"years of notes"' }, updatedAt: 1 });
    vi.mocked(cloud.pushBackup).mockClear();
    await startSync('a');
    expect(vi.mocked(cloud.pushBackup).mock.calls[0][1]).toEqual({ plans: '"new phone"', journal: '"years of notes"' });
  });
  it('does not push when the pull fails', async () => {
    const cloud = await import('./cloud'); const { startSync } = await import('./sync');
    env({ 'verse:sync-meta': '{"uid":"a"}' });
    vi.mocked(cloud.pullBackup).mockRejectedValueOnce(new Error('offline'));
    vi.mocked(cloud.pushBackup).mockClear();
    await startSync('a');
    expect(cloud.pushBackup).not.toHaveBeenCalled();
  });
  it('keeps newer settings here but joins in what another phone added, once this device has backed up before (BIB-012)', async () => {
    const cloud = await import('./cloud'); const { startSync } = await import('./sync');
    const m = env({ 'verse:plans': '"edited offline"', 'verse:sync-meta': '{"uid":"a","dirty":true,"at":5}', 'verse:highlights': '{"John 3:16":"gold"}', 'verse:marks-log': '{"highlights|John 3:16":5}' });
    vi.mocked(cloud.pullBackup).mockResolvedValueOnce({ data: { plans: '"older"', highlights: '{"Psalms 23:1":"rose"}', 'marks-log': '{"highlights|Psalms 23:1":4}' }, updatedAt: 1 }); vi.mocked(cloud.pushBackup).mockClear();
    await startSync('a');
    const sent = vi.mocked(cloud.pushBackup).mock.calls[0][1] as Record<string, string>;
    expect(sent.plans).toBe('"edited offline"');
    expect(JSON.parse(sent.highlights)).toEqual({ 'John 3:16': 'gold', 'Psalms 23:1': 'rose' });
    expect(JSON.parse(m.get('verse:highlights')!)).toEqual({ 'John 3:16': 'gold', 'Psalms 23:1': 'rose' });
  });
  it('writes nothing when it cannot first see what another phone added', async () => {
    const cloud = await import('./cloud'); const { startSync } = await import('./sync');
    const m = env({ 'verse:plans': '"edited offline"', 'verse:sync-meta': '{"uid":"a","dirty":true,"at":5}' });
    vi.mocked(cloud.pullBackup).mockRejectedValueOnce(new Error('offline')); vi.mocked(cloud.pushBackup).mockClear();
    await startSync('a');
    expect(cloud.pushBackup).not.toHaveBeenCalled(); expect(JSON.parse(m.get('verse:sync-meta')!).dirty).toBe(true);
  });
  it('stays unsaved when something changes during the upload, so signing out keeps it', async () => {
    const cloud = await import('./cloud'); const { startSync, afterSignOut } = await import('./sync');
    const m = env({ 'verse:plans': '"one"', 'verse:sync-meta': '{"uid":"a","dirty":true,"at":5}' });
    vi.mocked(cloud.pushBackup).mockImplementationOnce(async () => { m.set('verse:plans', '"two"'); });
    await startSync('a');
    expect(JSON.parse(m.get('verse:sync-meta')!).dirty).toBe(true);
    m.set('verse:pod-listening', '{"now":null}'); vi.mocked(window.dispatchEvent).mockClear?.();
    afterSignOut();
    expect(m.get('verse:plans')).toBe('"two"');
    expect(m.has('verse:pod-listening')).toBe(false); // what they listened to goes even when the rest has to stay (MED-030)
  });
  it("never backs up guests' names, and clears them when the owner signs out", async () => {
    const cloud = await import('./cloud'); const { startSync, afterSignOut } = await import('./sync');
    const m = env({ 'verse:games:names': '["Thabo"]', 'verse:games:people': '{"wins":{"Thabo":1}}', 'verse:games:night': '{"names":["Thabo"]}', 'verse:plans': '"mine"', 'verse:sync-meta': '{"uid":"a","dirty":true,"at":5}' });
    vi.mocked(cloud.pushBackup).mockClear();
    await startSync('a');
    expect(vi.mocked(cloud.pushBackup).mock.calls[0][1]).toEqual({ plans: '"mine"' });
    afterSignOut();
    expect(m.has('verse:games:names')).toBe(false); expect(m.has('verse:games:people')).toBe(false); expect(m.has('verse:games:night')).toBe(false);
  });
  it('clears the names of whoever played at every sign-out, even when the rest has to stay', async () => {
    const { afterSignOut } = await import('./sync');
    for (const meta of ['{"uid":"a"}', '{"uid":"a","dirty":true,"at":5}']) {
      const m = env({ 'verse:games:names': '["Thabo"]', 'verse:games:people': '{"wins":{"Thabo":1}}', 'verse:games:night': '{"names":["Thabo"]}', 'verse:plans': '"mine"', 'verse:sync-meta': meta });
      afterSignOut();
      expect([...m.keys()].filter((k) => k.startsWith('verse:games:'))).toEqual([]); expect(m.get('verse:plans')).toBe('"mine"');
    }
  });
  it('clears names left in an old games record at sign-out, and keeps the progress', async () => {
    const { afterSignOut } = await import('./sync');
    const m = env({ 'verse:games:records': '{"plays":{"snap":4},"wins":{"Thabo":3},"h2h":{"snap|Lerato|Thabo":[1,3]},"badges":["first"],"daily":{},"points":9}', 'verse:sync-meta': '{"uid":"a","dirty":true,"at":5}' });
    afterSignOut();
    expect([...m.values()].join()).not.toContain('Thabo');
    expect(JSON.parse(m.get('verse:games:records')!)).toEqual({ plays: { snap: 4 }, badges: ['first'], daily: {}, points: 9 });
  });
  it('backs up the newer value the phone could not store, and clears it with the rest', async () => {
    const { clearPersonal } = await import('./sync');
    const s = fake({ 'verse:notes': '"old"', 'verse:consents': '{}' }), pending = new Map([['notes', '"newer"'], ['prayers', '"held"'], ['consents', '{"x":1}']]);
    expect(snapshot(s, pending)).toEqual({ notes: '"newer"', prayers: '"held"' });
    (s as any).removeItem = (k: string) => (s as any).m.delete(k);
    expect(clearPersonal(s, pending).sort()).toEqual(['notes', 'prayers']);
    expect([...pending.keys()]).toEqual(['consents']); // device-only stays
  });
  it("drops a restore that arrives after someone else has taken the phone", async () => {
    const cloud = await import('./cloud'); const { startSync } = await import('./sync');
    const m = env({ 'verse:plans': '"b"', 'verse:sync-meta': '{"uid":"a"}' });
    vi.mocked(cloud.pushBackup).mockClear();
    vi.mocked(cloud.pullBackup).mockImplementationOnce(async () => { m.set('verse:sync-meta', '{"uid":"b"}'); return { data: { plans: '"a"' }, updatedAt: 1 }; });
    await startSync('a');
    expect(m.get('verse:plans')).toBe('"b"'); expect(cloud.pushBackup).not.toHaveBeenCalled();
  });
  it('joins game progress on a restore instead of replacing it', async () => {
    const cloud = await import('./cloud'); const { startSync } = await import('./sync');
    const m = env({ 'verse:games:records': '{"plays":{"snap":4},"badges":["first"],"daily":{},"points":0}', 'verse:sync-meta': '{"uid":"a"}' });
    vi.mocked(cloud.pullBackup).mockResolvedValueOnce({ data: { 'games:records': '{"plays":{"snap":1,"pairs":2},"badges":[],"daily":{},"points":9}' }, updatedAt: 1 });
    await startSync('a');
    expect(JSON.parse(m.get('verse:games:records')!)).toMatchObject({ plays: { snap: 4, pairs: 2 }, badges: ['first'], points: 9 });
  });
});
