import { describe, expect, it } from 'vitest';
import * as B from './boards';
import { Lots } from './lots';
import { CLIMBS, FALLS, VIPER } from './content/cards';

describe('Serpents & Ladders', () => {
  it('climbs a ladder and passes the turn', () => {
    const c = CLIMBS[0];
    const r = B.serpMove({ ...B.serpStart(2), pos: [c.from - 3, 0] }, 3);
    expect(r.to).toBe(c.to); expect(r.jump?.name).toBe(c.name); expect(r.g.turn).toBe(1);
  });
  it('a six goes again', () => { expect(B.serpMove(B.serpStart(2), 6).g.turn).toBe(0); });
  it("Paul's viper shakes off the next serpent, once", () => {
    const f = FALLS[1];
    let g: B.Serp = { ...B.serpStart(1), pos: [VIPER.square - 2] };
    const a = B.serpMove(g, 2); expect(a.viper).toBe(true); expect(a.g.shield[0]).toBe(true);
    g = { ...a.g, pos: [f.from - 1] };
    const b = B.serpMove(g, 1); expect(b.shook).toBe(true); expect(b.to).toBe(f.from); expect(b.g.shield[0]).toBe(false);
    const c = B.serpMove({ ...b.g, pos: [f.from - 1] }, 1); expect(c.to).toBe(f.to);
  });
  it('overshooting 100 bounces back, and 100 exactly wins', () => {
    expect(B.serpMove({ ...B.serpStart(1), pos: [97] }, 5).to).toBe(98 === FALLS[0].from ? FALLS[0].to : 98);
    expect(B.serpMove({ ...B.serpStart(1), pos: [96] }, 4).g.winner).toBe(0);
  });
  it('the board snakes', () => { expect(B.cell(1)).toEqual({ row: 0, col: 0 }); expect(B.cell(11)).toEqual({ row: 1, col: 9 }); expect(B.cell(100)).toEqual({ row: 9, col: 0 }); });
});

describe('City of Refuge', () => {
  const g0 = B.refugeStart(2, 3);
  it('the deck has 47 cards', () => { expect(B.refugeDeck().length).toBe(47); });
  it('starts with one piece out, and only a 1 or a 2 leaves Camp', () => {
    expect(g0.pieces[0]).toEqual([0, -1, -1, -1]);
    const camp: B.Refuge = { ...g0, pieces: [[-1, -1, -1, -1], [-1, -1, -1, -1]] };
    expect(B.refugeMoves(camp, 1).map((m) => m.kind)).toContain('out');
    expect(B.refugeMoves(camp, 5)).toEqual([]);
  });
  it('a 2 draws again; other cards pass the turn', () => {
    const m = B.refugeMoves(g0, 2)[0];
    expect(B.refugePlay(g0, 2, m).g.turn).toBe(0);
    expect(B.refugePlay(g0, 1, B.refugeMoves(g0, 1)[0]).g.turn).toBe(1);
  });
  it('landing on someone bumps them back to Camp', () => {
    const g: B.Refuge = { ...g0, pieces: [[5, -1, -1, -1], [(B.abs(0, 8) - B.startSq(1) + 60) % 60, -1, -1, -1]] };
    const m = B.refugeMoves(g, 3).find((x) => x.piece === 0)!;
    const r = B.refugePlay(g, 3, m);
    expect(r.bumped).toEqual([[1, 0]]); expect(r.g.pieces[1][0]).toBe(-1);
  });
  it('nobody can be bumped in a City of Refuge', () => {
    const city = B.CITIES[0];
    const d0 = (city - B.startSq(0) + 60) % 60, d1 = (city - B.startSq(1) + 60) % 60;
    const g: B.Refuge = { ...g0, pieces: [[d0 - 3, -1, -1, -1], [d1, -1, -1, -1]] };
    expect(B.refugeMoves(g, 3).filter((m) => m.piece === 0)).toEqual([]);
  });
  it('a 4 goes backwards and can cut round towards home', () => {
    const g: B.Refuge = { ...g0, pieces: [[1, -1, -1, -1], [-1, -1, -1, -1]] };
    expect(B.refugeMoves(g, 4).find((m) => m.piece === 0)?.to).toBe(57);
  });
  it('home needs an exact count, and four home wins', () => {
    const g: B.Refuge = { ...g0, pieces: [[60, 63, 63, 63], [-1, -1, -1, -1]] };
    expect(B.refugeMoves(g, 5).length).toBe(0);
    const r = B.refugePlay(g, 3, B.refugeMoves(g, 3)[0]);
    expect(r.g.winner).toBe(0);
  });
  it('Make Way brings a piece out onto an opponent', () => {
    const g: B.Refuge = { ...g0, pieces: [[-1, -1, -1, -1], [10, -1, -1, -1]] };
    const m = B.refugeMoves(g, 'bump')[0];
    const r = B.refugePlay(g, 'bump', m);
    expect(r.g.pieces[1][0]).toBe(-1); expect(B.abs(0, r.g.pieces[0][0])).toBe(B.abs(1, 10));
  });
  it('Seventy Times Seven works once', () => {
    const camp: B.Refuge = { ...g0, pieces: [[-1, -1, -1, -1], [-1, -1, -1, -1]] };
    const g = B.applyGrace(camp)!; expect(g.pieces[0]).toContain(0); expect(B.applyGrace(g)).toBeNull();
  });
  it('Overboard has no moves', () => { expect(B.refugeMoves(g0, 'overboard')).toEqual([]); });
});

describe('Manna', () => {
  it('scores the table', () => {
    expect(B.mannaScore([1])).toBe(100); expect(B.mannaScore([5, 5])).toBe(100);
    expect(B.mannaScore([2, 2, 2])).toBe(200); expect(B.mannaScore([1, 1, 1])).toBe(1000);
    expect(B.mannaScore([4, 4, 4, 4])).toBe(800); expect(B.mannaScore([1, 2, 3, 4, 5, 6])).toBe(1500);
    expect(B.mannaScore([2, 2, 3, 3, 6, 6])).toBe(750);
    expect(B.mannaScore([2])).toBeNull(); expect(B.mannaScore([1, 3])).toBeNull();
  });
  it('finds the best keep, and spots worms', () => {
    expect(B.bestKeep([1, 1, 1, 5, 2, 3])).toEqual([1, 1, 1, 5]);
    expect(B.bust([2, 3, 4, 6, 2, 3])).toBe(true);
  });
});

describe('Frogs & Locusts', () => {
  it('deals a staff to everyone and one fewer plague than players', () => {
    const g = B.frogsDeal(4, 4);
    expect(g.hands.every((h) => h.some((c) => c.kind === 'staff'))).toBe(true);
    expect(g.draw.filter((c) => c.kind === 'plague').length).toBe(3);
  });
  it('a staff saves you from a plague and puts it back', () => {
    const g = B.frogsDeal(4, 2); g.draw.unshift({ id: 999, kind: 'plague', name: 'Frogs in your shoes' });
    const r = B.frogsDraw(g, 2);
    expect(r.saved).toBe(true); expect(r.g.draw[2].id).toBe(999); expect(r.g.hands[0].some((c) => c.kind === 'staff')).toBe(false);
  });
  it('no staff, you are out; last one standing wins', () => {
    const g = B.frogsDeal(4, 2); g.hands[0] = []; g.draw.unshift({ id: 999, kind: 'plague', name: 'Frogs in your shoes' });
    const r = B.frogsDraw(g); expect(r.outNow).toBe(true); expect(r.g.winner).toBe(1);
  });
  it('Pass it on makes the next player draw twice', () => {
    const g = B.frogsDeal(4, 3); g.hands[0].push({ id: 900, kind: 'action', name: 'Pass it on' });
    const n = B.frogsAct(g, 900)!; expect(n.turn).toBe(1); expect(n.owed).toBe(2);
    const a = B.frogsDraw({ ...n, draw: n.draw.filter((c) => c.kind !== 'plague') }); expect(a.g.turn).toBe(1);
    expect(B.frogsDraw(a.g).g.turn).toBe(2);
  });
  it('Peek shows three; Manna takes a card', () => {
    const g = B.frogsDeal(4, 2); g.hands[0].push({ id: 901, kind: 'action', name: 'Peek' }, { id: 902, kind: 'action', name: 'Manna' });
    expect(B.frogsAct(g, 901)!.seen!.length).toBe(3);
    const m = B.frogsAct(g, 902, 1)!; expect(m.hands[0].length).toBe(g.hands[0].length); expect(m.hands[1].length).toBe(g.hands[1].length - 1);
  });
});

describe('City of Refuge: the deck and the edges', () => {
  it('draws without replacement, and shuffles a fresh deck when it runs out', () => {
    const g = B.refugeStart(2, 3), a = B.refugeDraw(g);
    expect(a.card).toBe(g.deck[0]); expect(a.g.deck).toEqual(g.deck.slice(1)); expect(g.deck.length).toBe(47);
    const b = B.refugeDraw({ ...g, deck: [] });
    expect(b.g.deck.length).toBe(46); expect(b.g.seed).not.toBe(g.seed);
  });
  it('names its cards', () => { expect([B.RCARD_NAME('bump'), B.RCARD_NAME('overboard'), B.RCARD_NAME(7)]).toEqual(['Make Way', 'Overboard!', '7']); });
  it('never swaps or bumps a piece into a home lane', () => {
    // Player 1 at 43 stands on square 2, which would read as player 0's home lane (58).
    const g: B.Refuge = { ...B.refugeStart(2, 3), pieces: [[10, -1, -1, -1], [43, -1, -1, -1]] };
    expect(B.abs(1, 43)).toBe(2);
    expect(B.refugeMoves(g, 'bump')).toEqual([]);
    expect(B.refugeMoves(g, 11).some((m) => m.kind === 'swap')).toBe(false);
    // The other way round: the swap would put player 1 in player 1's lane.
    const h: B.Refuge = { ...g, pieces: [[13, -1, -1, -1], [0, -1, -1, -1]] };
    expect(B.abs(0, 13)).toBe(B.startSq(1) - 2);
    expect(B.refugeMoves(h, 11).some((m) => m.kind === 'swap')).toBe(false);
    // An ordinary swap still works.
    expect(B.refugeMoves({ ...g, pieces: [[20, -1, -1, -1], [10, -1, -1, -1]] }, 11).some((m) => m.kind === 'swap')).toBe(true);
  });
  it('sends nobody to Camp for a slide that cannot happen', () => {
    const g: B.Refuge = { ...B.refugeStart(2, 3), pieces: [[50, 55, -1, -1], [37, -1, -1, -1]] };
    const r = B.refugePlay(g, 1, B.refugeMoves(g, 1).find((m) => m.piece === 0 && m.kind === 'fwd')!);
    expect(r.slid).toBeUndefined(); expect(r.bumped).toEqual([]); expect(r.g.pieces[1][0]).toBe(37); expect(r.g.pieces[0][0]).toBe(51);
  });
});

describe('Frogs & Locusts: Sabbath, the computer and the lots', () => {
  const card = (id: number, kind: B.FCard['kind'], name: string): B.FCard => ({ id, kind, name });
  const table = (hand: B.FCard[], over: Partial<B.Frogs> = {}): B.Frogs => ({ draw: [card(90, 'blank', 'Hymn book')], hands: [hand, [card(80, 'blank', 'Biscuit tin')]], out: [false, false], turn: 0, owed: 1, ...over });
  it('Sabbath ends the whole turn, even when two draws are owed', () => {
    const n = B.frogsAct(table([card(1, 'action', 'Sabbath')], { owed: 2 }), 1)!;
    expect(n.turn).toBe(1); expect(n.owed).toBe(1);
  });
  it('the computer dodges a plague it has seen, and otherwise draws', () => {
    const hand = [card(1, 'action', 'Sabbath')];
    expect(B.frogsBot(table(hand, { seen: [card(9, 'plague', 'Frogs')] }), 1)).toEqual({ act: 1 });
    expect(B.frogsBot(table([card(2, 'blank', 'Flask of tea')]), 1)).toEqual({});
  });
  it('drawLots gives the asked number of lots from one to six, and logs them', () => {
    const l = new Lots(5), d = B.drawLots(l, 40, 'Ana');
    expect(d.length).toBe(40); expect(new Set(d)).toEqual(new Set([1, 2, 3, 4, 5, 6])); expect(l.log[0]).toMatchObject({ who: 'Ana', value: d[0] });
  });
});
