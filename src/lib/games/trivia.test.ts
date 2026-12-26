import { describe, expect, it } from 'vitest';
import KJV from './trivia-kjv.fixture.json'; // whole chapters of the KJV, for these tests only
import { normText } from '../bible';
import * as T from './trivia';
import { FACTS } from './content/facts';
import { quoteOk } from './cite';

const text = KJV as Record<string, string[]>;
const page = (key: string, only?: number): T.Page => { const m = /^(.+) (\d+)$/.exec(key)!; return { book: m[1], chapter: +m[2], only, verses: text[key].map((t, i) => ({ verse: i + 1, text: t })) }; };
const verse = (ref: string) => { const m = /^(.+ \d+):(\d+)$/.exec(ref); return m ? text[m[1]]?.[+m[2] - 1] : undefined; };
const setup = (o: Partial<T.Setup> = {}): T.Setup => ({ from: 'all', level: 3, count: 10, kinds: ['gap', 'next', 'book'], seed: 7, ...o });
const many = (o: Partial<T.Setup>, keys: string[], times = 40) => Array.from({ length: times }, (_, i) => T.makeQuiz(setup({ ...o, seed: i + 1 }), keys.map((k) => page(k))));
const PROPHETS = ['Obadiah 1', 'Jonah 1', 'Jonah 2', 'Haggai 1', 'Haggai 2', 'Malachi 1', 'Nahum 1'];

// Thousands of questions are made and checked here, so a busy computer gets longer than the usual five seconds.
describe('questions made from the text (GAM-113)', { timeout: 30_000 }, () => {
  it('every answer is what the verse says', () => {
    for (const q of [...many({ level: 1 }, Object.keys(text)), ...many({ level: 5 }, Object.keys(text))].flat()) {
      expect(q.options).toHaveLength(4); expect(new Set(q.options.map((o) => o.toLowerCase())).size).toBe(4); expect(q.options).toContain(q.a);
      expect(q.quote).toBe(verse(q.ref));
      if (q.kind === 'gap') { const said = /“(.*)”/s.exec(q.q)![1]; expect(said.replace('_____', q.a)).toBe(q.quote); for (const o of q.options) if (o !== q.a) expect(said.replace('_____', o)).not.toBe(q.quote); }
      if (q.kind === 'next') { const m = /^(.+:)(\d+)$/.exec(q.ref)!; expect(q.q).toContain(verse(`${m[1]}${+m[2] - 1}`)); expect(q.quote.startsWith(q.a.replace(/…$/, ''))).toBe(true); }
      if (q.kind === 'book') expect(q.ref.startsWith(q.a)).toBe(true);
    }
  });
  it('no question shows another one its answer', () => {
    for (const quiz of [...many({ from: 'b:Ruth', kinds: ['gap', 'next'], count: 15 }, ['Ruth 1', 'Ruth 2', 'Ruth 4']), ...many({ count: 15 }, ['Numbers 7', 'Mark 14'])]) {
      const seen = quiz.map((o) => normText(`${o.q} ${o.options.join(' ')}`)), told = quiz.map((q) => normText(q.kind === 'next' ? q.a : q.quote));
      quiz.forEach((q, i) => { if (q.kind === 'next' || q.kind === 'gap') for (const [j, s] of seen.entries()) if (j !== i) expect(s).not.toContain(told[i]); });
    }
  });
  it('never leaves half a name or a possessive in a gap', () => {
    const gaps = many({ kinds: ['gap'], count: 15 }, Object.keys(text), 60).flat();
    expect(gaps.length).toBeGreaterThan(200);
    for (const g of gaps) { expect(g.q).not.toMatch(/[-'’]_____|_____[-'’]/); expect(g.options).not.toContain('lehem'); for (const o of g.options) expect(o).not.toMatch(/^(god|lord|jesus|christ|father|spirit|satan|devil)$/i); }
  });
  it('"which book" only offers books the quiz is about, and never one that tells the same story', () => {
    const qs = many({ from: 's:Minor Prophets', kinds: ['book'] }, PROPHETS).flat(); expect(qs.length).toBeGreaterThan(50);
    for (const q of qs) for (const o of q.options) { expect(['Hosea', 'Joel', 'Amos', 'Obadiah', 'Jonah', 'Micah', 'Nahum', 'Habakkuk', 'Zephaniah', 'Haggai', 'Zechariah', 'Malachi']).toContain(o); if (o !== q.a) expect(T.kin(o, q.a)).toBe(false); }
    expect(T.kindsFor('s:Gospels')).not.toContain('book'); expect(T.kindsFor('b:Ruth')).not.toContain('book'); expect(T.kindsFor('t:hope')).toEqual(['gap', 'next', 'book']);
  });
  it('comes out short rather than padded, and the same every time', () => {
    const s = setup({ from: 'b:Obadiah', kinds: ['next'], count: 15 }), a = T.makeQuiz(s, [page('Obadiah 1')]);
    expect(a.length).toBeGreaterThan(0); expect(a.length).toBeLessThan(15); expect(T.makeQuiz(s, [page('Obadiah 1')])).toEqual(a);
    expect(T.makeQuiz(setup(), [])).toEqual([]);
  });
  it('a theme only asks about its own verse in each chapter', () => {
    for (const q of T.makeQuiz(setup({ from: 't:joy', kinds: ['gap', 'book'] }), [page('Philippians 4', 4), page('James 1', 17)])) expect(['Philippians 4:4', 'James 1:17']).toContain(q.ref);
  });
  it('the ready-made questions keep their checked verse, and need no text', () => {
    const qs = T.makeQuiz(setup({ kinds: ['fact', 'said'], count: 15, level: 1 }), []); expect(qs).toHaveLength(15);
    for (const q of qs) expect(quoteOk(q.ref, q.quote)).toBe(true);
    expect(qs.filter((q) => q.kind === 'fact').every((q) => q.level === 1)).toBe(FACTS.filter((f) => f.level === 1).length >= 8);
    expect(T.pagesFor(setup({ kinds: ['fact', 'said'] }))).toEqual([]);
  });
});

describe('which chapters it reads', () => {
  it('leaves out what nobody wants read aloud', () => {
    expect(T.isPlace('b:Song of Solomon')).toBe(false); expect(T.PICKABLE).toHaveLength(65);
    for (let seed = 1; seed < 400; seed++) for (const p of [...T.pagesFor(setup({ seed })), ...T.pagesFor(setup({ seed, from: 'b:Genesis' }))]) expect(T.allowed(p.book, p.chapter)).toBe(true);
    // OpenBible.info's readers put this one under "love".
    expect(T.pagesFor(setup({ from: 't:love' }), [{ book: 'Leviticus', chapter: 20, verse: 13 }])).toEqual([]);
    expect(T.fine('And Tamar put ashes on her head, and rent her garment')).toBe(true); expect(T.fine('the harlot sat by the way')).toBe(false);
  });
  it('skips whole chapters listed under a theme, whose first verse is not about it', () => {
    expect(T.pagesFor(setup({ from: 't:comfort' }), [{ book: 'Matthew', chapter: 5, verse: 1, verseEnd: 48 }, { book: 'Matthew', chapter: 5, verse: 4 }])).toEqual([{ book: 'Matthew', chapter: 5, only: 4 }]);
  });
});

describe('sending and keeping', () => {
  it('a link holds the settings and nothing else', () => {
    for (const from of ['all', 'b:1 Samuel', "s:Paul's letters", 't:hope']) { const s = setup({ from, kinds: T.kindsFor(from), seed: 123456 }); expect(T.fromCode(T.toCode(s))).toEqual(s); }
  });
  it('turns away a link that has been played with', () => {
    for (const bad of [null, '', 'all', 'all~3~10~g', 'b:Hezekiah~3~10~g~a', 'b:Song of Solomon~3~10~g~a', 't:constructor~3~10~g~a', 'all~9~10~g~a', 'all~3~11~g~a', 'all~3~10~~a', 'all~3~10~g~a~more', 'all~3~10~g~<b>', 'b:Ruth~3~10~b~a']) expect(T.fromCode(bad)).toBeNull();
  });
  it('your own questions are marked as yours, and say what is missing', () => {
    expect(T.ownProblem({ q: '', a: 'x', wrong: ['y'] })).toMatch(/question/); expect(T.ownProblem({ q: 'q', a: ' ', wrong: ['y'] })).toMatch(/right answer/); expect(T.ownProblem({ q: 'q', a: 'x', wrong: ['', ' '] })).toMatch(/wrong/); expect(T.ownProblem({ q: 'q', a: 'x', wrong: ['X'] })).toMatch(/same/); expect(T.ownProblem({ q: 'q', a: 'x', wrong: ['y', ''] })).toBeNull();
    const quiz = T.withOwn([], [{ id: '1', q: 'Who runs the sound desk?', a: 'Thabo', wrong: ['Lerato', ''] }], 3);
    expect(quiz).toMatchObject([{ own: true, kind: 'own', a: 'Thabo', ref: '', quote: '' }]); expect(quiz[0].options.sort()).toEqual(['Lerato', 'Thabo']);
  });
  it('reads back only quizzes that still make sense', () => {
    const good = { id: 'a', name: 'Youth', setup: setup(), own: [] };
    expect(T.readKept([good, null, { id: 'b' }, { ...good, setup: { ...good.setup, from: 'b:Nope' } }, { ...good, own: 'x' }])).toEqual([good]); expect(T.readKept('junk')).toEqual([]);
  });
});
