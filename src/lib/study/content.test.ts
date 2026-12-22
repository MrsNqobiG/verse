import { describe, expect, it } from 'vitest';
import { BOOKS, parseRef } from '../bible';
import { ANCHOR, BEYOND, IMPOSSIBLE, SAFE_EXPERIMENT, cardFor, showCard } from './beyond';
import { ERAS, eraOf } from './eras';
import { STORIES, WRITTEN } from './empathy';
import { LOW_MOODS, lowDays, needsRest, type Activity } from './growth';
import { HEADS_UP_CHAPTERS, headsUp } from './headsup';
import { GENTLE, HELP, JOURNALS, LIFE, SERIES, journal } from './journals';
import { KINDS, LESSONS } from './method';
import { NOTED } from './passages';
import { versesIn } from './plans';
import { km, sketch, type Place } from './places';
import { READERS, pick } from './readers';
import { worldAt } from './world';

const real = (ref: string) => { const r = parseRef(ref)[0]; return !!r && r.chapter <= BOOKS.find(([b]) => b === r.book)![1] && (r.verseEnd ?? r.verse ?? 1) <= versesIn(r.book, r.chapter); };

describe('eras (STU-044)', () => {
  it('has the nine stretches from the spec, in order, and places chapters in them', () => {
    expect(ERAS.map((e) => e.name)).toEqual(['Patriarchs', 'Exodus', 'Judges', 'Kings', 'Exile', 'Return', 'Between the Testaments', 'Jesus', 'Early Church']);
    const at = (b: string, c: number) => { const e = eraOf(b, c); return e === null ? null : ERAS[e].name; };
    expect([at('Genesis', 27), at('Ruth', 1), at('1 Samuel', 3), at('1 Samuel', 17), at('Daniel', 6), at('Nehemiah', 2), at('Luke', 19), at('Romans', 8)]).toEqual(['Patriarchs', 'Judges', 'Judges', 'Kings', 'Exile', 'Return', 'Jesus', 'Early Church']);
  });
  it("doesn't guess where nobody knows", () => { expect(eraOf('Genesis', 3)).toBeNull(); expect(eraOf('Job', 1)).toBeNull(); expect(eraOf('1 Chronicles', 5)).toBeNull(); });
  it('every chapter of every book gets an era or an honest null', () => { for (const [b, n] of BOOKS) for (let c = 1; c <= n; c++) { const e = eraOf(b, c); if (e !== null) expect(ERAS[e]).toBeDefined(); } });
  it('draws the world for any stretch of years', () => { const w = worldAt(-1050, -586, 'Kings'); expect(w.lanes.length).toBeGreaterThan(0); expect(w.window[0]).toBeLessThan(-1050); expect(w.anchors.length).toBeLessThanOrEqual(4); });
});
describe('heads-ups (STU-122)', () => {
  it('names real chapters and says one plain sentence', () => {
    for (const h of HEADS_UP_CHAPTERS) { expect(h.chapter, h.book).toBeLessThanOrEqual(BOOKS.find(([b]) => b === h.book)?.[1] ?? 0); expect(headsUp(h.book, h.chapter)).toMatch(/^Heads-up: this chapter has .+ All fine\.$/); }
    expect(headsUp('Judges', 19)).toContain('sexual violence'); expect(headsUp('Luke', 19)).toBeNull();
  });
});
describe('But God and Beyond Nature (STU-080 to STU-085)', () => {
  it('gives every fact a named source and every card a real passage', () => {
    for (const b of BEYOND) { expect(b.sources.length, b.id).toBeGreaterThan(0); for (const s of b.sources) if (s.url) expect(s.url).toMatch(/^https:\/\//); expect(real(b.ref), b.ref).toBe(true); }
    expect(real(ANCHOR)).toBe(true); expect(real(SAFE_EXPERIMENT.ref)).toBe(true);
  });
  it('covers physics, chemistry, biology and the numbers', () => expect(new Set(BEYOND.map((b) => b.field)).size).toBe(4));
  it('leaves out the fake proofs and never says science is wrong (STU-081, STU-083)', () => { const all = JSON.stringify([BEYOND, IMPOSSIBLE]).toLowerCase(); for (const w of ['nasa', 'missing day', 'ark found', 'probability', 'science is wrong', 'scientists can']) expect(all).not.toContain(w); });
  it('has thirty different days, and shows a card at most once a week', () => {
    expect(IMPOSSIBLE).toHaveLength(30); expect(new Set(IMPOSSIBLE.map(([, r]) => r)).size).toBe(30); for (const [, r] of IMPOSSIBLE) expect(real(r), r).toBe(true);
    expect(showCard(0, 1e12)).toBe(true); expect(showCard(1e12, 1e12 + 6 * 864e5)).toBe(false); expect(showCard(1e12, 1e12 + 7 * 864e5)).toBe(true);
    const c = parseRef(BEYOND[0].ref)[0]; expect(cardFor(c.book, c.chapter)?.id).toBe(BEYOND[0].id); expect(cardFor('Philemon', 1)).toBeNull();
  });
});
describe('journals (STU-070 to STU-079)', () => {
  it('has every kind in the spec', () => { expect(JOURNALS.map((j) => j.id).sort()).toEqual(['gratitude', 'guilt-grace', 'lectio', 'letter', 'life', 'pray', 'reflection', 'sermon', 'step-in']); expect(journal('lectio')?.pace).toBe(true); expect(journal(null)).toBeUndefined(); });
  it('points only at real passages', () => { for (const r of [...LIFE.map((l) => l.ref), ...SERIES.flatMap((s) => s.stops.map((x) => x.ref)), ...GENTLE.map((g) => g.ref), ...JOURNALS.flatMap((j) => j.ref ?? [])]) expect(real(r), r).toBe(true); });
  it('offers somewhere to turn on the heavy pages', () => { expect(journal('life')?.heavy).toBe(true); expect(journal('guilt-grace')?.heavy).toBe(true); expect(HELP.url).toMatch(/^https:/); });
});
describe('method course (STU-006)', () => { it('is short and points at real screens', () => { for (const l of LESSONS) { expect(l.mins).toBeLessThanOrEqual(7); expect(l.say.length).toBeGreaterThan(0); if (l.go) expect(l.go.to).toMatch(/^\/study/); } for (const [, , to] of KINDS) expect(to).toMatch(/^\/study/); expect(new Set(LESSONS.map((l) => l.id)).size).toBe(LESSONS.length); }); });
describe('historical readers (STU-047)', () => {
  const raw = { chapter: { content: [{ type: 'verse', number: 1, content: ['One.\nTwo  words.'] }, { type: 'heading', number: 3, content: ['x'] }, { type: 'verse', number: 5, content: [] }] } };
  it('finds the comment that covers a verse', () => { expect(pick(raw, 4)).toEqual({ from: 1, text: ['One.', 'Two words.'] }); expect(pick(raw, 5)).toBeNull(); expect(pick({ chapter: { content: [] } }, 1)).toBeNull(); });
  it('gives every reader a name and a time', () => { for (const r of READERS) { expect(r.name).toBeTruthy(); expect(r.when).toMatch(/\d{4}/); } });
});
describe('places', () => {
  const P = (name: string, lat: number, lon: number): Place => ({ id: name, name, kind: 'city', lat, lon, verses: [1] });
  const jericho = P('Jericho', 31.87, 35.44), jerusalem = P('Jerusalem', 31.78, 35.23);
  it('measures as the crow flies', () => { expect(km(jericho, jerusalem)).toBeGreaterThan(20); expect(km(jericho, jerusalem)).toBeLessThan(25); expect(km(jericho, jericho)).toBe(0); });
  it('keeps north up, stays in the box and uses a round scale', () => {
    const { spots, bar } = sketch([jericho, jerusalem], 300, 200);
    expect(spots[0].y).toBeLessThan(spots[1].y); expect(spots[0].x).toBeGreaterThan(spots[1].x);
    for (const s of spots) { expect(s.x).toBeGreaterThan(23.99); expect(s.x).toBeLessThan(276.01); expect(s.y).toBeGreaterThan(23.99); expect(s.y).toBeLessThan(176.01); }
    expect([1, 2, 5]).toContain(bar.km / 10 ** Math.floor(Math.log10(bar.km)));
    expect(Number.isFinite(sketch([jericho], 300, 200).spots[0].x)).toBe(true);
  });
});
describe('Empathy list', () => { it('offers every story and every noted chapter once', () => { const k = WRITTEN.map((w) => `${w.book} ${w.chapter}`); expect(new Set(k).size).toBe(k.length); for (const s of [...STORIES, ...NOTED]) expect(k).toContain(`${s.book} ${s.chapter}`); }); });
describe('rest (STU-123)', () => {
  const now = new Date(2026, 11, 22, 12), log = Array.from({ length: 6 }, (_, i): Activity => ({ at: i, day: `2026-12-${22 - i}`, kind: 'session', ref: 'Luke 19', mins: 130 } as Activity));
  it('reads low check-ins from the week and suggests rest only with long days too', () => {
    const low = lowDays((d) => (d === new Date(2026, 11, 21).toDateString() || d === new Date(2026, 11, 20).toDateString() ? LOW_MOODS[0] : 0), now);
    expect(low).toEqual(['2026-12-21', '2026-12-20']); expect(needsRest(log, low, '2026-12-22')).toBe(true); expect(needsRest(log, [], '2026-12-22')).toBe(false); expect(needsRest([], low, '2026-12-22')).toBe(false);
    expect(lowDays(() => null, now)).toEqual([]);
  });
});
