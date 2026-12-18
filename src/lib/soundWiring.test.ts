import { describe, expect, it } from 'vitest';
import { classify } from './soundWiring';

// Tiny element stand-in: enough of closest/matches/getAttribute for classify (no DOM in this test setup).
type Spec = { tag: string; attrs?: Record<string, string>; disabled?: boolean; parent?: Fake };
class Fake {
  tag: string; attrs: Record<string, string>; disabled: boolean; parent?: Fake;
  constructor(s: Spec) { this.tag = s.tag; this.attrs = s.attrs ?? {}; this.disabled = !!s.disabled; this.parent = s.parent; }
  getAttribute(n: string) { return this.attrs[n] ?? null; }
  matches(sel: string): boolean {
    return sel.split(',').some((one) => {
      const m = one.trim().match(/^([a-z]*)((?:\[[^\]]+\])*)$/); if (!m) return false;
      if (m[1] && m[1] !== this.tag) return false;
      return [...m[2].matchAll(/\[([^=\]]+)(?:="?([^"\]]*)"?)?\]/g)].every(([, k, v]) => (v === undefined ? k in this.attrs : this.attrs[k] === v));
    });
  }
  closest(sel: string): Fake | null { return this.matches(sel) ? this : (this.parent?.closest(sel) ?? null); }
}
const f = (s: Spec) => new Fake(s) as unknown as Element;
const nav = new Fake({ tag: 'nav' });

describe('classify', () => {
  it('tabs and nav links sound as navigation', () => {
    expect(classify(f({ tag: 'button', attrs: { role: 'tab' } }))).toBe('nav');
    expect(classify(f({ tag: 'a', attrs: { href: '/x' }, parent: nav }))).toBe('nav');
  });
  it('pressed-state buttons sound as toggles in the direction they move', () => {
    expect(classify(f({ tag: 'button', attrs: { 'aria-pressed': 'false' } }))).toBe('toggleOn');
    expect(classify(f({ tag: 'button', attrs: { 'aria-pressed': 'true' } }))).toBe('toggleOff');
  });
  it('plain buttons and links tap, including clicks on their children', () => {
    expect(classify(f({ tag: 'button' }))).toBe('tap');
    expect(classify(f({ tag: 'a', attrs: { href: '/y' } }))).toBe('tap');
    expect(classify(f({ tag: 'span', parent: new Fake({ tag: 'button' }) }))).toBe('tap');
  });
  it('disabled, opted-out and text fields are silent', () => {
    expect(classify(f({ tag: 'button', disabled: true }))).toBe(null);
    expect(classify(f({ tag: 'button', attrs: { 'aria-disabled': 'true' } }))).toBe(null);
    expect(classify(f({ tag: 'button', parent: new Fake({ tag: 'div', attrs: { 'data-sound': 'none' } }) }))).toBe(null);
    expect(classify(f({ tag: 'input', attrs: { type: 'text' } }))).toBe(null);
    expect(classify(null)).toBe(null);
  });
});
