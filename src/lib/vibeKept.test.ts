import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { layout } from './connect/card';
import { apply, join } from './sync';
import { VIBES_KEY, forgetVibe, keepVibe, mergeVibes, vibes } from './vibeKept';

const box = (init: Record<string, string> = {}) => {
  const m = new Map(Object.entries(init));
  return new Proxy({ getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } }, { ownKeys: () => [...m.keys()], getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) }) as unknown as Storage;
};
const j = (r: string, at: number) => JSON.stringify({ snack: { r, at } });

describe('kept vibe checks (GAM-107)', () => {
  beforeEach(() => { vi.stubGlobal('localStorage', box()); vi.stubGlobal('window', new EventTarget()); });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('keeps the last result, and forgets only the one that was on screen', () => {
    keepVibe('snack', 'manna'); const old = vibes().snack;
    keepVibe('snack', 'manna'); // taken again in another tab, with the same result
    expect(forgetVibe('snack', old)).toBe(false);
    expect(vibes().snack.r).toBe('manna');
    expect(forgetVibe('snack', vibes().snack)).toBe(true);
    expect(vibes().snack.r).toBe('');
  });

  it('a forgotten result stays forgotten when an older phone backs up, either way round', () => {
    const gone = j('', 20), older = j('manna', 10);
    expect(mergeVibes(gone, older)).toBe(gone);
    expect(mergeVibes(older, gone)).toBe(gone);
    const phone = box({ ['verse:' + VIBES_KEY]: older });
    join({ [VIBES_KEY]: gone }, phone, new Map());
    expect(phone.getItem('verse:' + VIBES_KEY)).toBe(gone);
    apply({ [VIBES_KEY]: older }, phone);
    expect(phone.getItem('verse:' + VIBES_KEY)).toBe(gone);
  });

  it('still shows and forgets a result kept by the first version, which had no time', () => {
    vi.stubGlobal('localStorage', box({ ['verse:' + VIBES_KEY]: '{"snack":"manna"}' }));
    expect(vibes().snack).toEqual({ r: 'manna', at: 0 });
    expect(forgetVibe('snack', vibes().snack)).toBe(true);
    expect(JSON.parse(mergeVibes(JSON.stringify(vibes()), '{"snack":"manna"}')).snack.r).toBe('');
  });

  it('a result taken after forgetting counts, and results from two phones come together', () => {
    expect(mergeVibes(j('', 20), j('figs', 30))).toBe(j('figs', 30));
    expect(JSON.parse(mergeVibes(j('figs', 1), '{"duo":{"r":"x","at":2}}'))).toEqual({ snack: { r: 'figs', at: 1 }, duo: { r: 'x', at: 2 } });
    expect(mergeVibes('not json', j('figs', 1))).toBe(j('figs', 1));
  });
});

describe('the shared picture (CON-061, GAM-107)', () => {
  const wide = (t: string, size: number) => t.length * size * 0.95; // every letter as wide as a W
  it('fits twelve people with long names and long results, one a line', () => {
    const all = Array.from({ length: 12 }, (_, i) => `${'W'.repeat(18)}${10 + i}: Loaves and fishes`);
    const { lines, step } = layout(all.join('\n'), wide);
    expect(lines.join(' ')).toBe(all.join(' '));
    expect(290 + (lines.length - 1) * step).toBeLessThan(930); // clear of the line at the foot
  });
  it('leaves a short card at full size', () => { expect(layout('I got Manna.', (t, s) => t.length * s * 0.5).size).toBe(54); });
});
