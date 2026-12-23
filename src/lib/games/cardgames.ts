// Card game engines: Patience of Job (GAM-079), Bible Snap (GAM-077), Pairs (GAM-078), Fishers of Men (GAM-075),
// Bible Families (GAM-076) and Amen! (GAM-074). Pure functions over plain data so they are easy to test and to
// send over Firestore later. Every shuffle goes through the seeded lots (GAM-002).
import { Lots } from './lots';
import { WORDS } from './content/text';
import { PAIRS, FISH_SETS, FAMILIES, type CardSet, type Pair } from './content/cards';

// ---------------------------------------------------------------- Patience of Job (Klondike) ----------
export type Suit = 0 | 1 | 2 | 3; // ♠ ♥ ♦ ♣
export type PCard = { r: number; s: Suit; up: boolean };
export const SUITS = ['♠', '♥', '♦', '♣'] as const;
export const SUIT_NAMES = ['spades', 'hearts', 'diamonds', 'clubs'] as const;
export const RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const red = (s: Suit) => s === 1 || s === 2;
export const cardName = (c: PCard) => `${['', 'Ace', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Jack', 'Queen', 'King'][c.r]} of ${SUIT_NAMES[c.s]}`;

export type Patience = { stock: PCard[]; waste: PCard[]; found: PCard[][]; tab: PCard[][]; moves: number };
export function deal(seed: number): Patience {
  const deck: PCard[] = [];
  for (let s = 0; s < 4; s++) for (let r = 1; r <= 13; r++) deck.push({ r, s: s as Suit, up: false });
  const d = new Lots(seed).shuffle(deck);
  const tab: PCard[][] = [];
  let k = 0;
  for (let i = 0; i < 7; i++) { tab.push(d.slice(k, k + i + 1).map((c, j) => ({ ...c, up: j === i }))); k += i + 1; }
  return { stock: d.slice(k), waste: [], found: [[], [], [], []], tab, moves: 0 };
}
const top = <T,>(a: T[]) => a[a.length - 1];
export const onTableau = (c: PCard, pile: PCard[]) => { const t = top(pile); return t ? t.up && red(t.s) !== red(c.s) && t.r === c.r + 1 : c.r === 13; };
export const onFoundation = (c: PCard, pile: PCard[]) => { const t = top(pile); return t ? t.s === c.s && t.r + 1 === c.r : c.r === 1; };
const flip = (pile: PCard[]) => { const t = top(pile); if (t && !t.up) pile[pile.length - 1] = { ...t, up: true }; };
const clone = (g: Patience): Patience => ({ stock: [...g.stock], waste: [...g.waste], found: g.found.map((f) => [...f]), tab: g.tab.map((t) => [...t]), moves: g.moves });

/** Turn one card from the stock, or turn the waste back over when the stock is empty. */
export function draw(g: Patience): Patience {
  const n = clone(g);
  if (n.stock.length) n.waste.push({ ...n.stock.pop()!, up: true });
  else { n.stock = n.waste.reverse().map((c) => ({ ...c, up: false })); n.waste = []; }
  n.moves++; return n;
}
/** Where a run can come from: the waste, a foundation, or a tableau column from card index i down. */
export type From = { kind: 'waste' } | { kind: 'found'; i: number } | { kind: 'tab'; i: number; at: number };
export type To = { kind: 'found'; i: number } | { kind: 'tab'; i: number };
export function moving(g: Patience, f: From): PCard[] {
  if (f.kind === 'waste') return g.waste.length ? [top(g.waste)] : [];
  if (f.kind === 'found') return g.found[f.i].length ? [top(g.found[f.i])] : [];
  const col = g.tab[f.i]; return col[f.at]?.up ? col.slice(f.at) : [];
}
export function move(g: Patience, f: From, t: To): Patience | null {
  const run = moving(g, f); if (!run.length) return null;
  if (t.kind === 'found') { if (run.length !== 1 || !onFoundation(run[0], g.found[t.i])) return null; }
  else { if (f.kind === 'tab' && f.i === t.i) return null; if (!onTableau(run[0], g.tab[t.i])) return null; }
  const n = clone(g);
  if (f.kind === 'waste') n.waste.pop(); else if (f.kind === 'found') n.found[f.i].pop(); else { n.tab[f.i] = n.tab[f.i].slice(0, f.at); flip(n.tab[f.i]); }
  if (t.kind === 'found') n.found[t.i].push(run[0]); else n.tab[t.i].push(...run);
  n.moves++; return n;
}
/** The best single tap: a foundation if it fits, else the first column that takes it. */
export function autoMove(g: Patience, f: From): Patience | null {
  const run = moving(g, f); if (!run.length) return null;
  if (run.length === 1) for (let i = 0; i < 4; i++) { const m = move(g, f, { kind: 'found', i }); if (m) return m; }
  for (let i = 0; i < 7; i++) { const m = move(g, f, { kind: 'tab', i }); if (m) return m; }
  return null;
}
export const won = (g: Patience) => g.found.every((f) => f.length === 13);
/** Everything face up and the stock gone: the rest plays itself. */
export const canFinish = (g: Patience) => !g.stock.length && !g.waste.length && g.tab.every((c) => c.every((x) => x.up));
export function finish(g: Patience): Patience {
  let n = g, guard = 0;
  while (!won(n) && guard++ < 200) {
    let step: Patience | null = null;
    for (let i = 0; i < 7 && !step; i++) if (n.tab[i].length) step = autoMoveFound(n, { kind: 'tab', i, at: n.tab[i].length - 1 });
    if (!step) break; n = step;
  }
  return n;
}
const autoMoveFound = (g: Patience, f: From) => { for (let i = 0; i < 4; i++) { const m = move(g, f, { kind: 'found', i }); if (m) return m; } return null; };

// ---------------------------------------------------------------- Bible Snap ----------
/** Thirteen verse words, four of each. A snap is two of the same word in a row. */
export type SnapCard = { id: number; word: string; ref: string; quote: string };
export function snapDeck(seed: number): SnapCard[] {
  const lots = new Lots(seed);
  const words = lots.shuffle(WORDS).slice(0, 13);
  const cards = words.flatMap((w, i) => [0, 1, 2, 3].map((k) => ({ id: i * 4 + k, word: w.word, ref: w.ref, quote: w.quote })));
  return lots.shuffle(cards);
}
export const isSnap = (pile: SnapCard[]) => pile.length >= 2 && pile[pile.length - 1].word === pile[pile.length - 2].word;

// ---------------------------------------------------------------- Pairs ----------
export type Tile = { id: number; pair: number; label: string };
export function pairsBoard(seed: number, odd = false, n = 6): { tiles: Tile[]; pairs: Pair[] } {
  const lots = new Lots(seed);
  const pairs = lots.shuffle(PAIRS.filter((p) => !!p.odd === odd)).slice(0, n);
  const tiles = pairs.flatMap((p, i) => [{ id: i * 2, pair: i, label: p.a }, { id: i * 2 + 1, pair: i, label: p.b }]);
  return { tiles: lots.shuffle(tiles), pairs };
}

/** The computer's next flip: it only knows cards everyone has seen, and forgets some of those (`memory`, 0 to 1). */
export function pairsBot(tiles: Tile[], hidden: number[], seen: number[], first: number | null, lots: Lots, memory = 0.75): number {
  const known = hidden.filter((id) => seen.includes(id) && lots.next() < memory), pairOf = (id: number) => tiles.find((t) => t.id === id)!.pair;
  if (first !== null) {
    const mate = known.find((id) => id !== first && pairOf(id) === pairOf(first));
    const fresh = hidden.filter((id) => id !== first && !seen.includes(id));
    return mate ?? lots.draw(fresh.length ? fresh : hidden.filter((id) => id !== first));
  }
  const sure = known.find((id) => known.some((o) => o !== id && pairOf(o) === pairOf(id)));
  const fresh = hidden.filter((id) => !seen.includes(id));
  return sure ?? lots.draw(fresh.length ? fresh : hidden);
}

// ---------------------------------------------------------------- Fishers of Men / Bible Families ----------
/** One engine for both: sets of four, ask someone for a card. Fishers asks by set and goes fishing on a miss;
 *  Families asks for one named person and the turn simply passes. */
export type AskGame = { sets: CardSet[]; hands: string[][]; sea: string[]; made: string[][]; turn: number; mode: 'fish' | 'family'; last?: string };
export const cardId = (set: string, i: number) => `${set}:${i}`;
export const setOf = (id: string) => id.split(':')[0];
export function askDeal(seed: number, players: number, mode: 'fish' | 'family', nSets = 6): AskGame {
  const lots = new Lots(seed);
  const sets = lots.shuffle(mode === 'fish' ? FISH_SETS : FAMILIES).slice(0, nSets);
  const deck = lots.shuffle(sets.flatMap((s) => [0, 1, 2, 3].map((i) => cardId(s.id, i))));
  // Fishers deals a hand each and leaves the rest in the sea; Families deals every card round the table.
  const each = mode === 'fish' ? (players <= 3 ? 7 : players === 4 ? 5 : 4) : Math.ceil(deck.length / players);
  const dealt = mode === 'fish' ? players * each : deck.length;
  const hands = Array.from({ length: players }, (_, p) => deck.slice(0, dealt).filter((_, i) => i % players === p));
  return { sets, hands, sea: deck.slice(dealt), made: hands.map(() => []), turn: 0, mode };
}
/** Lay down any complete sets in this player's hand. */
function layDown(g: AskGame, p: number) {
  for (const s of g.sets) {
    const mine = g.hands[p].filter((c) => setOf(c) === s.id);
    if (mine.length === 4) { g.hands[p] = g.hands[p].filter((c) => setOf(c) !== s.id); g.made[p].push(s.id); }
  }
}
export type AskResult = { g: AskGame; got: number; fished?: string; again: boolean };
/** Ask `from` for a set (fish) or one card (family). You must already hold a card of that set. */
export function ask(g0: AskGame, from: number, what: string): AskResult {
  const g: AskGame = { ...g0, hands: g0.hands.map((h) => [...h]), sea: [...g0.sea], made: g0.made.map((m) => [...m]) };
  const me = g.turn, setId = setOf(what);
  if (from === me || !g.hands[me].some((c) => setOf(c) === setId)) return { g: g0, got: 0, again: true };
  const taking = g.mode === 'fish' ? g.hands[from].filter((c) => setOf(c) === setId) : g.hands[from].filter((c) => c === what);
  g.hands[from] = g.hands[from].filter((c) => !taking.includes(c));
  g.hands[me].push(...taking);
  let fished: string | undefined, again = taking.length > 0;
  if (!taking.length && g.mode === 'fish' && g.sea.length) {
    fished = g.sea.shift()!; g.hands[me].push(fished);
    again = setOf(fished) === setId;
  }
  layDown(g, me);
  if (g.mode === 'fish' && !g.hands[me].length && g.sea.length) g.hands[me].push(g.sea.shift()!);
  g.last = what;
  if (!again || !g.hands[me].length) g.turn = nextWithCards(g, me);
  return { g, got: taking.length, fished, again: again && g.turn === me };
}
export function nextWithCards(g: AskGame, from: number) {
  for (let k = 1; k <= g.hands.length; k++) { const p = (from + k) % g.hands.length; if (g.hands[p].length) return p; }
  return from;
}
export const askOver = (g: AskGame) => g.made.flat().length === g.sets.length;
/** Start of game: anyone dealt a full set lays it down. If that empties the first player's hand, the next one starts. */
export function askStart(g0: AskGame): AskGame { const g = { ...g0, hands: g0.hands.map((h) => [...h]), made: g0.made.map((m) => [...m]) }; g.hands.forEach((_, p) => layDown(g, p)); if (!g.hands[g.turn].length) g.turn = nextWithCards(g, g.turn); return g; }
/** The computer asks for the set it holds most of, from whoever it has seen take that set, or anyone. */
export function botAsk(g: AskGame, p: number, seed: number): { from: number; what: string } {
  const lots = new Lots(seed);
  const counts = new Map<string, number>();
  for (const c of g.hands[p]) counts.set(setOf(c), (counts.get(setOf(c)) ?? 0) + 1);
  const best = [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
  const others = g.hands.map((_, i) => i).filter((i) => i !== p && g.hands[i].length);
  const from = others.length ? lots.pick(others, 1)[0] : (p + 1) % g.hands.length;
  if (g.mode === 'fish') return { from, what: cardId(best, 0) };
  const missing = [0, 1, 2, 3].map((i) => cardId(best, i)).filter((c) => !g.hands[p].includes(c));
  return { from, what: lots.pick(missing.length ? missing : [cardId(best, 0)], 1)[0] };
}
export const cardLabel = (g: AskGame, id: string) => { const [s, i] = id.split(':'); return g.sets.find((x) => x.id === s)!.cards[+i]; };

// ---------------------------------------------------------------- Amen! ----------
export type Colour = 'gold' | 'blue' | 'purple' | 'scarlet';
export const COLOURS: Colour[] = ['gold', 'blue', 'purple', 'scarlet'];
/** A shape for every colour, so nobody needs to tell scarlet from purple (ACC: colour is never the only cue). */
export const SHAPE: Record<Colour, string> = { gold: '●', blue: '▲', purple: '■', scarlet: '◆' };
export type Kind = 'n' | 'sabbath' | 'turn' | 'double' | 'wind' | 'winds';
export type ACard = { id: number; c: Colour | null; k: Kind; n?: number };
export const KIND_NAME: Record<Kind, string> = { n: '', sabbath: 'Sabbath', turn: 'Turn Around', double: 'Double Portion', wind: 'The Wind', winds: 'Four Winds' };
export const aName = (x: ACard) => x.k === 'n' ? `${x.c} ${x.n}` : x.c ? `${x.c} ${KIND_NAME[x.k]}` : KIND_NAME[x.k];
export function amenDeck(): ACard[] {
  const d: ACard[] = []; let id = 0;
  for (const c of COLOURS) {
    d.push({ id: id++, c, k: 'n', n: 0 });
    for (let n = 1; n <= 9; n++) { d.push({ id: id++, c, k: 'n', n }); d.push({ id: id++, c, k: 'n', n }); }
    for (const k of ['sabbath', 'turn', 'double'] as Kind[]) { d.push({ id: id++, c, k }); d.push({ id: id++, c, k }); }
  }
  for (let i = 0; i < 4; i++) { d.push({ id: id++, c: null, k: 'wind' }); d.push({ id: id++, c: null, k: 'winds' }); }
  return d;
}
export type Amen = { draw: ACard[]; pile: ACard[]; hands: ACard[][]; turn: number; dir: 1 | -1; colour: Colour; said: boolean[]; winner?: number };
export function amenDeal(seed: number, players: number): Amen {
  const lots = new Lots(seed); let d = lots.shuffle(amenDeck());
  const hands = Array.from({ length: players }, (_, p) => d.slice(p * 7, p * 7 + 7)); d = d.slice(players * 7);
  let first = d.findIndex((x) => x.k === 'n'); if (first < 0) first = 0;
  const pile = [d[first]]; d = d.filter((_, i) => i !== first);
  return { draw: d, pile, hands, turn: 0, dir: 1, colour: pile[0].c!, said: hands.map(() => false) };
}
export const playable = (x: ACard, g: Amen) => { const t = g.pile[g.pile.length - 1]; return !x.c || x.c === g.colour || (x.k === 'n' && t.k === 'n' && x.n === t.n) || (x.k !== 'n' && x.k === t.k); };
const step = (g: Amen, k = 1) => ((g.turn + g.dir * k) % g.hands.length + g.hands.length) % g.hands.length;
function take(g: Amen, p: number, n: number) {
  for (let i = 0; i < n; i++) {
    if (!g.draw.length) { const t = g.pile.pop()!; g.draw = new Lots(g.pile.length * 31 + 7).shuffle(g.pile); g.pile = [t]; }
    if (g.draw.length) g.hands[p].push(g.draw.shift()!);
  }
  g.said[p] = false;
}
const cloneA = (g: Amen): Amen => ({ ...g, draw: [...g.draw], pile: [...g.pile], hands: g.hands.map((h) => [...h]), said: [...g.said] });
/** Play a card. `colour` picks the colour for The Wind and Four Winds. */
export function amenPlay(g0: Amen, cardId: number, colour?: Colour): Amen | null {
  const g = cloneA(g0), p = g.turn, x = g.hands[p].find((c) => c.id === cardId);
  if (!x || !playable(x, g) || g.winner !== undefined) return null;
  g.hands[p] = g.hands[p].filter((c) => c.id !== cardId); g.pile.push(x);
  g.colour = x.c ?? colour ?? 'gold';
  if (!g.hands[p].length) { g.winner = p; return g; }
  if (x.k === 'turn') { g.dir = g.dir === 1 ? -1 : 1; g.turn = g.hands.length === 2 ? p : step(g); return g; }
  if (x.k === 'sabbath') { g.turn = step(g, 2); return g; }
  if (x.k === 'double') { const v = step(g); take(g, v, 2); g.turn = step(g, 2); return g; }
  if (x.k === 'winds') { const v = step(g); take(g, v, 4); g.turn = step(g, 2); return g; }
  g.turn = step(g); return g;
}
/** Draw one; if it can be played the player may still play it this turn. */
export function amenDraw(g0: Amen): { g: Amen; card?: ACard } {
  const g = cloneA(g0); take(g, g.turn, 1);
  const card = g.hands[g.turn][g.hands[g.turn].length - 1];
  if (!card || !playable(card, g)) g.turn = step(g);
  return { g, card };
}
export const amenPass = (g0: Amen): Amen => { const g = cloneA(g0); g.turn = step(g); return g; };
/** Tap Amen! when you are down to one card (or about to be). Caught without it: draw two. */
export const sayAmen = (g0: Amen, p: number): Amen => { const g = cloneA(g0); g.said[p] = true; return g; };
export function catchOut(g0: Amen, target: number): Amen | null {
  if (g0.hands[target].length !== 1 || g0.said[target]) return null;
  const g = cloneA(g0); take(g, target, 2); return g;
}
/** The computer plays its first legal card, saving wilds for last, and names its strongest colour. */
export function amenBot(g: Amen): { play?: number; colour?: Colour } {
  const hand = g.hands[g.turn];
  const legal = hand.filter((x) => playable(x, g)).sort((a, b) => (a.c ? 0 : 1) - (b.c ? 0 : 1));
  if (!legal.length) return {};
  const counts = COLOURS.map((c) => [c, hand.filter((x) => x.c === c).length] as const).sort((a, b) => b[1] - a[1]);
  return { play: legal[0].id, colour: counts[0][0] };
}
