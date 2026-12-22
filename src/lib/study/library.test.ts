import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseRef } from '../bible';
import { compare, findCharacters, keyChapters, spread, type Character } from './characters';
import { chapterOf, encode } from './data';
import { nice, searchTopics, topicLines } from './topics';

const read = (f: string) => JSON.parse(fs.readFileSync(`public/data/study/${f}`, 'utf8'));
const index = read('nave/index.json') as [string, number][], people = read('people.json') as Character[];

describe('topics', () => {
  it('puts the exact topic first', () => { expect(searchTopics(index, 'faith')[0].name).toBe('FAITH'); expect(searchTopics(index, 'f')).toEqual([]); expect(searchTopics(index, 'zzzz')).toEqual([]); });
  const lines = () => fs.readdirSync('public/data/study/nave').filter((f) => f !== 'index.json').flatMap((f) => Object.values(read(`nave/${f}`) as Record<string, string>)).flatMap(topicLines);
  // Reads the whole index once (5,319 topics), so it gets longer than the usual five seconds on a busy machine.
  it('turns nearly every reference in the index into a real link', () => {
    let good = 0, bad = 0, left = 0;
    for (const l of lines()) { if (/\b(CH|SA|KI|CO|TH|TI|PE|JN) \d/.test(l.text)) left++; for (const r of l.refs) if (parseRef(r.to).length) good++; else bad++; }
    expect(good).toBeGreaterThan(50_000); expect(bad / good).toBeLessThan(0.005); expect(left).toBe(0);
  }, 60_000);
  it('carries the chapter through a list of verses', () => {
    expect(topicLines('-Of the lamb 2SA 12:1-6,9; 13:2')[0]).toEqual({ depth: 0, text: 'Of the lamb', see: undefined, refs: [{ label: '2 Samuel 12:1–6', to: '2 Samuel 12:1' }, { label: '2 Samuel 12:9', to: '2 Samuel 12:9' }, { label: '2 Samuel 13:2', to: '2 Samuel 13:2' }] });
  });
  it('never takes the 1 in 1CH for a chapter of the book before it', () => {
    expect(topicLines('-Lineage of EXO 6:16-20; JOS 21:4,10; 1CH 6:2,3; 23:13')[0]).toMatchObject({ text: 'Lineage of', refs: [{ to: 'Exodus 6:16' }, { to: 'Joshua 21:4' }, { to: 'Joshua 21:10' }, { to: '1 Chronicles 6:2' }, { to: '1 Chronicles 6:3' }, { to: '1 Chronicles 23:13' }] });
  });
  it('reads names nicely', () => expect(nice('FALL OF MAN')).toBe('Fall of Man'));
});

describe('characters', () => {
  const by = (n: string) => findCharacters(people, n)[0];
  it('finds people and their fullest chapters in Bible order', () => {
    const ruth = by('ruth'); expect(ruth.n).toBe('Ruth'); expect(spread(ruth)).toContain('Ruth');
    const k = keyChapters(by('joseph'), 5); expect(k).toHaveLength(5);
    const order = k.map((c) => encode(c.book, c.chapter)); expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(findCharacters(people, '')).toHaveLength(people.length);
  });
  it('compares two people from the data only', () => {
    const c = compare(by('jacob'), by('esau')); expect(c.together).toContainEqual({ book: 'Genesis', chapter: 27 }); expect(c.books).toContain('Genesis'); expect(c.family).toEqual(["Esau is Jacob's brother."]);
  });
  it('packs a verse into its chapter', () => expect(chapterOf(encode('Genesis', 27, 4))).toBe(27));
});
