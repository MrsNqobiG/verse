import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { kept, peek, unsaved } from './pending';
import { write } from './store';

let full = false; const disk = new Map<string, string>();
beforeEach(() => {
  full = false; disk.clear(); unsaved.clear(); vi.stubGlobal('window', { dispatchEvent: () => true });
  vi.stubGlobal('localStorage', { getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => { if (full) throw new Error('full'); disk.set(k, v); } });
});
afterEach(() => vi.unstubAllGlobals());
it('knows a value the phone turned away from one it stored, and stores it when asked again', () => {
  full = true; write('x', [1]); expect(kept('x')).toBe(false); expect(peek('x', [])).toEqual([1]);
  full = false; write('x', [1]); expect(kept('x')).toBe(false); // the same value on its own is no reason to try
  write('x', [1], true); expect(kept('x')).toBe(true); expect(disk.get('verse:x')).toBe('[1]');
});
