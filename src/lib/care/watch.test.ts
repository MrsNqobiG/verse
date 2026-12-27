import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { careWatch, held, type Cards } from './watch';

// The clock is ours here. Each test starts an hour on, so nothing put away in one is still away in the next.
let now = Date.UTC(2026, 11, 26);
beforeEach(() => { now += 3_600_000; vi.useFakeTimers({ now }); });
afterEach(() => { vi.useRealTimers(); });
const DIE = 'I want to die', HIT = 'My husband beats me';
const place = () => { const seen: Cards[] = [], w = careWatch((c) => seen.push(c)), close = w.open(); return { ...w, close, seen, get cards() { return seen.at(-1) ?? {}; } }; };

it('waits for a pause, and judges what the words ended up as (SUP-009)', () => {
  const a = place();
  a.write([DIE]); vi.advanceTimersByTime(600); a.write([`${DIE} my hair blue`]); vi.advanceTimersByTime(600); expect(a.seen).toEqual([]);
  a.write(['', DIE]); vi.advanceTimersByTime(699); const early = a.seen.length; vi.advanceTimersByTime(1);
  expect(early).toBeLessThanOrEqual(1); expect(a.cards.self).toBeDefined(); a.close();
});
it('keeps the box a card came from, and says nothing twice', () => {
  const a = place(); a.write(['', HIT, DIE]); vi.advanceTimersByTime(700); expect(a.cards).toEqual({ self: 2, hurt: 1 });
  const n = a.seen.length; a.write([DIE, HIT, DIE]); vi.advanceTimersByTime(700); expect(a.seen).toHaveLength(n); a.close();
});
it('judges words sent or closed before the pause', () => { const a = place(); a.write([DIE]); a.write(['']); expect(a.cards).toEqual({ self: 0 }); a.close(); });
it('judges the last words on a page when another page’s take their place', () => {
  const a = place(); a.write([DIE], 'letter'); a.write(['A good day'], 'letter'); vi.advanceTimersByTime(0); expect(a.seen).toEqual([]); // edited, not left
  a.write([DIE], 'letter'); a.write(['Thank you for bread'], 'gratitude'); expect(a.cards).toEqual({ self: 0 }); a.close();
});
it('words already judged aren’t judged again on the way out', () => {
  const a = place(); a.write([DIE], 'letter'); vi.advanceTimersByTime(700); a.putAway('self'); expect(a.cards.self).toBeUndefined();
  vi.advanceTimersByTime(600_001); a.write([''], 'other'); expect(a.cards.self).toBeUndefined(); a.close();
});
it('one put away is put away everywhere for ten minutes, and the other kind stays', () => {
  const a = place(), b = place(); for (const x of [a, b]) x.write([DIE, HIT]); vi.advanceTimersByTime(700);
  a.putAway('self'); expect(a.cards).toEqual({ hurt: 1 }); expect(b.cards).toEqual({ hurt: 1 });
  vi.advanceTimersByTime(599_999); b.judge([DIE]); expect(b.cards.self).toBeUndefined();
  vi.advanceTimersByTime(2); b.judge([DIE]); expect(b.cards.self).toBe(0); expect(a.cards.self).toBeUndefined(); a.close(); b.close();
});
it('lets go of the sentences after ten minutes, though nobody writes again (LEG-001)', () => {
  const a = place(); a.write([`Bread and rain. ${DIE}. Amen`]); vi.advanceTimersByTime(700); const before = held(); a.putAway('self'); a.close();
  expect(held()).toBe(before + 1); // that sentence, and not the rest of the page
  vi.advanceTimersByTime(599_999); expect(held()).toBeGreaterThan(0); vi.advanceTimersByTime(1); expect(held()).toBe(0);
});
it('new words on another screen still bring a card, and the same words don’t', () => {
  const a = place(), b = place(), c = place(); a.write([DIE]); c.write(['I wish I was dead']); vi.advanceTimersByTime(700);
  a.putAway('self'); expect(a.cards.self).toBeUndefined(); expect(c.cards.self).toBe(0); // its words are different
  a.judge(['I wish I was never born']); expect(a.cards.self).toBeUndefined(); // the screen they put it away on isn't asked again
  b.judge([`Dear God. ${DIE}!`]); expect(b.cards.self).toBeUndefined();
  b.judge(['Bread', `${DIE}. I keep thinking of killing myself`]); expect(b.cards.self).toBe(1); for (const x of [a, b, c]) x.close();
});
it('a screen that has gone hears nothing more', () => { const a = place(); a.write([DIE]); a.close(); vi.advanceTimersByTime(5000); expect(a.seen).toEqual([]); });
