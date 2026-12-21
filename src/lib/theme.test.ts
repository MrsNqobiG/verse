import { describe, expect, it } from 'vitest';
import { themeFor } from './theme';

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
