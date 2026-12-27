import { describe, expect, it } from 'vitest';
import { A11Y, dress, themeFor } from './theme';

describe('which theme a screen is drawn in', () => {
  it('light and sepia turn the paper screens', () => {
    for (const p of ['/bible', '/study/plans', '/connect/room']) { expect(themeFor('light', p)).toBe('light'); expect(themeFor('sepia', p)).toBe('sepia'); }
    expect(themeFor('dark', '/bible')).toBe('dark');
  });
  it('screens on the night sky keep light text in every theme', () => {
    for (const p of ['/today', '/study', '/connect/play', '/connect', '/you', '/biblesomething']) for (const t of ['auto', 'dark', 'light', 'sepia'] as const) expect(themeFor(t, p), `${t} ${p}`).toBe('dark');
  });
  it('automatic reads the Bible on light paper and leaves the rest dark', () => { expect(themeFor('auto', '/bible')).toBe('light'); expect(themeFor('auto', '/study/plans')).toBe('dark'); });
});
describe('larger text and easy-read letters on every screen (ACC-016)', () => {
  const on = (a: Parameters<typeof dress>[1]) => { const root = { dataset: {} as DOMStringMap }; dress(root, a); return root.dataset; };
  it('are off to begin with, and for anyone who saved their settings before easy-read letters existed', () => { for (const a of [A11Y, { dwell: false, big: false, theme: 'auto' as const }, null]) expect(on(a)).toEqual({ big: 'false', dyslexiaFont: 'false' }); });
  it('are set apart from each other', () => { expect(on({ ...A11Y, easy: true })).toEqual({ big: 'false', dyslexiaFont: 'true' }); expect(on({ ...A11Y, big: true })).toEqual({ big: 'true', dyslexiaFont: 'false' }); });
});
