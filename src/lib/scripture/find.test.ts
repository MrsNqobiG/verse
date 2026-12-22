import { describe, expect, it } from 'vitest';
import { digits, spokenRefs } from './spoken';
import { Fuzzy, heardWell, run, stem, type Doc } from './fuzzy';
import { clock, Sermon, windows } from './sermon';
import { matchNames, readRefs, subject, themesFrom, themesOf } from './themes';
import { rankStories, unpackWords, type Index } from './story';
import { existsSync, readFileSync } from 'node:fs';
import { eventsIn, EVENTS, findEvents, passageLabel, within } from './parallels';
import { ENGINE, ENGINE_FILE, sha256, trusted } from './engine';
import { cellFor, chaptersBeside, leftOut } from './align';
import { cardAlt, cardCredit, fit, verseLink, wrap } from './card';
import { refLabel } from '../bible';

const said = (t: string) => spokenRefs(t).map(refLabel);
describe('spoken references (BIB-031, BIB-036)', () => {
  it('reads numbers as people say them', () => {
    expect(digits('three sixteen')).toBe('3 16'); expect(digits('twenty three')).toBe('23'); expect(digits('one hundred and nineteen')).toBe('119'); expect(digits('chapter eight verse twenty-eight')).toBe('chapter 8 verse 28');
  });
  it('finds references in running speech', () => {
    expect(said('turn with me to John three sixteen please')).toEqual(['John 3:16']);
    expect(said('First Corinthians chapter 13 verses 4 to 7')).toEqual(['1 Corinthians 13:4–7']);
    expect(said('Psalm 23 and then Romans 8 28')).toEqual(['Psalm 23', 'Romans 8:28']);
    expect(said('second Timothy one seven')).toEqual(['2 Timothy 1:7']);
    expect(said('song of songs chapter two')).toEqual(['Song of Solomon 2']);
    expect(said('John 316')).toEqual(['John 3:16']);
  });
  it('is not fooled by ordinary sentences', () => {
    for (const t of ['John has three children', 'Mark 5 of the students', 'numbers 12 people came', 'he acts 20 years younger', 'nothing here']) expect(said(t), t).toEqual([]);
  });
});
const KJV: Doc[] = [['John', 3, 16, 'For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life.'], ['Psalms', 23, 1, 'The LORD is my shepherd; I shall not want.'], ['Psalms', 23, 2, 'He maketh me to lie down in green pastures: he leadeth me beside the still waters.'], ['Romans', 8, 28, 'And we know that all things work together for good to them that love God, to them who are the called according to his purpose.'], ['John', 11, 35, 'Jesus wept.'], ['Matthew', 5, 9, 'Blessed are the peacemakers: for they shall be called the children of God.'], ['1 John', 4, 9, 'In this was manifested the love of God toward us, because that God sent his only begotten Son into the world, that we might live through him.']].map(([book, chapter, verse, text]) => ({ v: 'KJV', book, chapter, verse, text }) as Doc);
const index = () => { const f = new Fuzzy(); f.add(KJV); return f; };
describe('half-remembered words (BIB-033)', () => {
  it('brings old and new word forms together', () => { for (const [a, b] of [['believeth', 'believes'], ['leadeth', 'leads'], ['pastures', 'pasture'], ['loved', 'love'], ['blessed', 'bless']]) expect(stem(a), a).toBe(stem(b)); });
  it('finds a verse in modern or muddled wording, and gives more than one', () => {
    const f = index(); expect(f.size).toBe(7);
    const m = f.search('God loved the world so much he gave his only son'); expect(refLabel(m[0])).toBe('John 3:16'); expect(m.length).toBeGreaterThan(1);
    expect(refLabel(f.search('he leads me by still waters in green pasture')[0])).toBe('Psalm 23:2');
    expect(f.search('')).toEqual([]); expect(f.search('spreadsheet quarterly forecast')).toEqual([]);
  });
  it('one verse appears once, with its closest wording', () => {
    const f = index(); f.add([{ v: 'WEB', book: 'John', chapter: 3, verse: 16, text: 'For God so loved the world, that he gave his only born Son, that whoever believes in him should not perish, but have eternal life.' }]);
    const m = f.search('whoever believes in him should not perish but have eternal life'); expect(m[0].v).toBe('WEB'); expect(m.filter((x) => x.book === 'John' && x.verse === 16)).toHaveLength(1);
  });
  it('measures word order', () => { expect(run(['a', 'b', 'c'], ['a', 'x', 'b', 'c'])).toBe(1); expect(run(['c', 'b', 'a'], ['a', 'b', 'c'])).toBeCloseTo(1 / 3); });
});
describe('live listening (BIB-036)', () => {
  it('lists named and read verses once each, with the time', async () => {
    const f = index(); const s = new Sermon(async (w) => f.search(w), 0);
    await s.hear('Good morning church, open your Bibles to Romans chapter eight verse twenty eight', 5000);
    await s.hear('and we know that all things work together for good to them that love God', 65_000);
    await s.hear('we had a wonderful lunch on Sunday with the family and the dog ran off', 90_000);
    expect(s.list.map((h) => [refLabel(h.ref), h.how, clock(h.at)])).toEqual([['Romans 8:28', 'named', '0:05']]);
    await s.hear('for God so loved the world that he gave his only begotten son that whosoever believes', 300_000);
    expect(refLabel(s.list[1].ref)).toBe('John 3:16'); expect(s.list[1].how).toBe('read');
  });
  it('cuts long speech into overlapping windows', () => { expect(windows(Array.from({ length: 40 }, (_, i) => `w${i}`)).length).toBeGreaterThan(2); expect(windows(['too', 'short'])).toEqual([]); });
  it('is not sure on small talk', () => { const f = index(); const [m, n] = f.search('God is so good to all of us'); expect(!!m && heardWell('God is so good to all of us', m, n)).toBe(false); });
});
describe('themes (BIB-032)', () => {
  it('keeps the subject of the question', () => { expect(subject('verses about fear')).toBe('fear'); expect(subject('What does the Bible say about being afraid?')).toBe('being afraid'); });
  it('names topics best first and reads their references', () => {
    expect(matchNames(['FEAR OF GOD', 'FEAR', 'FEASTS'], 'verses about fear')).toEqual(['FEAR', 'FEAR OF GOD']);
    expect(readRefs('18.23.1-6 42.3.16 1.6 99.1.1').map(refLabel)).toEqual(['Psalm 23:1–6', 'John 3:16', 'Exodus 6']);
    const t = themesFrom([{ FEAR: [[['Guilty', '0.3.8']], ['CONVICTION']] }, { fear: '22.41.10' }], 'fear');
    expect(t.map((x) => [x.source, x.name])).toEqual([['open', 'fear'], ['nave', 'Fear']]);
  });
});
describe('tell the story (BIB-034)', () => {
  const ix: Index = { size: 2, model: 'm', vecs: new Int8Array([120, 0, 0, 120, 90, 90]), parts: [['LUK', 19, 1, 10, 'Jesus and Zacchaeus'], ['JON', 1, 17, 17, 'The Great Fish'], ['ACT', 2, 1, 13, 'The Holy Spirit at Pentecost']] };
  it('ranks by meaning and never gives one answer when others are close', () => { const r = rankStories(ix, 'climbed a tree', [1, 0]); expect(r[0].title).toBe('Jesus and Zacchaeus'); expect(r).toHaveLength(2); });
  it('works from the headings before the model is there', () => { expect(rankStories(ix, 'swallowed by a great fish', null).map((r) => r.code)).toEqual(['JON']); });
});
describe('parallel accounts (BIB-025)', () => {
  it('puts the feeding of the five thousand in all four Gospels', () => { const e = findEvents('feeding five thousand')[0]; expect(e.passages.map((p) => p.book)).toEqual(['Matthew', 'Mark', 'Luke', 'John']); expect(passageLabel(e.passages[0])).toBe('Matthew 14:13–21'); expect(eventsIn('John', 6)).toContain(e); });
  it('covers Kings and Chronicles, and every passage is real', () => { expect(EVENTS.some((e) => e.group === 'kings' && e.passages.some((p) => p.book === '2 Chronicles'))).toBe(true); for (const e of EVENTS) { expect(e.passages.length).toBeGreaterThan(1); for (const p of e.passages) expect(p.book && p.verse > 0 && p.endChapter >= p.chapter).toBe(true); } });
  it('knows which verses belong', () => { const p = { book: 'John', chapter: 6, verse: 5, endChapter: 7, endVerse: 2 }; expect(within(p, 6, 4)).toBe(false); expect(within(p, 6, 71)).toBe(true); expect(within(p, 7, 3)).toBe(false); });
});
describe('compare lines up by words, not numbers (BIB-024)', () => {
  it('reads Douay Psalm 22 beside King James Psalm 23', () => {
    expect(chaptersBeside('kjv', 'dra', 'Psalms', 23, [1, 2, 3])).toEqual([22]);
    expect(cellFor('kjv', 'dra', { book: 'Psalms', chapter: 23, verse: 1 }, (c) => (c === 22 ? [{ verse: 1, text: 'The Lord ruleth me' }] : undefined))).toEqual({ text: 'The Lord ruleth me', at: '22:1' });
  });
  it('says why a verse is missing', () => {
    expect(cellFor('kjv', 'bsb', { book: 'Matthew', chapter: 17, verse: 21 }, () => [])).toEqual({ gap: expect.stringMatching(/early manuscripts/) });
    expect(cellFor('kjv', 'byz', { book: 'Genesis', chapter: 1, verse: 1 }, () => [])).toEqual({ gap: 'BYZ doesn\'t include Genesis.' });
    expect(leftOut('bsb', 'Matthew', 17, [20, 22, 27], ['MAT 17:21', 'MAT 18:11'])).toEqual([21]);
  });
});
describe('verse cards (BIB-040)', () => {
  const w = (s: string, size = 10) => s.length * size * 0.5;
  it('wraps and fits', () => { expect(wrap('one two three four', 50, (s) => s.length * 10)).toEqual(['one', 'two', 'three', 'four']); const f = fit('word '.repeat(60), 900, 500, w); expect(f.lines.length * f.size * 1.36).toBeLessThanOrEqual(500); });
  it('describes the card, links back and carries the licence', () => {
    const ref = { book: 'Psalms', chapter: 23, verse: 1 };
    expect(cardAlt('The LORD is my shepherd', ref, 'kjv')).toBe('The LORD is my shepherd Psalm 23:1, King James Version.');
    expect(verseLink('https://x.test', ref, 'kjv')).toBe('https://x.test/bible?ref=Psalm%2023%3A1&v=kjv');
    expect(cardCredit('kjv')).toBe(''); expect(cardCredit('lsv')).toMatch(/Covenant Press, CC BY-SA/);
  });
});

describe('themes of a verse (BIB-020, BIB-032)', () => {
  it('names the themes that list the verse, highest ranked first, and counts ranges', () => {
    const open = { fear: '18.23.4 42.3.16', love: '42.3.16-17 18.23.4', hope: '44.8.28', whole: '42.3' };
    expect(themesOf(open, { book: 'John', chapter: 3, verse: 16 })).toEqual(['love', 'fear']);
    expect(themesOf(open, { book: 'John', chapter: 3, verse: 17 })).toEqual(['love']);
    expect(themesOf(open, { book: 'Tobit', chapter: 1, verse: 1 })).toEqual([]);
    expect(themesOf(open, { book: 'John', chapter: 3 })).toEqual([]);
  });
});

describe('stories by their words (BIB-034)', () => {
  it('unpacks each section and weighs rare words above common ones', () => {
    const { words, rare } = unpackWords(['tree', 'climb', 'said'], Uint16Array.from([2, 0, 2, 0, 1, 2, 2, 1, 2]));
    expect(words.map((s) => [...s])).toEqual([['tree', 'said'], [], ['said'], ['climb', 'said']]);
    expect(rare.get('tree')!).toBeGreaterThan(rare.get('said')!);
  });
  it('finds Zacchaeus in the shipped index from the words alone', () => {
    const at = 'public/data/bible/'; expect(existsSync(`${at}passage-words.bin`)).toBe(true);
    const raw = readFileSync(`${at}passage-words.bin`), d = JSON.parse(readFileSync(`${at}passages.json`, 'utf8'));
    const w = unpackWords(JSON.parse(readFileSync(`${at}passage-words.json`, 'utf8')), new Uint16Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength)));
    expect(w.words).toHaveLength(d.parts.length);
    const ix = { ...d, vecs: new Int8Array(0), ...w } as Index;
    expect(rankStories(ix, 'Zacchaeus', null)[0]).toMatchObject({ code: 'LUK', chapter: 19 });
    // Someone climbs in 1 Samuel 14 too, so words alone only bring it into the list; meaning puts it first (e2e/bible.spec.ts).
    expect(rankStories(ix, 'the guy who climbed a tree to see Jesus', null).map((f) => `${f.code} ${f.chapter}`)).toContain('LUK 19');
  });
});

describe('the story search engine is the one we expect (BIB-034)', () => {
  const store = (init: Record<string, string> = {}) => { const m = new Map(Object.entries(init)); return { m, match: async (u: string) => (m.has(u) ? new Response(m.get(u)) : undefined), put: async (u: string, r: Response) => void m.set(u, await r.text()), delete: async (u: string) => m.delete(u) } as unknown as Pick<Cache, 'match' | 'put' | 'delete'> & { m: Map<string, string> }; };
  const sum = (t: string) => sha256(new TextEncoder().encode(t));
  it('matches the installed package', async () => {
    for (const k of ['mjs', 'wasm'] as const) expect(await sha256(readFileSync(`node_modules/@huggingface/transformers/dist/${ENGINE_FILE}.${k}`))).toBe(ENGINE[k]);
  });
  it('refuses a changed download and keeps nothing of it', async () => {
    const c = store(); await expect(trusted('u', await sum('good'), c, async () => new Response('bad'))).rejects.toThrow(); expect(c.m.size).toBe(0);
  });
  it('replaces a kept copy that has been changed, and needs no network for a good one', async () => {
    const c = store({ u: 'bad' }); const b = await trusted('u', await sum('good'), c, async () => new Response('good')); expect(new TextDecoder().decode(b)).toBe('good');
    await expect(trusted('u', await sum('good'), c, async () => { throw new Error('offline'); })).resolves.toBeInstanceOf(ArrayBuffer);
  });
});
