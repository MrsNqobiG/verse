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
  it('turns nearly every reference in the index into a real link', () => {
    let good = 0, bad = 0;
    for (const f of fs.readdirSync('public/data/study/nave')) if (f !== 'index.json') for (const e of Object.values(read(`nave/${f}`) as Record<string, string>)) for (const l of topicLines(e)) for (const r of l.refs) if (parseRef(r.to).length) good++; else bad++;
    expect(good).toBeGreaterThan(50_000); expect(bad / good).toBeLessThan(0.005);
  });
  it('carries the chapter through a list of verses', () => {
    expect(topicLines('-Of the lamb 2SA 12:1-6,9; 13:2')[0]).toEqual({ depth: 0, text: 'Of the lamb', see: undefined, refs: [{ label: '2 Samuel 12:1–6', to: '2 Samuel 12:1' }, { label: '2 Samuel 12:9', to: '2 Samuel 12:9' }, { label: '2 Samuel 13:2', to: '2 Samuel 13:2' }] });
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
