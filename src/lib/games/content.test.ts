import { describe, expect, it } from 'vitest';
import { normText } from '../bible';
import { quoteOk, textOf } from './cite';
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
