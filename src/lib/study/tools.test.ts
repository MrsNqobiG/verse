import zlib from 'node:zlib';
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { docxText, findQuotes, findRefs, xmlText, type Corpus } from './document';
import { cardRef, due, hide, join, newCard, review, suggestion, thisWeek, withCard, type Card } from './cards';
import { addNode, backing, connect, newMap, nudge, outline, place, removeNode } from './mapping';
import { forGroup, kindOf, newQ, sortQs } from './questions';
import { buildSession, LENGTHS, levelFor, QUESTIONS, resumeAt, sections, stage, type Level } from './session';
import { learned, logLine, needsRest, openSkills, refresher, rhythm, trim, weekOf, yearRecap, type Activity } from './growth';

const T = '2026-12-22';
describe('memory cards', () => {
  it('spaces right answers out and brings misses back tomorrow', () => {
    const one = withCard([], 'John 3:16', T)!; expect(one).toHaveLength(1); expect(withCard(one, 'John 3:16', '2030-01-01')).toBeNull(); expect(withCard(one, 'John 3:17', T)).toHaveLength(2);
    expect(cardRef({ book: 'Psalms', chapter: 23, verse: 1, verseEnd: 3 })).toBe('Psalms 23:1-3');
    let c = newCard('John 3:16', T); const gaps: number[] = [];
    for (let i = 0; i < 12; i++) { c = review(c, true, T); gaps.push(c.every); }
    expect(gaps.slice(0, 4)).toEqual([1, 3, 7, 15]); expect(gaps[11]).toBe(180);
    expect(review(c, false, T)).toMatchObject({ due: '2026-12-23', every: 0, right: 0, wrong: 1 });
    expect(review(newCard('x', '2026-12-31'), true, '2026-12-31').due).toBe('2027-01-01');
  });
  it('offers a join after three right and a deeper look after three misses (STU-016)', () => {
    const run = (ok: boolean) => { let c: Card = newCard('a', T); const out = []; for (let i = 0; i < 3; i++) { c = review(c, ok, T); out.push(suggestion(c)); } return out; };
    expect(run(true)).toEqual([null, null, 'join']); expect(run(false)).toEqual([null, null, 'deeper']);
    const j = join(newCard('a', T), newCard('b', T), ' Why both? ', T); expect(j).toMatchObject({ ref: 'a; b', front: 'Why both?' }); expect(suggestion({ ...j, right: 3 })).toBeNull();
  });
  it('shows what is due, and counts a week', () => {
    expect(due([{ ...newCard('b', T), due: '2026-12-23' }, newCard('a', T)], T).map((c) => c.ref)).toEqual(['a']);
    expect(thisWeek({ [T]: 5, '2026-12-16': 3, '2026-12-15': 50 }, T)).toBe(8);
  });
  it('hides more as you go, never everything at the start', () => { const n = (l: number) => hide('For God so loved the world that he gave', l).filter((w) => w.hidden).length; expect(n(0)).toBe(0); expect(n(1)).toBeLessThan(n(2)); expect(n(2)).toBeLessThan(n(3)); });
});

describe('verses in a document', () => {
  const say = (d: string) => findRefs(d).map((f) => `${f.book} ${f.chapter}${f.verse ? `:${f.verse}` : ''}${f.verseEnd ? `-${f.verseEnd}` : ''}`);
  it('reads references as people write them', () => {
    expect(say('See John 3:16, 1 Cor. 13:4-7 and Rom 8. Also II Timothy 3:16 and Song of Solomon 2:1.')).toEqual(['John 3:16', '1 Corinthians 13:4-7', 'Romans 8', '2 Timothy 3:16', 'Song of Solomon 2:1']);
  });
  it('does not see verses in clock times, scores or chapters that do not exist', () => { expect(say('We met at 10:30. Table 5 is ours. He Is 5 today. John 99:1. Room 12')).toEqual([]); });
  const kjv: Corpus = { John: [[], [], [...Array(15).fill('And it came to pass that he went'), 'For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life.']], Psalms: [['The LORD is my shepherd; I shall not want.']] };
  it('finds a quote and a near quote, and leaves plain speech alone', () => {
    const q = findQuotes('For God so loved the world that he gave his only begotten Son. My shepherd is the Lord and I shall not want anything. The car needs new tyres before the long trip on Friday.', kjv);
    expect(q[0]).toMatchObject({ how: 'quoted' }); expect(q[0].candidates[0]).toMatchObject({ book: 'John', chapter: 3, verse: 16 });
    expect(q.some((x) => /tyres/.test(x.snippet))).toBe(false);
    expect(findQuotes('', kjv)).toEqual([]);
  });
  const zip = (name: string, body: string, method: 0 | 8) => {
    const raw = Buffer.from(body), data = method ? zlib.deflateRawSync(raw) : raw, n = Buffer.from(name);
    const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(method, 8); local.writeUInt16LE(n.length, 26);
    const cen = Buffer.alloc(46); cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE(method, 10); cen.writeUInt32LE(data.length, 20); cen.writeUInt32LE(raw.length, 24); cen.writeUInt16LE(n.length, 28);
    const at = 30 + n.length + data.length, end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(1, 8); end.writeUInt16LE(1, 10); end.writeUInt32LE(46 + n.length, 12); end.writeUInt32LE(at, 16);
    const all = Buffer.concat([local, n, data, cen, n, end]); return all.buffer.slice(all.byteOffset, all.byteOffset + all.length) as ArrayBuffer;
  };
  it('reads a Word file, packed or not, and refuses anything else', async () => {
    const xml = '<w:p><w:r><w:t>John 3:16 &amp; more</w:t></w:r></w:p><w:p><w:t>Next</w:t></w:p>';
    for (const m of [0, 8] as const) expect(await docxText(zip('word/document.xml', xml, m))).toBe('John 3:16 & more\nNext');
    await expect(docxText(zip('other.xml', xml, 8))).rejects.toThrow('not-docx'); await expect(docxText(new ArrayBuffer(5))).rejects.toThrow('not-docx');
    expect(xmlText('a<w:tab/>b&amp;lt;')).toBe('a b&lt;');
  });
});

describe('questions', () => {
  it('puts why and connect questions first, answered ones last', () => {
    expect([kindOf('Why did Esau sell it?'), kindOf('How does this connect to Exodus?'), kindOf('Where is Jericho?')]).toEqual(['why', 'connect', 'other']);
    const a = newQ('Where is Jericho?', 'Luke 19', 3), b = newQ(' Why a tree? ', 'Luke 19', 1), c = { ...newQ('Why now?', 'Luke 19', 9), answer: 'x' };
    expect(sortQs([a, c, b]).map((q) => q.text)).toEqual(['Why a tree?', 'Where is Jericho?', 'Why now?']); expect(forGroup([a, c, b])).toBe('• Why a tree? (Luke 19)\n• Where is Jericho? (Luke 19)');
  });
});

describe('the map', () => {
  const m0 = [['a', 'Zacchaeus'], ['b', 'The tree'], ['c', 'The crowd']].reduce((m, [id, text]) => addNode(m, { text }, id), newMap('Luke 19', 'Luke 19', 1));
  it('gives every note its own spot', () => { expect(new Set(m0.nodes.map((n) => `${n.x},${n.y}`)).size).toBe(3); expect(place([])).toEqual({ x: 18, y: 12 }); });
  it('joins two notes once, whichever way round, and never a note to itself', () => {
    const m = connect(connect(m0, 'a', 'b', 'he climbed it'), 'b', 'a', 'he could see.'); expect(m.edges).toEqual([{ a: 'b', b: 'a', why: 'he could see.' }]);
    expect(connect(m, 'a', 'a', '')).toBe(m); expect(connect(m, 'a', 'zz', '')).toBe(m);
    expect(removeNode({ ...m, key: 'a' }, 'a')).toMatchObject({ edges: [], key: undefined });
    expect(nudge(m, 'a', -500, -500).nodes[0]).toMatchObject({ x: 14, y: 8 });
  });
  it('says the whole map in words (ACC-010)', () => {
    const m = { ...connect(m0, 'a', 'b', 'he was short.'), key: 'b' }; m.nodes = m.nodes.map((n) => (n.id === 'c' ? { ...n, group: 'People' } : n));
    expect(outline(m)).toEqual(['Key verse: The tree.', 'People: The crowd.', 'Not grouped yet: Zacchaeus; The tree.', 'Zacchaeus connects to The tree, because he was short.']); expect(outline(newMap('', '', 1))).toEqual(['Nothing on this map yet.']);
  });
  it('never calls a link wrong (STU-007)', () => {
    const n = (ref?: string) => ({ id: 'x', text: '', x: 0, y: 0, ref }), links = { 'John 1:1': [{ book: 'Genesis', chapter: 1, verse: 1, endVerse: 3, votes: 9 }] };
    expect(backing(n('Genesis 1:2'), n('John 1:1'), links)).toBe('backed'); expect(backing(n('Genesis 1:4'), n('John 1:1'), links)).toBe('idea'); expect(backing(n(), n(), links)).toBe('idea');
  });
});

describe('the guided session', () => {
  const H = JSON.parse(fs.readFileSync('public/data/study/headings.json', 'utf8'));
  it('covers every verse once, in short parts', () => {
    for (const [book, chapter, last] of [['Luke', 19, 48], ['Psalms', 119, 176], ['Genesis', 27, 46], ['Obadiah', 1, 21]] as const) {
      const s = sections(chapter, last, H[book]); expect(s.flatMap((x) => Array.from({ length: x.to - x.from + 1 }, (_, i) => x.from + i))).toEqual(Array.from({ length: last }, (_, i) => i + 1));
      expect(Math.max(...s.map((x) => x.to - x.from + 1))).toBeLessThanOrEqual(14);
    }
    expect(sections(1, 3, undefined)).toEqual([{ from: 1, to: 3, heading: undefined }]);
  });
  it('starts with a look ahead, ends with looking back, and grows with the time', () => {
    const s = sections(19, 48, H.Luke), n = LENGTHS.map((l) => buildSession({ length: l.id, level: 2, sections: s }));
    for (const x of n) { expect(stage(x[0])).toBe('BEFORE'); expect(stage(x[x.length - 1])).toBe('AFTER'); expect(x.some((k) => k.kind === 'digest')).toBe(true); }
    for (let i = 1; i < n.length; i++) expect(n[i].length).toBeGreaterThan(n[i - 1].length);
    expect(buildSession({ length: '15', level: 1, sections: [] })).toHaveLength(2);
  });
  it('asks questions, and never answers them', () => { for (const l of [1, 2, 3, 4, 5] as Level[]) for (const q of QUESTIONS[l]) expect(q).toMatch(/\?$/); });
  it('remembers a level per book and the exact step', () => {
    expect(levelFor('Romans', 2, { Romans: 5 })).toBe(5); expect(levelFor('Luke', 2, { Romans: 5 })).toBe(2);
    const saved = { ref: 'Luke 19', length: '15' as const, at: 4, answers: {}, started: 1 }; expect(resumeAt(saved, 'Luke 19', 9)).toBe(4); expect(resumeAt(saved, 'Luke 19', 3)).toBe(2); expect(resumeAt(saved, 'John 1', 9)).toBe(0); expect(resumeAt(null, 'John 1', 9)).toBe(0);
  });
});

describe('growth', () => {
  const a = (day: string, x: Partial<Activity> = {}): Activity => ({ day, at: 0, ref: 'Romans 8', mins: 25, kind: 'session', ...x });
  it('writes the log line the spec asks for (STU-101)', () => {
    expect(logLine(a(T, { connections: 12, questions: 3, cards: 5 }))).toBe('Studied Romans 8 · 25 min · mapped 12 connections · 3 questions · 5 cards'); expect(logLine(a(T, { mins: 0.2, questions: 1 }))).toBe('Studied Romans 8 · 1 question'); expect(logLine(a(T, { kind: 'rest' }))).toBe('Rested');
  });
  it('opens skills one at a time and offers a refresher after three weeks', () => {
    expect(openSkills([])).toEqual(['grouping']); expect(openSkills([1, 2, 3].map(() => a(T, { skill: 'grouping' })))).toEqual(['grouping', 'connecting']);
    expect(refresher([a('2026-11-20', { skill: 'grouping' }), a(T, { skill: 'connecting' })], T)).toBe('grouping'); expect(refresher([a(T, { skill: 'grouping' })], T)).toBeNull();
  });
  it('forgives quiet days and counts rest (STU-105, STU-124)', () => {
    const d = (n: number) => `2026-12-${String(n).padStart(2, '0')}`;
    expect(rhythm([a(d(21)), a(d(20)), a(d(18)), a(d(17), { kind: 'rest' })], T)).toEqual({ days: 4, resting: false }); expect(rhythm([], T).days).toBe(0); expect(rhythm([a(T, { kind: 'rest' })], T)).toEqual({ days: 1, resting: true });
  });
  it('suggests rest only when the week was heavy and low (STU-123)', () => {
    const heavy = [16, 17, 18, 19, 20].map((n) => a(`2026-12-${n}`, { mins: 130 })); expect(needsRest(heavy, ['2026-12-19', '2026-12-20'], T)).toBe(true); expect(needsRest(heavy, [], T)).toBe(false); expect(needsRest([], ['2026-12-19', '2026-12-20'], T)).toBe(false);
  });
  it('sums up learning and the year', () => {
    expect(learned([a(T)], { cardsKnown: 2, maps: 1, connections: 3, chaptersRead: ['1 John 1', '1 John 2', 'Mark 1:1–8'] })).toEqual({ cardsKnown: 2, maps: 1, connections: 3, books: 2, sessions: 1 });
    expect(yearRecap([a(T), a(T, { ref: '1 John 2', connections: 2 }), a('2025-01-01'), a('2026-01-05'), a('2026-01-06', { kind: 'rest' })], '2026')).toMatchObject({ days: 2, books: 2, topBook: 'Romans', connections: 2, rest: 1 }); expect(yearRecap([], '2026').topBook).toBeNull();
    expect(weekOf(T)).toBe('2026-12-21'); expect(weekOf('2026-12-27')).toBe('2026-12-21'); expect(trim([a('2020-01-01'), a(T)], T)).toHaveLength(1);
  });
});
