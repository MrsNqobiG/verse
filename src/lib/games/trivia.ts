// The trivia builder (GAM-113): choose where the questions come from and how hard, and the quiz is made from the checked
// question bank and from the KJV text itself. No question is written by a machine (GAM-116): a gap, the next verse and the
// book it came from are all read straight off the page. The same settings and seed always make the same quiz, so a link
// needs to carry nothing else.
import { BOOKS, normText, type Ref } from '../bible';
import { Lots } from './lots';
import { FACTS, LEVELS, type Level } from './content/facts';
import { SAID, SECTIONS } from './content/text';
import { booksIn, sectionOf } from './solo';

export type Kind = 'fact' | 'said' | 'gap' | 'next' | 'book';
export const KINDS: Record<Kind, string> = { fact: 'Did you know', said: 'Who said it', gap: 'Fill the gap', next: 'What comes next', book: 'Which book' };
export const COUNTS = [5, 10, 15] as const;
/** What we call a theme → its name in themes.json (OpenBible.info, CC BY 4.0). The verses are the ones its readers voted for.
 *  Every list was read through on 25 Dec 2026. Lists whose verses don't fit their name are left out ("finding hope" holds Malachi 1:10). */
export const THEMES: Record<string, string> = {
  comfort: 'comfort', courage: 'courage', encouragement: 'encourage', faith: 'faith', family: 'family', forgiveness: 'forgiveness', friendship: 'friendship', generosity: 'generosity',
  grace: 'grace', gratitude: 'thankfulness', healing: 'healing', hope: 'hopelessness', joy: 'joy', kindness: 'kindness', love: 'love', mercy: 'mercy', patience: 'patience', peace: 'peace',
  prayer: 'answered prayer', rest: 'getting rest', trust: 'trust', work: 'work', worship: 'worship god',
};
export type Setup = { from: string; level: Level; count: (typeof COUNTS)[number]; kinds: Kind[]; seed: number };
/** `own` marks a question someone typed in. Nobody has checked it, and the quiz says so. */
export type Trivia = { q: string; a: string; options: string[]; ref: string; quote: string; level: Level; kind: Kind | 'own'; own?: boolean };
type Made = Trivia & { shows: string[] }; // every verse whose words are on screen, so no question answers another
export type Page = { book: string; chapter: number; verses: { verse: number; text: string }[]; only?: number };

// ---------- Where the questions come from ----------
/** "b:Ruth", "s:Gospels", "t:hope" or "all". */
export const PICKABLE = BOOKS.map(([b]) => b).filter((b) => b !== 'Song of Solomon'); // see `allowed`
export const isPlace = (f: string) => f === 'all' || (f[1] === ':' && (f[0] === 'b' ? PICKABLE.includes(f.slice(2)) : f[0] === 's' ? SECTIONS.some(([s]) => s === f.slice(2)) : f[0] === 't' && Object.hasOwn(THEMES, f.slice(2))));
export const placeName = (f: string) => (f === 'all' ? 'The whole Bible' : f[0] === 't' ? f[2].toUpperCase() + f.slice(3) : f.slice(2));
const booksOf = (f: string) => (f[0] === 'b' ? [f.slice(2)] : f[0] === 's' ? booksIn(f.slice(2)).filter((b) => PICKABLE.includes(b)) : PICKABLE);
// Books that tell the same stories, or quote each other, are never offered as wrong answers for one another.
const KIN = [
  ['Joshua', 'Judges', '1 Samuel', '2 Samuel', '1 Kings', '2 Kings', '1 Chronicles', '2 Chronicles', 'Ezra', 'Nehemiah', 'Psalms', 'Isaiah', 'Jeremiah', 'Micah', 'Obadiah', 'Joel', 'Amos', 'Habakkuk'],
  ['Genesis', 'Exodus', 'Leviticus', 'Numbers', 'Deuteronomy', '1 Chronicles', 'Joshua'], ['Proverbs', 'Psalms', 'Job', 'Ecclesiastes'],
  ['Matthew', 'Mark', 'Luke', 'John', 'Acts'], ["Paul's letters", 'Romans', '1 Corinthians', '2 Corinthians', 'Galatians', 'Ephesians', 'Philippians', 'Colossians', '1 Thessalonians', '2 Thessalonians', '1 Timothy', '2 Timothy', 'Titus', 'Philemon', 'Hebrews', '1 Peter'],
  ['1 Peter', '2 Peter', 'Jude', 'James'], ['1 John', '2 John', '3 John', 'John', 'Revelation'],
];
export const kin = (a: string, b: string) => KIN.some((g) => g.includes(a) && g.includes(b));
/** Books this one could be mistaken for, out of the ones the quiz is about: a Gospels quiz that offers Galatians gives itself away. */
const rivals = (book: string, scope: string[]) => { const old = isOld(book), bare = (b: string) => b.replace(/^\d /, ''); return scope.filter((b) => b !== book && isOld(b) === old && !kin(b, book) && bare(b) !== bare(book)); };
const isOld = (b: string) => BOOKS.findIndex(([x]) => x === b) < 39;
/** A theme has no bank of its own, and "which book" needs four that could each be right. */
export const kindsFor = (f: string): Kind[] => {
  const books = f[0] === 't' ? [] : booksOf(f), has = (x: { ref: string }) => books.includes(bookIn(x.ref));
  return (Object.keys(KINDS) as Kind[]).filter((k) => k === 'gap' || k === 'next' || (k === 'fact' ? FACTS.some(has) : k === 'said' ? SAID.some(has) : f[0] === 't' || books.some((b) => rivals(b, books).length >= 3)));
};
const bookIn = (ref: string) => ref.replace(/ \d+:.*$/, '');

// Chapters nobody wants read out at youth group, and words that say the same of a verse anywhere.
const NOT_TONIGHT: Record<string, number[]> = { Genesis: [19, 34, 38], Leviticus: [12, 15, 18, 20], Numbers: [5, 25], Deuteronomy: [22, 23, 28], Judges: [19, 20, 21], Ruth: [3], '2 Samuel': [11, 13, 16], Ezekiel: [16, 23], Hosea: [1, 2, 3], Proverbs: [5, 7] };
const AWKWARD = /whor|harlot|naked|fornicat|adulter|lewd|concubin|ravish|defil|copulat|breast|\bpaps\b|womb|loins|circumcis|foreskin|bastard|\bpiss|dung|menstru|uncleanness|\bl(?:ay|ie|ain|ieth) (?:carnally )?with|went in unto|go(?:ne)? in unto|\bknew his wife|eunuch|stones broken|bowels|rent the|ripped|dash(?:ed)? (?:in pieces|their)|\bslay both|flesh of (?:my|your|their) (?:sons|daughters)|abominat|burn(?:t|ed)? (?:his|their) (?:son|daughter)/i;
export const fine = (text: string) => !AWKWARD.test(text);
export const allowed = (book: string, chapter: number) => book !== 'Song of Solomon' && !NOT_TONIGHT[book]?.includes(chapter);

/** The chapters this quiz reads. For a theme, the one verse in each that the theme is about. */
export function pagesFor(s: Setup, themeRefs: Ref[] = []): { book: string; chapter: number; only?: number }[] {
  if (!s.kinds.some((k) => k === 'gap' || k === 'next' || k === 'book')) return [];
  const l = new Lots(s.seed);
  if (s.from[0] === 't') {
    const seen = new Set<string>();
    return l.shuffle(themeRefs.filter((r) => r.verse && (r.verseEnd ?? r.verse) - r.verse < 5 && allowed(r.book, r.chapter))).filter((r) => { const k = `${r.book} ${r.chapter}:${r.verse}`; return !seen.has(k) && !!seen.add(k); }).slice(0, s.count + 3).map((r) => ({ book: r.book, chapter: r.chapter, only: r.verse }));
  }
  const books = booksOf(s.from), want = books.length === 1 ? 4 : 6;
  const all = (b: string) => Array.from({ length: BOOKS.find(([x]) => x === b)![1] }, (_, i) => i + 1).filter((c) => allowed(b, c));
  if (books.length === 1) return l.pick(all(books[0]), Math.min(want, all(books[0]).length)).map((chapter) => ({ book: books[0], chapter }));
  return l.pick(books.filter((b) => all(b).length), Math.min(want, books.length)).map((book) => ({ book, chapter: l.draw(all(book)) }));
}

// ---------- Making questions from the text ----------
const COMMON = new Set('that this them they thee thou thine their there these those then than unto upon into with from have hath hast shall shalt will wilt were what when where which while whom whose your also even every because therefore wherefore before after against among about above behold said saith saying says went came come cometh being been made make neither both such some many much more most very other another over under until within without again away yea thereof whosoever whatsoever nevertheless should would could might must doth doeth done like same ours mine herself himself themselves yourselves thyself myself itself'.split(' '));
/** The name of God is never the thing to guess, or a wrong answer. */
const HOLY = new Set(['god', 'lord', 'jesus', 'christ', 'holy', 'ghost', 'spirit', 'jehovah', 'almighty', 'father', 'messiah', 'saviour', 'redeemer', 'creator', 'comforter', 'highest', 'satan', 'devil']);
const wordsIn = (t: string) => [...t.matchAll(/[A-Za-z]+(?:[-'’][A-Za-z]+)*/g)].map((m) => ({ w: m[0], at: m.index }));
const tidy = (t: string) => t.replace(/[[\]¶]/g, '').replace(/\s+/g, ' ').trim();
type Word = { w: string; at: number; name: boolean; prev: string };
function blanks(text: string): Word[] {
  const all = wordsIn(text), count = new Map<string, number>(); for (const { w } of all) count.set(w.toLowerCase(), (count.get(w.toLowerCase()) ?? 0) + 1);
  return all.flatMap(({ w, at }, i): Word[] => {
    const low = w.toLowerCase(), opens = at === 0 || /[.?!:;,"“(]\s*$/.test(text.slice(0, at));
    if (w.length < 4 || /['’]/.test(w) || /['’]/.test(text[at + w.length] ?? '') || COMMON.has(low) || HOLY.has(low) || count.get(low)! > 1 || w === w.toUpperCase()) return [];
    const cap = w[0] !== low[0]; if (cap && opens) return []; // a capital here may be only the start of a sentence
    return [{ w, at, name: cap, prev: all[i - 1]?.w.toLowerCase() ?? '' }];
  });
}
const ending = (w: string) => /(?:eth|est|ing|ed|ly|ness|s)$/.exec(w)?.[0] ?? '';
const label = (book: string, c: number, v: number) => `${book} ${c}:${v}`;
/** Some verses are repeated almost word for word (Numbers 7, Psalm 107), so a verse is known by how it starts as well as by where it is. */
const marks = (ref: string, text: string) => [ref, normText(clip(text))];
const usable = (t: string) => { const n = t.split(' ').length; return n >= 8 && n <= 45 && fine(t); };
const clip = (t: string, n = 11) => { const w = t.split(' '); return w.length > n ? `${w.slice(0, n).join(' ').replace(/[,;:.]$/, '')}…` : t; };

type Verse = { book: string; chapter: number; verse: number; text: string };
function gapQ(l: Lots, v: Verse, pool: Word[], level: Level): Made | null {
  const has = new Set(wordsIn(v.text).map((x) => x.w.toLowerCase()));
  const all = blanks(v.text), names = all.filter((x) => x.name), plain = all.filter((x) => !x.name);
  const from = level <= 2 ? (names.length ? names : plain) : level >= 4 && plain.length ? plain : all;
  if (!from.length) return null;
  const pick = l.draw(from), seen = new Set([pick.w.toLowerCase()]);
  const like = l.shuffle(pool.filter((x) => x.name === pick.name && !has.has(x.w.toLowerCase()) && x.w.slice(0, 5).toLowerCase() !== pick.w.slice(0, 5).toLowerCase())).sort((a, b) => far(a, pick) - far(b, pick)).filter((x) => { const k = x.w.toLowerCase(); return !seen.has(k) && !!seen.add(k); });
  if (like.length < 3) return null;
  const ref = label(v.book, v.chapter, v.verse), said = `${v.text.slice(0, pick.at)}_____${v.text.slice(pick.at + pick.w.length)}`;
  return { kind: 'gap', level, shows: marks(ref, v.text), ref, quote: v.text, a: pick.w, options: l.shuffle([pick.w, ...like.slice(0, 3).map((x) => x.w)]), q: `Fill the gap${level <= 2 ? ` (${ref.replace(/^Psalms/, 'Psalm')})` : ''}: “${said}”` };
}
/** Wrong answers that could sit in the gap: ones that follow the same word somewhere ("the", "of"), then the same sort of ending, then about as long. */
const far = (a: Word, b: Word) => (a.prev === b.prev ? 0 : 8) + (ending(a.w) === ending(b.w) ? 0 : 6) + Math.abs(a.w.length - b.w.length);
function nextQ(l: Lots, page: Page, i: number, level: Level, used: Set<string>): Made | null {
  const v = page.verses[i], n = page.verses[i + 1]; if (!n || !usable(v.text) || !fine(n.text)) return null;
  const right = clip(n.text), key = (t: string) => normText(clip(t)), seen = new Set([key(n.text), key(v.text)]);
  if (page.verses.filter((x) => key(x.text) === key(v.text)).length > 1) return null; // a refrain has more than one "next"
  const at = (x: { verse: number }) => label(page.book, page.chapter, x.verse);
  const wrong = l.shuffle(page.verses.filter((x) => x !== v && x !== n && fine(x.text) && !marks(at(x), x.text).some((m) => used.has(m)))).map((x) => ({ t: clip(x.text), shows: marks(at(x), x.text) })).filter(({ t }) => { const k = normText(t); return t.split(' ').length >= 4 && !seen.has(k) && !!seen.add(k); }).slice(0, 3);
  if (wrong.length < 3 || right.split(' ').length < 4) return null;
  return { kind: 'next', level, shows: [...marks(at(v), v.text), ...marks(at(n), n.text), ...wrong.flatMap((w) => w.shows)], ref: at(n), quote: n.text, a: right, options: l.shuffle([right, ...wrong.map((w) => w.t)]), q: `What comes straight after this? “${v.text}”` };
}
function bookQ(l: Lots, v: Verse, level: Level, scope: string[]): Made | null {
  const bare = (b: string) => b.replace(/^\d /, '');
  if (v.verse <= 3 && !isOld(v.book)) return null; // a letter's opening line says who it's to
  const others = rivals(v.book, scope);
  const near = others.filter((b) => sectionOf(b) === sectionOf(v.book)), rest = others.filter((b) => !near.includes(b));
  const wrong = [...l.shuffle(level >= 3 ? near : rest), ...l.shuffle(level >= 3 ? rest : near)].slice(0, 3);
  if (wrong.length < 3 || [v.book, ...wrong].some((b) => v.text.includes(bare(b)))) return null;
  const ref = label(v.book, v.chapter, v.verse);
  return { kind: 'book', level, shows: marks(ref, v.text), ref, quote: v.text, a: v.book, options: l.shuffle([v.book, ...wrong]), q: `Which book is this from? “${v.text}”` };
}

/** "Acts 20:9–10" → both verses. */
const versesIn = (ref: string) => { const m = /^(.+:)(\d+)(?:–(\d+))?$/.exec(ref); return m ? Array.from({ length: +(m[3] ?? m[2]) - +m[2] + 1 }, (_, i) => `${m[1]}${+m[2] + i}`) : [ref]; };
/** The quiz. It may come out shorter than asked for when a small book runs out of good questions; it is never padded. */
export function makeQuiz(s: Setup, pages: Page[]): Trivia[] {
  const used = new Set<string>(), l = new Lots(s.seed ^ 0x2f6e2b1), books = new Set(booksOf(s.from)), theme = s.from[0] === 't';
  const clean = pages.map((p) => ({ ...p, verses: p.verses.map((v) => ({ ...v, text: tidy(v.text) })) }));
  const found = l.shuffle(clean.flatMap((p) => p.verses.filter((v) => fine(v.text)).flatMap((v) => blanks(v.text))));
  const pool = [...found.filter((x) => x.name).slice(0, 200), ...found.filter((x) => !x.name).slice(0, 500)]; // plenty to choose from, and quick on an old phone
  const verses: (Verse & { page: Page; i: number })[] = l.shuffle(clean.flatMap((p) => p.verses.flatMap((v, i) => (usable(v.text) && (!p.only || p.only === v.verse) ? [{ ...v, book: p.book, chapter: p.chapter, page: p, i }] : []))));
  const off = (n: number) => (n > s.level ? n - s.level + 2 : Math.max(0, s.level - 2 - n)); // two levels down is still fair game; harder is the last resort
  const makers: Record<Kind, () => Generator<Made | null>> = {
    fact: function* () { if (!theme) for (const f of l.shuffle(FACTS.filter((x) => books.has(bookIn(x.ref)))).sort((a, b) => off(a.level) - off(b.level))) yield { kind: 'fact', q: f.q, a: f.a, options: l.shuffle([f.a, ...f.wrong]), ref: f.ref, quote: f.quote, level: f.level, shows: versesIn(f.ref) }; },
    said: function* () { if (!theme) for (const x of l.shuffle(SAID.filter((y) => books.has(bookIn(y.ref))))) yield { kind: 'said', q: `Who said: “${x.line}”`, a: x.name, options: l.shuffle([x.name, ...x.wrong]), ref: x.ref, quote: x.quote, level: 2, shows: versesIn(x.ref) }; },
    gap: function* () { for (const v of verses) yield gapQ(l, v, pool, s.level); },
    next: function* () { for (const v of l.shuffle(verses)) yield nextQ(l, v.page, v.i, s.level, used); },
    book: function* () { for (const v of l.shuffle(verses)) yield bookQ(l, v, s.level, [...books]); },
  };
  const kinds = kindsFor(s.from).filter((k) => s.kinds.includes(k)), taps = l.shuffle(kinds).map((k) => makers[k]());
  const out: Trivia[] = [];
  // One of each kind in turn. A verse that has been on screen is spent.
  while (out.length < s.count && taps.length) for (let i = 0; i < taps.length && out.length < s.count; i++) {
    let r = taps[i].next(); while (!r.done && (!r.value || r.value.shows.some((x) => used.has(x)))) r = taps[i].next();
    if (r.done || !r.value) { taps.splice(i--, 1); continue; }
    const { shows, ...q } = r.value; shows.forEach((x) => used.add(x)); out.push(q);
  }
  return l.shuffle(out);
}

// ---------- Sending one to someone ----------
const LETTER: Record<Kind, string> = { fact: 'f', said: 's', gap: 'g', next: 'n', book: 'b' };
export const toCode = (s: Setup) => [s.from, s.level, s.count, s.kinds.map((k) => LETTER[k]).join(''), s.seed.toString(36)].join('~');
/** Anyone can type a link, so everything in it is checked. Nothing in it is ever shown as somebody's words. */
export function fromCode(code: string | null): Setup | null {
  const [from, level, count, kinds, seed, more] = (code ?? '').split('~');
  if (more !== undefined || !from || !seed || !isPlace(from) || !/^[1-5]$/.test(level) || !/^[0-9a-z]{1,7}$/.test(seed)) return null;
  const k = kindsFor(from).filter((x) => kinds.includes(LETTER[x])), n = COUNTS.find((c) => String(c) === count);
  return k.length && n ? { from, level: Number(level) as Level, count: n, kinds: k, seed: parseInt(seed, 36) >>> 0 } : null;
}
export const describe = (s: Setup) => `${placeName(s.from)}, ${LEVELS[s.level - 1]}, ${s.count} questions`;

// ---------- Your own questions, and quizzes you keep ----------
export type Own = { id: string; q: string; a: string; wrong: string[]; ref?: string };
export type Kept = { id: string; name: string; setup: Setup; own: Own[] };
export const TRIVIA_KEY = 'trivia:mine';
/** Why this one can't be used yet, in words, or null when it can. */
export function ownProblem(o: Omit<Own, 'id'>): string | null {
  if (!o.q.trim()) return 'Write the question first.';
  if (!o.a.trim()) return 'It needs a right answer.';
  const w = o.wrong.map((x) => x.trim()).filter(Boolean); if (!w.length) return 'Add at least one wrong answer.';
  return new Set([o.a, ...w].map((x) => x.trim().toLowerCase())).size < w.length + 1 ? 'Two of those answers are the same.' : null;
}
export function withOwn(quiz: Trivia[], own: Own[], seed: number): Trivia[] {
  const l = new Lots(seed + 5);
  return own.length ? l.shuffle([...quiz, ...own.map((o): Trivia => ({ kind: 'own', own: true, q: o.q, a: o.a, options: l.shuffle([o.a, ...o.wrong.filter(Boolean)]), ref: o.ref ?? '', quote: '', level: 1 }))]) : quiz;
}
/** Saved quizzes that still make sense, whatever wrote them. */
export const readKept = (v: unknown): Kept[] => (Array.isArray(v) ? v : []).filter((k: Kept) => !!k && typeof k.id === 'string' && typeof k.name === 'string' && !!k.setup && Array.isArray(k.setup.kinds) && !!fromCode(toCode({ ...k.setup, seed: Number(k.setup.seed) || 1 })) && Array.isArray(k.own));
