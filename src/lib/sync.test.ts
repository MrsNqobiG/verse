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
