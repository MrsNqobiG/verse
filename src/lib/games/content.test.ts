import { describe, expect, it } from 'vitest';
import { normText } from '../bible';
import { quoteOk, textOf, versesOf } from './cite';
import { FACTS, MYTHS, BLUFFS } from './content/facts';
import * as all from './content';

// GAM-007 / PIPE-002: every fact, clue and quote in game content must match the KJV verse it cites.
// If this fails after adding content, run `node scripts/game-verses.mjs` first, then fix the quote.
const cites: [string, string, string][] = [];
const walk = (x: unknown, where: string) => {
  if (Array.isArray(x)) x.forEach((y, i) => walk(y, `${where}[${i}]`));
  else if (x && typeof x === 'object') {
    const o = x as Record<string, unknown>;
    if (typeof o.ref === 'string' && typeof o.quote === 'string') cites.push([where, o.ref, o.quote]);
    for (const [k, v] of Object.entries(o)) if (k !== 'ref' && k !== 'quote') walk(v, `${where}.${k}`);
  }
};
for (const [name, v] of Object.entries(all)) walk(v, name);

describe('game content is checked against the Bible text (GAM-007)', () => {
  it('found the content to check', () => expect(cites.length).toBeGreaterThan(80));
  it.each(cites)('%s: %s', (_w, ref, quote) => {
    expect(textOf(ref), `${ref} missing: run node scripts/game-verses.mjs`).not.toBe('');
    expect(quoteOk(ref, quote), `"${quote}" not in ${ref}: ${textOf(ref)}`).toBe(true);
  });
  it('every answer is proved by its verse', () => {
    for (const f of FACTS) expect(normText(textOf(f.ref)), f.id).toContain(normText(f.check ?? f.a));
  });
  it('answers never appear among their own wrong options, and ids are unique', () => {
    for (const f of FACTS) expect(f.wrong, f.id).not.toContain(f.a);
    expect(new Set(FACTS.map((f) => f.id)).size).toBe(FACTS.length);
  });
  it('myths with a verse quote it, and bluffs hide a word the verse really has', () => {
    for (const m of MYTHS) if (m.ref) expect(quoteOk(m.ref, m.quote!), m.lie).toBe(true);
    for (const b of BLUFFS) expect(normText(textOf(b.ref))).toContain(normText(b.answer));
  });
});

import { SAID, EVENTS, WORDS, GROUPS, SECTIONS, MEMORY } from './content/text';
import { BOOKS } from '../bible';
const has = (ref: string, word: string) => normText(textOf(ref)).includes(normText(word));
describe('solo-game content', () => {
  it('Who Said It: the speaker is named in the verses cited', () => {
    for (const s of SAID) {
      if (s.whoRef) expect(quoteOk(s.whoRef, s.whoQuote!) && has(s.whoRef, s.name), s.line).toBe(true);
      else expect(has(s.ref, s.name), `${s.name} not named in ${s.ref}`).toBe(true);
      expect(s.wrong).not.toContain(s.who);
    }
  });
  it('Timeline Sort: every set is listed in the order the Bible tells it', () => {
    const at = (r: string) => { const m = r.match(/ (\d+):(\d+)/)!; return +m[1] * 1000 + +m[2]; };
    for (const set of EVENTS) for (let i = 1; i < set.events.length; i++) expect(at(set.events[i].ref), `${set.id} ${set.events[i].label}`).toBeGreaterThan(at(set.events[i - 1].ref));
  });
  it('Versle: five-letter words, each in its verse, no repeats', () => {
    for (const w of WORDS) { expect(w.word).toMatch(/^[A-Z]{5}$/); expect(has(w.ref, w.word), w.word).toBe(true); }
    expect(new Set(WORDS.map((w) => w.word)).size).toBe(WORDS.length);
  });
  it('Tribes: every word is in its group\'s verses, or is a real book that fits', () => {
    for (const g of GROUPS) {
      expect(g.words.length, g.name).toBeGreaterThanOrEqual(4);
      for (const w of g.words) {
        if (g.books) { const b = BOOKS.find(([n]) => n === w); expect(b, w).toBeTruthy(); if (g.name.startsWith('One-chapter')) expect(b![1]).toBe(1); }
        else expect(g.cites!.some((c) => has(c.ref, w)), `${w} (${g.name})`).toBe(true);
      }
    }
  });
  it('Book Order sections cover all 66 books', () => expect(SECTIONS.reduce((a, [, n]) => a + n, 0)).toBe(66));
  it('memory verses all load from the KJV', () => { for (const m of MEMORY) expect(textOf(m.ref).length, m.ref).toBeGreaterThan(5); });
});

describe('card and board game content', () => {
  const names = (s: string) => s.split(/\s+/).filter((w) => /^[A-Z]/.test(w) && w !== 'The');
  const said = (ref: string) => normText(versesOf(ref).join(' '));
  it('both people in a pair are named in their verse', () => {
    for (const p of all.PAIRS) for (const n of [p.a, p.b]) for (const w of names(n)) expect(said(p.ref), `${n} in ${p.ref}`).toContain(normText(w));
  });
  it('every person card is named in its verse, and book sets are real books', () => {
    const books = BOOKS.map(([b]) => b);
    for (const set of [...all.FISH_SETS, ...all.FAMILIES]) for (const card of set.cards) {
      if (books.includes(card) && ['gospels', 'law', 'prophets'].includes(set.id)) continue;
      for (const w of names(card)) expect(said(set.ref), `${card} in ${set.ref}`).toContain(normText(w));
    }
    for (const id of ['gospels', 'law', 'prophets']) for (const b of all.FISH_SETS.find((s) => s.id === id)!.cards) expect(books).toContain(b);
  });
  it('the board is sane: climbs go up, falls go down, nothing shares a square', () => {
    for (const j of all.CLIMBS) expect(j.to).toBeGreaterThan(j.from);
    for (const j of all.FALLS) expect(j.to).toBeLessThan(j.from);
    const starts = [...all.CLIMBS, ...all.FALLS].map((j) => j.from).concat(all.VIPER.square);
    expect(new Set(starts).size).toBe(starts.length);
  });
});
