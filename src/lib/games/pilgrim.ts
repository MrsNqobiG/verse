// Pilgrim's Road (GAM-027, Appendix A.16): 2 to 6 pilgrims from Setting Out to Home. Pure functions, seeded lots.
// It is not a race: everyone gets the same number of days, and at sunset on the last one everybody is Home, wherever they
// had got to. The score counts fruit from the journey, never whether you arrive (Ephesians 2:8–9). Nothing here is money
// (LEG-031), and no calling or road is worth more than another.
import { Lots, SIX } from './lots';
import { CALLINGS, FRUITS, LANDMARKS, LIFE, REAL_LIFE, ROADS, TO_FORGIVE, type Fruit, type LifeCard, type Landmark, type Way } from './content/pilgrim';

export type Kind = 'start' | 'life' | 'help' | 'forgive' | 'give' | 'rest' | 'real' | 'calling' | 'road' | 'mark' | 'home';
export const KIND_NAME: Record<Kind, string> = { start: 'Setting Out', life: 'Life happens', help: 'Help someone', forgive: 'Forgive someone', give: 'Give something', rest: 'Rest a while', real: 'Real Life', calling: 'Your calling', road: 'The road divides', mark: 'A landmark', home: 'Home' };
export type Length = 'short' | 'long';
export const LENGTHS: Record<Length, { steps: number; days: number; marks: number }> = { short: { steps: 28, days: 8, marks: 5 }, long: { steps: 40, days: 12, marks: 10 } };
const PATTERN: Kind[] = ['life', 'help', 'life', 'real', 'give', 'life', 'rest', 'forgive'];
export type Space = { kind: Kind; mark?: number };
/** The road, step 0 to Home. Both forks are stops: nobody walks past one. */
export function layRoad(len: Length, marks: boolean): Space[] {
  const { steps, marks: m } = LENGTHS[len];
  const road: Space[] = Array.from({ length: steps + 1 }, (_, i) => ({ kind: PATTERN[(i - 1 + PATTERN.length) % PATTERN.length] }));
  road[0] = { kind: 'start' }; road[steps] = { kind: 'home' };
  const [a, b] = forks(len); road[a] = { kind: 'calling' }; road[b] = { kind: 'road' };
  if (marks) for (let k = 0; k < m; k++) {
    let at = Math.round(((k + 1) * steps) / (m + 1)); while (road[at].kind === 'calling' || road[at].kind === 'road' || road[at].mark !== undefined) at++;
    road[at] = { kind: 'mark', mark: Math.floor((k * LANDMARKS.length) / m) };
  }
  return road;
}
export const forks = (len: Length) => [4, Math.round(LENGTHS[len].steps / 2)] as const;

export type Pilgrim = { pos: number; fruit: Fruit[]; treasure: number; calling?: string; road?: string; story: string[]; veto: boolean };
/** What the player still has to do before the turn ends. */
export type Todo = { do: 'choose'; why: 'help' | 'forgive' | 'give' | 'welcome'; prompt?: string } | { do: 'fork'; fork: 'calling' | 'road' } | { do: 'real'; prompt: string };
export type Road = { len: Length; road: Space[]; seed: number; turn: number; day: number; ps: Pilgrim[]; decks: Record<string, string[]>; draws: number; todo?: Todo; over: boolean };
const CARD = new Map<string, LifeCard>([...LIFE, ...ROADS.flatMap((r) => r.cards)].map((c) => [c.id, c]));
export const cardOf = (id: string) => CARD.get(id)!;
export const wayOf = (id?: string): Way | undefined => [...CALLINGS, ...ROADS].find((w) => w.id === id);

export function setOut(players: number, seed: number, o: { len: Length; marks: boolean }): Road {
  const l = new Lots(seed);
  const decks: Road['decks'] = { life: l.shuffle(LIFE.map((c) => c.id)), real: l.shuffle(REAL_LIFE), forgive: l.shuffle(TO_FORGIVE) };
  for (const r of ROADS) decks[r.id] = l.shuffle(r.cards.map((c) => c.id));
  return { len: o.len, road: layRoad(o.len, o.marks), seed, turn: 0, day: 1, ps: Array.from({ length: players }, () => ({ pos: 0, fruit: [], treasure: 0, story: [], veto: true })), decks, draws: 0, over: false };
}
const copy = (g: Road): Road => ({ ...g, ps: g.ps.map((p) => ({ ...p, fruit: [...p.fruit], story: [...p.story] })), decks: { ...g.decks }, todo: undefined });
/** The top of a pack goes to the bottom, so a pack never runs out. */
function next(g: Road, deck: string): string { const [top, ...rest] = g.decks[deck]; g.decks[deck] = [...rest, top]; return top; }

/** Two different lots every turn. You choose which one to walk. */
export function drawTwo(g: Road): [number, number] {
  const l = new Lots((g.seed ^ Math.imul(g.day * 7 + g.turn + 1, 0x9e3779b1)) >>> 0), [a, b] = l.pick(SIX, 2);
  return a < b ? [a, b] : [b, a];
}
export const isHome = (g: Road, p: number) => g.ps[p].pos >= g.road.length - 1;
/** Where a lot takes you. A fork you have not chosen at yet stops you. */
export function landing(g: Road, p: number, lot: number): number {
  const from = g.ps[p].pos, end = Math.min(from + lot, g.road.length - 1);
  for (let i = from + 1; i <= end; i++) if (g.road[i].kind === 'calling' || g.road[i].kind === 'road') return i;
  return end;
}
export type Landed = { g: Road; at: number; kind: Kind; got: Fruit[]; card?: LifeCard; mark?: Landmark; company: number[] };
const pick = (g: Road, p: number, ...f: Fruit[]) => { g.ps[p].fruit.push(...f); };

/** Walk one of the two lots. Company on the same step gives everyone there a fruit (Ecclesiastes 4:9). */
export function walk(g0: Road, lot: number): Landed {
  const g = copy(g0), p = g.turn, me = g.ps[p], at = landing(g, p, lot); me.pos = at;
  const { kind, mark: m } = g.road[at], r: Landed = { g, at, kind, got: [], company: [] };
  const get = (f: Fruit) => { pick(g, p, f); r.got.push(f); };
  if (kind === 'life') {
    // After the second fork the cards come from the road you took, turn about with everyday life.
    const own = me.road && me.story.length % 2 === 0 ? me.road : 'life';
    r.card = cardOf(next(g, own)); get(r.card.fruit); me.story.push(r.card.story);
  } else if (kind === 'mark') { r.mark = LANDMARKS[m!]; get(r.mark.fruit); }
  else if (kind === 'rest') { get('Peace'); me.treasure++; }
  else if (kind === 'home') get('Joy');
  else if (kind === 'real') g.todo = { do: 'real', prompt: next(g, 'real') };
  else if (kind === 'calling' || kind === 'road') g.todo = { do: 'fork', fork: kind };
  else if (kind === 'help' || kind === 'give' || kind === 'forgive') g.todo = { do: 'choose', why: kind, prompt: kind === 'forgive' ? next(g, 'forgive') : undefined };
  if (kind !== 'home') { r.company = g.ps.map((_, i) => i).filter((i) => i !== p && g.ps[i].pos === at); if (r.company.length) { get('Love'); for (const i of r.company) pick(g, i, 'Love'); } }
  return r;
}
/** Already Home with days to spare: spend the day cheering somebody on. */
export function welcome(g0: Road): Road { const g = copy(g0); g.todo = { do: 'choose', why: 'welcome' }; return g; }

const BY: Record<'help' | 'forgive' | 'give' | 'welcome', Fruit> = { help: 'Kindness', forgive: 'Patience', give: 'Goodness', welcome: 'Gentleness' };
export const fruitFor = (why: keyof typeof BY) => BY[why];
/** Helping, forgiving, giving and welcoming all work the same way: a fruit for each of you, and treasure for you (Matthew 6:20). */
export function choose(g0: Road, other: number): Road {
  const t = g0.todo; if (t?.do !== 'choose' || other === g0.turn || !g0.ps[other]) return g0;
  const g = copy(g0); pick(g, g.turn, BY[t.why]); pick(g, other, BY[t.why]); g.ps[g.turn].treasure++;
  return g;
}
export function takeWay(g0: Road, id: string): Road {
  const t = g0.todo; if (t?.do !== 'fork') return g0;
  const w = (t.fork === 'calling' ? CALLINGS : ROADS).find((x) => x.id === id); if (!w) return g0;
  const g = copy(g0), me = g.ps[g.turn]; me[t.fork] = id; pick(g, g.turn, w.fruit); me.treasure++;
  return g;
}
/** The group picked a way at a fork and the traveller said no. Once a game each. */
export function sayNo(g0: Road): Road { if (!g0.ps[g0.turn].veto) return g0; const g = copy(g0); g.todo = g0.todo; g.ps[g.turn].veto = false; return g; }
/** Real Life: the same fruit whether you answer or pass. Nobody is paid to open up. */
export function real(g0: Road): Road { if (g0.todo?.do !== 'real') return g0; const g = copy(g0); pick(g, g.turn, 'Faithfulness'); return g; }

/** On to the next pilgrim. When the last day ends, everybody is Home. */
export function pass(g0: Road): Road {
  if (g0.todo || g0.over) return g0;
  const g = copy(g0); g.turn = (g.turn + 1) % g.ps.length;
  if (g.turn === 0) { if (g.day >= LENGTHS[g.len].days) { g.over = true; for (const p of g.ps) p.pos = g.road.length - 1; } else g.day++; }
  return g;
}
export const FULL_BASKET = 3;
export const fullBasket = (p: Pilgrim) => FRUITS.every((f) => p.fruit.includes(f));
/** One for each fruit, and three more for a basket with all nine kinds. */
export const score = (p: Pilgrim) => p.fruit.length + (fullBasket(p) ? FULL_BASKET : 0);
/** The most fruitful journey; treasure settles a tie. Players still level share it. */
export function mostFruitful(ps: Pilgrim[]): number[] {
  const v = ps.map((p) => score(p) * 1000 + p.treasure), top = Math.max(...v);
  return v.flatMap((x, i) => (x === top ? [i] : []));
}
export const missing = (p: Pilgrim) => FRUITS.filter((f) => !p.fruit.includes(f));

/** The computer walks towards company, then towards a fruit it hasn't got. */
export function botLot(g: Road, lots: readonly number[]): number {
  const p = g.turn, need = missing(g.ps[p]);
  const worth = (lot: number) => {
    const at = landing(g, p, lot), s = g.road[at], friends = g.ps.filter((q, i) => i !== p && q.pos === at && s.kind !== 'home').length;
    const f: Fruit | undefined = s.kind === 'rest' ? 'Peace' : s.kind === 'real' ? 'Faithfulness' : s.kind === 'help' || s.kind === 'give' || s.kind === 'forgive' ? BY[s.kind] : s.mark !== undefined ? LANDMARKS[s.mark].fruit : undefined;
    return friends * 3 + (f && need.includes(f) ? 2 : 0) + (s.kind === 'life' ? 1 : 0);
  };
  return [...lots].sort((a, b) => worth(b) - worth(a) || a - b)[0];
}
/** It blesses whoever has the least. */
export const botChoice = (g: Road): number => g.ps.map((p, i) => [score(p), i]).filter(([, i]) => i !== g.turn).sort((a, b) => a[0] - b[0])[0][1];

const list = (xs: string[]) => xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`;
/** Your Life Story: what happened to one pilgrim, ready to read out or share. */
export function lifeStory(name: string, p: Pilgrim, kit?: { feet: string; brings: string }): string {
  const c = wayOf(p.calling), r = wayOf(p.road), you = name === 'You';
  const count = FRUITS.map((f) => [f, p.fruit.filter((x) => x === f).length] as const).filter(([, n]) => n).sort((a, b) => b[1] - a[1]);
  const lines = [`${name} set out${kit ? ` in ${kit.feet} with ${kit.brings}` : ''}.`];
  if (c) lines.push(`The calling was ${c.name.toLowerCase()}${r ? ` and the road was ${r.name.toLowerCase()}` : ''}.`);
  if (p.story.length) lines.push(`On the way, ${you ? 'you' : name} ${list(p.story.slice(0, 4))}.`);
  if (count.length) lines.push(`${you ? 'You' : name} came Home with ${p.fruit.length} fruit, mostly ${count[0][0].toLowerCase()}, and ${p.treasure} treasure${p.treasure === 1 ? '' : 's'} in heaven.`);
  return lines.join(' ');
}
