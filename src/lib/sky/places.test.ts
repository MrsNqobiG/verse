import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FIGURES } from './figures';
import { ABOUT, DAYS, skyFor, skyOfDay } from './places';

describe('the sky behind the app', () => {
  it('has a picture for every page', () => {
    for (const p of ['/', '/welcome', '/today', '/study', '/study/plans', '/content', '/connect', '/connect/play', '/connect/more', '/you', '/search', '/bible']) {
      const s = skyFor(p); expect(existsSync(s in FIGURES ? `public/img/sky/${s}.webp` : `public/img/sky-${s}.webp`), `${p} ${s}`).toBe(true);
    }
  });
  it('changes from one day to the next, and says what it is', () => {
    const week = [0, 1, 2, 3, 4, 5].map((i) => skyOfDay(new Date(2026, 11, 23 + i)));
    expect(new Set(week)).toEqual(new Set(DAYS)); for (let i = 1; i < 6; i++) expect(week[i]).not.toBe(week[i - 1]);
    for (const d of DAYS) expect(ABOUT[d].text).toBeTruthy();
  });
  it('draws the Southern Cross as four stars, with its two pointers', () => {
    expect(FIGURES.cross.map((f) => [f.id, f.stars.length])).toEqual([['Cru', 4], ['Pointers', 2]]);
  });
});
