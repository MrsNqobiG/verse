import { describe, expect, it } from 'vitest';
import { quoteMatches } from '../../bible';
import { countRanges, inRange, parseRanges } from '../refs';
import { claims, quotes, STORIES, storyFor } from '.';
import kjvJson from './kjv-cited.json';

const kjv = kjvJson as Record<string, Record<string, string>>;
const textOf = (refs: string) => parseRanges(refs).map((r) => {
  const out: string[] = [];
  for (let c = r.c1; c <= r.c2; c++) for (const [v, t] of Object.entries(kjv[`${r.book} ${c}`] ?? {})) if (inRange(r, c, Number(v))) out.push(t);
  return out.join(' ');
});
const all = STORIES.flatMap(claims);

describe('Empathy stories', () => {
  it('finds a story by chapter', () => {
    expect(storyFor('Genesis', 27)?.people.map((p) => p.who)).toContain('Rebekah');
    expect(storyFor('Genesis', 5)).toBeUndefined();
  });
  it('reads every reference, and every one points at real verses', () => {
    const bad = all.filter((c) => parseRanges(c.refs).length !== countRanges(c.refs) || textOf(c.refs).some((t) => !t));
    expect(bad.map((b) => `${b.where}: ${b.refs}`)).toEqual([]);
  });
  it('only puts quotation marks around the words of the KJV, at the verses cited', () => {
    const bad = all.flatMap((c) => quotes(c.text).filter((q) => !textOf(c.refs).some((t) => quoteMatches(q, t))).map((q) => `${c.where} [${c.refs}]: ${q}`));
    expect(bad).toEqual([]);
  });
  it('gives every person something recorded before and after, and something imagined', () => {
    for (const s of STORIES) for (const p of s.people) {
      expect(p.shaped.length, `${s.title}: ${p.who} shaped`).toBeGreaterThan(0);
      expect(p.imagine.length, `${s.title}: ${p.who} imagine`).toBeGreaterThan(0);
      expect(p.cost.length, `${s.title}: ${p.who} cost`).toBeGreaterThan(0);
    }
  });
  it('stays a draft until reviewed, and asks the reader something', () => {
    for (const s of STORIES) { expect(s.status).toBe('draft'); expect(s.ask).toContain('?'); }
  });
});

it('the quote check has teeth: a wrong word fails', () => expect(textOf('Genesis 3:13').some((t) => quoteMatches('The serpent deceived me', t))).toBe(false));

describe('quotes', () => { it('pulls out what is quoted', () => expect(quotes('He said "Here am I", then "Go".')).toEqual(['Here am I', 'Go'])); });
