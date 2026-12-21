// Board and luck game engines: Serpents & Ladders (GAM-041), City of Refuge (GAM-040), Manna (GAM-073) and
// Frogs & Locusts (GAM-048). Pure functions; every draw goes through the seeded lots (GAM-002). Names and rules text
// are original (GAM-010, LEGAL_REVIEW). Points are in-game only (LEG-031).
import { Lots } from './lots';
import { CLIMBS, FALLS, VIPER, type Jump } from './content/cards';
import { PLAGUE_CARDS, ACTION_CARDS } from './content/party';

// ------------------------------------------------------------------ Serpents & Ladders ----------
export const LAST = 100;
export type Serp = { pos: number[]; shield: boolean[]; turn: number; winner?: number };
export const serpStart = (players: number): Serp => ({ pos: Array(players).fill(0), shield: Array(players).fill(false), turn: 0 });
export type SerpStep = { g: Serp; from: number; landed: number; to: number; jump?: Jump; shook?: boolean; viper?: boolean; bounced?: boolean };
/** Move the player whose turn it is by a drawn lot (1 to 6). Overshooting 100 bounces back. Paul's viper shakes off the next serpent. */
export function serpMove(g0: Serp, lot: number): SerpStep {
  const g: Serp = { ...g0, pos: [...g0.pos], shield: [...g0.shield] };
  const p = g.turn, from = g.pos[p];
  let landed = from + lot, bounced = false;
  if (landed > LAST) { landed = LAST - (landed - LAST); bounced = true; }
  let to = landed, shook = false, viper = false;
  const climb = CLIMBS.find((j) => j.from === landed), fall = FALLS.find((j) => j.from === landed);
  const jump = climb ?? fall;
  if (climb) to = climb.to;
  if (fall) { if (g.shield[p]) { shook = true; g.shield[p] = false; } else to = fall.to; }
  if (landed === VIPER.square) { viper = true; g.shield[p] = true; }
  g.pos[p] = to;
  if (to === LAST) g.winner = p;
  else if (lot !== 6) g.turn = (p + 1) % g.pos.length; // a six goes again
  return { g, from, landed, to, jump, shook, viper, bounced };
}
/** Square n's place on a 10 x 10 board that snakes: row 0 is the bottom, left to right, then right to left. */
export function cell(n: number): { row: number; col: number } {
  const i = n - 1, row = Math.floor(i / 10), c = i % 10;
  return { row, col: row % 2 === 0 ? c : 9 - c };
}

// ------------------------------------------------------------------ City of Refuge ----------
// A ring of 60 squares; each colour starts a quarter of the way round from the last. A piece counts its
// progress d: -1 in Camp, 0 to 57 on the ring, 58 to 62 in its own home lane, 63 safe in the Tabernacle.
export const RING = 60, LANE = 58, HOME = 63;
export const startSq = (p: number) => p * 15 + 4;
export const abs = (p: number, d: number) => (startSq(p) + d) % RING;
/** Cities of Refuge (Num 35): nobody can be bumped here, so nobody can land on a taken one. */
export const CITIES = [9, 24, 39, 54];
/** Jordan crossings: land on the start of another colour's crossing and slide to its end, bumping whoever is on it. */
export const CROSSINGS = [0, 1, 2, 3].flatMap((p) => [{ owner: p, from: p * 15 + 1, len: 3 }, { owner: p, from: p * 15 + 10, len: 4 }]);
export type RCard = 1 | 2 | 3 | 4 | 5 | 7 | 8 | 10 | 11 | 12 | 'bump' | 'overboard';
export const RCARD_NAME = (c: RCard) => c === 'bump' ? 'Make Way' : c === 'overboard' ? 'Overboard!' : String(c);
export function refugeDeck(): RCard[] {
  const d: RCard[] = [1, 1, 1, 1, 1];
  for (const n of [2, 3, 4, 5, 7, 8, 10, 11, 12] as const) d.push(n, n, n, n);
  d.push('bump', 'bump', 'bump', 'bump', 'overboard', 'overboard');
  return d;
}
export type Refuge = { pieces: number[][]; deck: RCard[]; turn: number; grace: boolean[]; winner?: number; seed: number };
export function refugeStart(players: number, seed: number): Refuge {
  // House rule to keep the opening moving: each player starts with one piece already out of Camp.
  return { pieces: Array.from({ length: players }, () => [0, -1, -1, -1]), deck: new Lots(seed).shuffle(refugeDeck()), turn: 0, grace: Array(players).fill(true), seed };
}
export function refugeDraw(g0: Refuge): { g: Refuge; card: RCard } {
  const g = { ...g0, deck: [...g0.deck] };
  if (!g.deck.length) { g.seed = g.seed * 7 + 1; g.deck = new Lots(g.seed).shuffle(refugeDeck()); }
  return { g, card: g.deck.shift()! };
}
export type RMove = { piece: number; to: number; kind: 'out' | 'fwd' | 'back' | 'swap' | 'bump'; other?: [player: number, piece: number]; label: string };
const onRing = (d: number) => d >= 0 && d < LANE;
/** Ring square s as player p's progress, or null for the two squares just behind p's start. Nobody's own piece ever
 *  walks those two, and the numbers would mean the home lane, so no swap or Make Way can put a piece there. */
const progressAt = (p: number, s: number) => { const d = (s - startSq(p) + RING) % RING; return d < LANE ? d : null; };
/** Who is standing on ring square s (other than player p's own pieces when skip is given). */
function at(g: Refuge, s: number): [number, number] | null {
  for (let q = 0; q < g.pieces.length; q++) for (let i = 0; i < 4; i++) { const d = g.pieces[q][i]; if (onRing(d) && abs(q, d) === s) return [q, i]; }
  return null;
}
function canLand(g: Refuge, p: number, d: number): boolean {
  if (d > HOME) return false;
  if (d >= LANE) return d === HOME || !g.pieces[p].includes(d);
  const who = at(g, abs(p, d));
  if (!who) return true;
  if (who[0] === p) return false;
  return !CITIES.includes(abs(p, d));
}
export function refugeMoves(g: Refuge, card: RCard): RMove[] {
  const p = g.turn, mine = g.pieces[p], out: RMove[] = [];
  if (card === 'overboard') return [];
  if (card === 'bump') {
    const free = mine.indexOf(-1); if (free < 0) return [];
    g.pieces.forEach((qs, q) => { if (q !== p) qs.forEach((d, i) => { const to = onRing(d) ? progressAt(p, abs(q, d)) : null; if (to !== null && !CITIES.includes(abs(q, d))) out.push({ piece: free, to, kind: 'bump', other: [q, i], label: `Bring a piece out to ${q + 1}'s piece on square ${abs(q, d)}` }); }); });
    return out;
  }
  mine.forEach((d, i) => {
    if (d === HOME) return;
    if (d === -1) { if ((card === 1 || card === 2) && canLand(g, p, 0)) out.push({ piece: i, to: 0, kind: 'out', label: `Piece ${i + 1} out of Camp` }); return; }
    const fwd = (n: number) => { if (canLand(g, p, d + n)) out.push({ piece: i, to: d + n, kind: 'fwd', label: `Piece ${i + 1} forward ${n}` }); };
    const back = (n: number) => { let t = d - n; if (t < 0) t += RING; if (t >= LANE) return; if (canLand(g, p, t)) out.push({ piece: i, to: t, kind: 'back', label: `Piece ${i + 1} back ${n}` }); };
    if (card === 4) back(4);
    else if (card === 10) { fwd(10); back(1); }
    else fwd(card);
    if (card === 11 && onRing(d)) g.pieces.forEach((qs, q) => { if (q !== p) qs.forEach((e, k) => { const to = onRing(e) ? progressAt(p, abs(q, e)) : null; if (to !== null && progressAt(q, abs(p, d)) !== null && !CITIES.includes(abs(q, e))) out.push({ piece: i, to, kind: 'swap', other: [q, k], label: `Piece ${i + 1} swaps with player ${q + 1}` }); }); });
  });
  return out;
}
export type RResult = { g: Refuge; bumped: [number, number][]; slid?: number };
/** Play a move, then slide down any Jordan crossing landed on, then pass the turn (a 2 draws again). */
export function refugePlay(g0: Refuge, card: RCard, m: RMove | null): RResult {
  const g: Refuge = { ...g0, pieces: g0.pieces.map((x) => [...x]) };
  const p = g.turn, bumped: [number, number][] = [];
  let slid: number | undefined;
  if (m) {
    if (m.kind === 'swap' && m.other) { const [q, k] = m.other; const mySq = abs(p, g.pieces[p][m.piece]); g.pieces[q][k] = (mySq - startSq(q) + RING) % RING; }
    else if (m.other) { const [q, k] = m.other; g.pieces[q][k] = -1; bumped.push(m.other); }
    else if (m.to < LANE) { const who = at(g, abs(p, m.to)); if (who && who[0] !== p) { g.pieces[who[0]][who[1]] = -1; bumped.push(who); } }
    g.pieces[p][m.piece] = m.to;
    const d = g.pieces[p][m.piece];
    if (onRing(d)) {
      const c = CROSSINGS.find((x) => x.from === abs(p, d) && x.owner !== p);
      const nd = c ? d + c.len : LANE;
      // Check the whole slide first: nobody is sent to Camp by a slide that cannot happen.
      if (c && nd < LANE && !g.pieces[p].some((e, j) => j !== m.piece && e === nd)) {
        for (let s = 1; s <= c.len; s++) { const who = at(g, (c.from + s) % RING); if (who && who[0] !== p) { g.pieces[who[0]][who[1]] = -1; bumped.push(who); } }
        g.pieces[p][m.piece] = nd; slid = c.len;
      }
    }
    if (g.pieces[p].every((x) => x === HOME)) { g.winner = p; return { g, bumped, slid }; }
  }
  if (card !== 2) g.turn = (p + 1) % g.pieces.length;
  return { g, bumped, slid };
}
/** Seventy Times Seven (Matt 18:22): once a game, bring a piece back out of Camp onto your start square. */
export function applyGrace(g0: Refuge): Refuge | null {
  const p = g0.turn, i = g0.pieces[p].indexOf(-1);
  if (!g0.grace[p] || i < 0 || !canLand(g0, p, 0)) return null;
  const g: Refuge = { ...g0, pieces: g0.pieces.map((x) => [...x]), grace: [...g0.grace] };
  const who = at(g, startSq(p)); if (who) g.pieces[who[0]][who[1]] = -1;
  g.pieces[p][i] = 0; g.grace[p] = false; return g;
}

// ------------------------------------------------------------------ Manna ----------
/** The scoring table (Appendix A.17 keeps it in config). */
export const MANNA_TABLE = { one: 100, five: 50, triple: 100, tripleOnes: 1000, straight: 1500, threePairs: 750, multiply: [1, 2, 4, 8] as const };
/** Points for a set of kept lots, or null if any lot in it scores nothing. */
export function mannaScore(kept: number[]): number | null {
  if (!kept.length) return null;
  const c = [0, 0, 0, 0, 0, 0, 0]; for (const k of kept) c[k]++;
  if (kept.length === 6 && c.slice(1).every((n) => n === 1)) return MANNA_TABLE.straight;
  if (kept.length === 6 && c.filter((n) => n === 2).length === 3) return MANNA_TABLE.threePairs;
  let pts = 0;
  for (let f = 1; f <= 6; f++) {
    let n = c[f];
    if (n >= 3) { pts += (f === 1 ? MANNA_TABLE.tripleOnes : f * MANNA_TABLE.triple) * MANNA_TABLE.multiply[n - 3]; n = 0; }
    if (f === 1) pts += n * MANNA_TABLE.one; else if (f === 5) pts += n * MANNA_TABLE.five; else if (n) return null;
  }
  return pts;
}
/** The highest-scoring lots you could keep from a draw (an empty list means the manna went bad). */
export function bestKeep(draw: number[]): number[] {
  let best: number[] = [], top = 0;
  const n = draw.length;
  for (let mask = 1; mask < 1 << n; mask++) {
    const pick = draw.filter((_, i) => mask & (1 << i)); const s = mannaScore(pick);
    if (s !== null && (s > top || (s === top && pick.length > best.length))) { top = s; best = pick; }
  }
  return best;
}
export const bust = (draw: number[]) => bestKeep(draw).length === 0;
export const drawLots = (lots: Lots, n: number, who?: string) => lots.drawMany([1, 2, 3, 4, 5, 6], n, who);

// ------------------------------------------------------------------ Frogs & Locusts ----------
export type FCard = { id: number; kind: 'plague' | 'staff' | 'action' | 'blank'; name: string; text?: string };
export type Frogs = { draw: FCard[]; hands: FCard[][]; out: boolean[]; turn: number; owed: number; winner?: number; seen?: FCard[] };
export const FROG_BLANKS = ['Hymn book', 'Spare chair', 'Lost umbrella', 'Church bulletin', 'Biscuit tin', 'Name badge', 'Flask of tea', 'Folding table'];
export function frogsDeal(seed: number, players: number): Frogs {
  const lots = new Lots(seed); let id = 0;
  const actions: FCard[] = ACTION_CARDS.flatMap(([name, text]) => [0, 1, 2, 3].map(() => ({ id: id++, kind: 'action' as const, name, text })));
  const blanks: FCard[] = FROG_BLANKS.flatMap((name) => [0, 1, 2].map(() => ({ id: id++, kind: 'blank' as const, name })));
  const deck = lots.shuffle([...actions, ...blanks]);
  const hands = Array.from({ length: players }, () => [{ id: id++, kind: 'staff' as const, name: "Moses' staff" }, ...deck.splice(0, 4)]);
  const plagues: FCard[] = Array.from({ length: players - 1 }, (_, i) => ({ id: id++, kind: 'plague', name: PLAGUE_CARDS[i % PLAGUE_CARDS.length] }));
  const spare: FCard[] = Array.from({ length: Math.max(1, 6 - players) }, () => ({ id: id++, kind: 'staff', name: "Moses' staff" }));
  return { draw: lots.shuffle([...deck, ...plagues, ...spare]), hands, out: Array(players).fill(false), turn: 0, owed: 1 };
}
const cloneF = (g: Frogs): Frogs => ({ ...g, draw: [...g.draw], hands: g.hands.map((h) => [...h]), out: [...g.out], seen: undefined });
const nextIn = (g: Frogs, from: number) => { for (let k = 1; k <= g.out.length; k++) { const p = (from + k) % g.out.length; if (!g.out[p]) return p; } return from; };
function endTurn(g: Frogs) { g.owed -= 1; if (g.owed <= 0) { g.turn = nextIn(g, g.turn); g.owed = 1; } }
export type FDraw = { g: Frogs; card: FCard; saved?: boolean; outNow?: boolean };
/** Draw the top card. A plague with no staff puts you out; with a staff, the plague goes back into the pile at `back`. */
export function frogsDraw(g0: Frogs, back = 0): FDraw {
  const g = cloneF(g0), p = g.turn, card = g.draw.shift()!;
  if (card.kind !== 'plague') { g.hands[p].push(card); endTurn(g); return { g, card }; }
  const staff = g.hands[p].findIndex((c) => c.kind === 'staff');
  if (staff >= 0) { g.hands[p].splice(staff, 1); g.draw.splice(Math.min(back, g.draw.length), 0, card); endTurn(g); return { g, card, saved: true }; }
  g.out[p] = true; g.hands[p] = [];
  const left = g.out.map((o, i) => (o ? -1 : i)).filter((i) => i >= 0);
  if (left.length === 1) g.winner = left[0];
  else { g.turn = nextIn(g, p); g.owed = 1; }
  return { g, card, outNow: true };
}
/** Play an action card from your hand. `target` is the player for Manna. */
export function frogsAct(g0: Frogs, cardId: number, target?: number, seed = 1): Frogs | null {
  const g = cloneF(g0), p = g.turn, i = g.hands[p].findIndex((c) => c.id === cardId);
  if (i < 0 || g.hands[p][i].kind !== 'action') return null;
  const [card] = g.hands[p].splice(i, 1);
  switch (card.name) {
    case 'Pass it on': { const owed = g.owed; g.turn = nextIn(g, p); g.owed = owed + 1; return g; }
    case 'Sabbath': g.turn = nextIn(g, p); g.owed = 1; return g; // the whole turn, even when two draws were owed
    case 'Peek': g.seen = g.draw.slice(0, 3); return g;
    case 'Shuffle': g.draw = new Lots(seed).shuffle(g.draw); return g;
    case 'Manna': {
      if (target === undefined || target === p || g.out[target] || !g.hands[target].length) return null;
      const k = new Lots(seed).int(g.hands[target].length); g.hands[p].push(...g.hands[target].splice(k, 1)); return g;
    }
  }
  return g;
}
/** The computer plays Sabbath or Pass it on when it has seen a plague on top, otherwise it draws. */
export function frogsBot(g: Frogs, seed: number): { act?: number; target?: number } {
  const hand = g.hands[g.turn];
  const danger = g.seen?.[0]?.kind === 'plague' || (g.draw.filter((c) => c.kind === 'plague').length / Math.max(g.draw.length, 1) > 0.34 && !hand.some((c) => c.kind === 'staff'));
  const dodge = hand.find((c) => c.name === 'Sabbath' || c.name === 'Pass it on');
  if (danger && dodge) return { act: dodge.id };
  const manna = hand.find((c) => c.name === 'Manna');
  if (manna && new Lots(seed).next() < 0.4) { const t = g.hands.map((_, i) => i).filter((i) => i !== g.turn && !g.out[i] && g.hands[i].length); if (t.length) return { act: manna.id, target: t[0] }; }
  return {};
}
