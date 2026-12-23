// Board and luck games: Serpents & Ladders (GAM-041), City of Refuge (GAM-040), Manna (GAM-073) and
// Frogs & Locusts (GAM-048). Solo against the computer, or 2+ people on one phone. Every board square and piece is
// described for screen readers, every move is a button, and players are told apart by shape as well as colour.
// Names are working titles, LEGAL_REVIEW (GAM-010). Points are bragging points only (LEG-031).
import { useEffect, useRef, useState } from 'react';
import { GameFrame, Players, Podium, Reveal, ScoreStrip, Kicker, Pass, LotDraw, useAnnounce, type Score } from './kit';
import { tap } from '../../ui/kit';
import { play } from '../../lib/sound';
import { Lots, newSeed } from '../../lib/games/lots';
import * as B from '../../lib/games/boards';
import { startingWith } from '../../lib/games/party';
import { CLIMBS, FALLS, VIPER, REFUGE, MANNA, STAFF } from '../../lib/games/content/cards';

type Props = { onExit: () => void };
const SHAPES = ['●', '▲', '■', '◆', '★', '⬟'];
const SHAPE_NAMES = ['circle', 'triangle', 'square', 'diamond', 'star', 'pentagon'];
const COLOURS = ['#F7B267', '#7FB2FF', '#C79BFF', '#FF8A80', '#8CE0B0', '#F2E58C'];
/** Solo play fills the other seats with the computer. */
const seats = (names: string[], bots = 1) => names.length === 1 ? ['You', ...['Barnabas', 'Lydia', 'Silas'].slice(0, bots)] : names;
const BOT_MS = 1300;

function Token({ p, small }: { p: number; small?: boolean }) {
  return <span className={`tok ${small ? 'sm' : ''}`} style={{ color: COLOURS[p] }} aria-hidden="true">{SHAPES[p]}</span>;
}
function Seat({ names, turn, extra }: { names: string[]; turn: number; extra?: (i: number) => string }) {
  return <ul className="amen-seats" aria-label="Players">{names.map((n, i) => <li key={n} aria-current={i === turn ? 'true' : undefined}>
    <Token p={i} small /><span>{n}<span className="sr-only">, {SHAPE_NAMES[i]}</span></span>{extra && <b>{extra(i)}</b>}</li>)}</ul>;
}

// ------------------------------------------------------------------ Serpents & Ladders ----------
export function SerpentsLadders({ onExit }: Props) {
  const [names, setNames] = useState<string[] | null>(null);
  const [g, setG] = useState<B.Serp | null>(null);
  const [last, setLast] = useState<B.SerpStep | null>(null);
  const lots = useRef(new Lots());
  const [say, region] = useAnnounce();
  const players = names ? seats(names) : [];
  const solo = names?.length === 1;
  const start = (n: string[]) => { setNames(n); setG(B.serpStart(seats(n).length)); setLast(null); lots.current = new Lots(); };
  const move = (lot: number) => {
    if (!g) return;
    const r = B.serpMove(g, lot), who = players[g.turn];
    setG(r.g); setLast(r);
    let line = `${who} drew ${lot}${r.bounced ? ', bounced off the top,' : ''} and landed on ${r.landed}.`;
    if (r.jump && !r.shook) line += ` ${r.jump.name}: ${r.to > r.landed ? 'up' : 'down'} to ${r.to}.`;
    if (r.shook) line += ` A serpent, but the viper charm holds. Shaken off.`;
    if (r.viper) line += ` Paul's viper. The next serpent cannot touch ${who === 'You' ? 'you' : who}.`;
    if (lot === 6 && r.g.winner === undefined) line += ' A six. Go again.';
    play(r.jump ? (r.to > r.landed ? 'success' : 'error') : 'tap'); say(line);
  };
  useEffect(() => {
    if (!g || !solo || g.winner !== undefined || g.turn === 0) return;
    const t = window.setTimeout(() => move(lots.current.draw([1, 2, 3, 4, 5, 6], players[g.turn])), BOT_MS);
    return () => window.clearTimeout(t);
  });
  const help = <><p>Draw a lot from one to six and move. Land at the foot of a climb and up you go. Land on a serpent and down you slide.</p>
    <p>Land on {VIPER.square}, Paul's viper, and you shake off the next serpent you meet (Acts 28:5). A six goes again. Land on 100 exactly to win; too far and you bounce back.</p></>;
  if (!names || !g) return <GameFrame title="Serpents & Ladders" gam="GAM-041" onExit={onExit} help={help}>
    <Players min={2} max={6} solo="Play the computer" onStart={start} intro={<><Kicker>Climbs and serpents</Kicker><p className="res-note">Jacob's ladder, Elijah's whirlwind and a short man in a tall tree. Mind the serpents.</p></>} />
  </GameFrame>;
  if (g.winner !== undefined) return <GameFrame title="Serpents & Ladders" gam="GAM-041" onExit={onExit} help={help}>
    <Podium game="serpents" computer={names.length === 1} title="Serpents & Ladders" scores={players.map((p, i) => [p, g.pos[i]])} unit="" onRematch={() => start(names)} onRevenge={names.length > 1 ? (f) => start(startingWith(names, f)) : undefined} /></GameFrame>;
  const jumpAt = new Map<number, B.SerpStep['jump']>([...CLIMBS, ...FALLS].map((j) => [j.from, j]));
  const squares = Array.from({ length: 100 }, (_, i) => 100 - i);
  const mine = !solo || g.turn === 0;
  return <GameFrame title="Serpents & Ladders" gam="GAM-041" onExit={onExit} help={help}>
    {region}
    <Seat names={players} turn={g.turn} extra={(i) => `${g.pos[i] || 'start'}${g.shield[i] ? ' · viper charm' : ''}`} />
    <ol className="snl" aria-label="The board, 100 down to 1">
      {squares.map((n) => {
        const { row, col } = B.cell(n); const j = jumpAt.get(n); const here = g.pos.map((p, i) => (p === n ? i : -1)).filter((i) => i >= 0);
        const label = `Square ${n}${j ? `, ${j.name} to ${j.to}` : ''}${n === VIPER.square ? ", Paul's viper" : ''}${here.length ? `. Here: ${here.map((i) => players[i]).join(', ')}` : ''}`;
        return <li key={n} className={`snl-sq ${j ? (j.to > n ? 'up' : 'down') : ''} ${n === VIPER.square ? 'viper' : ''}`} style={{ gridRow: 10 - row, gridColumn: col + 1 }} aria-label={label}>
          <span className="snl-n" aria-hidden="true">{n}</span>
          {j && <span className="snl-j" aria-hidden="true">{j.to > n ? '↑' : '↓'}{j.to}</span>}
          {here.length > 0 && <span className="snl-toks" aria-hidden="true">{here.map((i) => <Token key={i} p={i} small />)}</span>}
        </li>;
      })}
    </ol>
    {last?.jump && !last.shook && <Reveal refText={last.jump.ref} quote={last.jump.quote}><p className="kicker">{last.jump.name}</p><p className="res-note">{last.jump.line}</p></Reveal>}
    {last?.viper && <Reveal refText={VIPER.ref} quote={VIPER.quote}><p className="kicker">{VIPER.name}</p><p className="res-note">{VIPER.line}</p></Reveal>}
    {mine ? <LotDraw lots={lots.current} values={[1, 2, 3, 4, 5, 6]} who={players[g.turn]} onResult={move} label={`${solo ? 'Your' : `${players[g.turn]}'s`} turn: draw a lot`} />
      : <p className="res-note" aria-live="polite">{players[g.turn]} is drawing…</p>}
  </GameFrame>;
}

// ------------------------------------------------------------------ City of Refuge ----------
const CENTER = 160, R = 136;
function ringXY(s: number, r = R) { const a = (s / B.RING) * Math.PI * 2 - Math.PI / 2; return [CENTER + r * Math.cos(a), CENTER + r * Math.sin(a)] as const; }
function pieceXY(p: number, d: number, i: number): readonly [number, number] {
  if (d === -1) { const [x, y] = ringXY(B.startSq(p), R + 22); return [x + (i % 2) * 9 - 4, y + Math.floor(i / 2) * 9 - 4]; }
  if (d === B.HOME) { const [x, y] = ringXY(B.startSq(p) - 2, 28); return [x + i * 4 - 6, y]; }
  if (d >= B.LANE) return ringXY(B.startSq(p) - 2, R - 18 - (d - B.LANE) * 17);
  return ringXY(B.abs(p, d));
}
export function CityOfRefuge({ onExit }: Props) {
  const [names, setNames] = useState<string[] | null>(null);
  const [g, setG] = useState<B.Refuge | null>(null);
  const [card, setCard] = useState<B.RCard | null>(null);
  const [log, setLog] = useState('');
  const [sorry, setSorry] = useState<{ by: number; to: number } | null>(null);
  const [grace, setGrace] = useState<number[]>([]);
  const [shown, setShown] = useState<'overboard' | 'cities' | 'seventy' | 'jordan' | null>(null);
  const [say, region] = useAnnounce();
  const players = names ? seats(names, 1) : [];
  const solo = names?.length === 1;
  const where = (p: number, d: number) => (d === -1 ? 'Camp' : d === B.HOME ? 'the Tabernacle' : d >= B.LANE ? `home lane ${d - B.LANE + 1}` : `square ${B.abs(p, d)}`);
  const whose = (q: number) => (players[q] === 'You' ? 'your' : `${players[q]}'s`);
  const moveLabel = (gg: B.Refuge, m: B.RMove) => {
    const p = gg.turn, n = m.piece + 1, from = gg.pieces[p][m.piece];
    if (m.kind === 'out') return `Piece ${n} out of Camp`;
    if (m.kind === 'bump' && m.other) return `Piece ${n} out of Camp, onto ${whose(m.other[0])} piece ${m.other[1] + 1}`;
    if (m.kind === 'swap' && m.other) return `Piece ${n} swaps with ${whose(m.other[0])} piece ${m.other[1] + 1}`;
    return `Piece ${n}: ${where(p, from)} to ${where(p, m.to)}`;
  };
  const start = (n: string[]) => { const k = seats(n, 1).length; setNames(n); setG(B.refugeStart(k, newSeed())); setCard(null); setLog(''); setGrace(Array(k).fill(0)); setSorry(null); };
  const draw = () => { if (!g) return; const r = B.refugeDraw(g); setG(r.g); setCard(r.card); tap(6); play('tap');
    const moves = B.refugeMoves(r.g, r.card);
    say(`${players[r.g.turn]} drew ${B.RCARD_NAME(r.card)}.${r.card === 'overboard' ? ' Overboard! Lose your turn.' : moves.length ? '' : ' No move. The turn passes.'}`);
    if (r.card === 'overboard') setShown('overboard');
    return { g: r.g, card: r.card, moves };
  };
  const apply = (gg: B.Refuge, c: B.RCard, m: B.RMove | null) => {
    const who = players[gg.turn];
    const r = B.refugePlay(gg, c, m);
    let line = m ? `${who}: ${moveLabel(gg, m)}.` : c === 'overboard' ? `${who} went overboard, like Jonah.` : `${who} had no move.`;
    if (r.slid) { line += ` Across the Jordan, ${r.slid} squares.`; setShown('jordan'); }
    if (r.bumped.length) { line += ` ${r.bumped.map(([q]) => players[q]).join(' and ')} back to Camp.`; play('error'); if (!solo && r.bumped[0][0] !== gg.turn) setSorry({ by: gg.turn, to: r.bumped[0][0] }); }
    else play(m ? 'success' : 'tap');
    if (c === 2 && r.g.winner === undefined) line += ' A 2: draw again.';
    setLog(line); say(line); setG(r.g); setCard(null);
  };
  useEffect(() => {
    if (!g || !solo || g.winner !== undefined || g.turn === 0) return;
    const t = window.setTimeout(() => {
      if (!card) { draw(); return; }
      const ms = B.refugeMoves(g, card);
      // The computer prefers bumping, then whatever gets furthest along.
      const best = [...ms].sort((a, b) => (b.other ? 100 : 0) + b.to - ((a.other ? 100 : 0) + a.to))[0] ?? null;
      apply(g, card, best);
    }, BOT_MS);
    return () => window.clearTimeout(t);
  });
  const help = <><p>Get all four pieces from Camp to the Tabernacle. Everyone starts with one piece already on the road. Each turn, draw a card and move one piece. Only a 1 or a 2 brings another out of Camp. A 2 draws again.</p>
    <p>A 4 goes backwards. A 10 goes forward ten or back one. An 11 goes forward eleven or swaps places with someone (never onto the two squares just before the start of either of you). <b>Make Way</b> brings a piece out onto an opponent and sends them back to Camp. <b>Overboard!</b> loses your turn (Jonah 1:15).</p>
    <p>Land on someone and they go back to Camp, unless they are in a City of Refuge, the gold squares (Numbers 35:11). Land at the start of someone else's Jordan crossing and you slide across it.</p>
    <p>Once a game, <b>Seventy Times Seven</b> brings a piece straight out of Camp (Matthew 18:22).</p></>;
  if (!names || !g) return <GameFrame title="City of Refuge" gam="GAM-040" onExit={onExit} help={help}>
    <Players min={2} max={4} solo="Play the computer" onStart={start} intro={<><Kicker>Camp to Tabernacle</Kicker><p className="res-note">Four pieces each, a deck of lots, and gold cities where nobody can touch you. Bumping is allowed. Forgiveness is encouraged.</p></>} />
  </GameFrame>;
  const home = (i: number) => g.pieces[i].filter((d) => d === B.HOME).length;
  if (g.winner !== undefined) return <GameFrame title="City of Refuge" gam="GAM-040" onExit={onExit} help={help}>
    <Podium game="refuge" computer={names.length === 1} title="City of Refuge" scores={players.map((p, i) => [p, home(i) * 10 + grace[i]])} unit="pts" winners={[players[g.winner]]} onRematch={() => start(names)} onRevenge={names.length > 1 ? (f) => start(startingWith(names, f)) : undefined}
      note={<p className="res-note">Ten points for each piece home, one for every time someone was forgiven.</p>} /></GameFrame>;
  const moves = card ? B.refugeMoves(g, card) : [];
  const mine = !solo || g.turn === 0;
  const cite = shown ? REFUGE[shown] : null;
  return <GameFrame title="City of Refuge" gam="GAM-040" onExit={onExit} help={help}>
    {region}
    <Seat names={players} turn={g.turn} extra={(i) => `${home(i)} home${grace[i] ? ` · ${grace[i]} grace` : ''}`} />
    <svg className="refuge" viewBox="0 0 320 320" role="img" aria-label={players.map((n, i) => `${n}: ${g.pieces[i].map((d, k) => `piece ${k + 1} in ${where(i, d)}`).join(', ')}`).join('. ')}>
      <circle cx={CENTER} cy={CENTER} r={34} className="tab" />
      <text x={CENTER} y={CENTER + 4} textAnchor="middle" className="tab-t">Tabernacle</text>
      {Array.from({ length: B.RING }, (_, s) => { const [x, y] = ringXY(s); const cr = B.CROSSINGS.find((c) => s >= c.from && s <= c.from + c.len);
        return <circle key={s} cx={x} cy={y} r={6.4} className={B.CITIES.includes(s) ? 'city' : cr ? 'jordan' : 'sq'} style={cr ? { stroke: COLOURS[cr.owner] } : undefined} />; })}
      {players.map((_, p) => [0, 1, 2, 3, 4].map((k) => { const [x, y] = ringXY(B.startSq(p) - 2, R - 18 - k * 17); return <circle key={`${p}-${k}`} cx={x} cy={y} r={5.5} className="lane" style={{ stroke: COLOURS[p] }} />; }))}
      {g.pieces.map((ps, p) => ps.map((d, i) => { const [x, y] = pieceXY(p, d, i); return <g key={`${p}${i}`}><text x={x} y={y + 4} textAnchor="middle" className="pc-tok" style={{ fill: COLOURS[p] }}>{SHAPES[p]}</text>{d !== -1 && d !== B.HOME && <text x={x + 6} y={y - 3} className="pc-num">{i + 1}</text>}</g>; }))}
    </svg>
    {log && <p className="ask-log" aria-live="polite">{log}</p>}
    {cite && <Reveal refText={cite.ref} quote={cite.quote} />}
    {sorry && <div className="glass ask-who" role="group" aria-label="Forgive me?">
      <p className="kicker">{players[sorry.by]}: “Forgive me?”</p>
      <div className="res-acts">
        <button className="btn-sunset" onClick={() => { const gr = [...grace]; gr[sorry.by]++; gr[sorry.to]++; setGrace(gr); setShown('seventy'); say(`${players[sorry.to]} forgave ${players[sorry.by]}. A point of grace each.`); setSorry(null); }}>Forgiven</button>
        <button className="btn-ghost" onClick={() => { setLog(`${players[sorry.to]} says: not yet. Fair.`); setSorry(null); }}>Not yet</button>
      </div></div>}
    {!sorry && mine && <>
      {!card ? <div className="res-acts">
        <button className="btn-sunset lobby-btn" onClick={() => { setShown(null); draw(); }}>{solo ? 'Draw a card' : `${players[g.turn]}: draw a card`}</button>
        {g.grace[g.turn] && g.pieces[g.turn].includes(-1) && <button className="btn-ghost" onClick={() => { const n = B.applyGrace(g); if (n) { setG(n); setShown('seventy'); say(`${players[g.turn]} used Seventy Times Seven. A piece walks out of Camp.`); } }}>Seventy Times Seven</button>}
      </div> : <div className="glass ask-who">
        <p className="kicker">You drew {B.RCARD_NAME(card)}</p>
        <div className="moves">{moves.map((m, k) => <button key={k} className="chip" onClick={() => apply(g, card, m)}>{moveLabel(g, m)}</button>)}</div>
        {!moves.length && <button className="btn-ghost lobby-btn" onClick={() => apply(g, card, null)}>{card === 'overboard' ? 'Overboard! Pass the turn' : 'No move. Pass the turn'}</button>}
      </div>}
    </>}
    {!mine && <p className="res-note" aria-live="polite">{players[g.turn]} is playing…</p>}
  </GameFrame>;
}

// ------------------------------------------------------------------ Manna ----------
export function Manna({ onExit }: Props) {
  const [names, setNames] = useState<string[] | null>(null);
  const [target, setTarget] = useState(10000);
  const [scores, setScores] = useState<number[]>([]);
  const [turn, setTurn] = useState(0);
  const [drawn, setDrawn] = useState<number[]>([]);
  const [keep, setKeep] = useState<number[]>([]);
  const [banked, setBanked] = useState(0);
  const [left, setLeft] = useState(6);
  const [murmured, setMurmured] = useState<boolean[]>([]);
  const [msg, setMsg] = useState<{ text: string; cite?: keyof typeof MANNA } | null>(null);
  const lots = useRef(new Lots());
  const [say, region] = useAnnounce();
  const players = names ? seats(names) : [];
  const solo = names?.length === 1;
  const winner = scores.findIndex((s) => s >= target);
  const start = (n: string[]) => { const k = seats(n).length; setNames(n); setScores(Array(k).fill(0)); setTurn(0); setDrawn([]); setKeep([]); setBanked(0); setLeft(6); setMurmured(Array(k).fill(false)); setMsg(null); lots.current = new Lots(); };
  const kept = keep.map((i) => drawn[i]);
  const keptPts = B.mannaScore(kept);
  const next = (sc = scores) => { setTurn((t) => (t + 1) % sc.length); setDrawn([]); setKeep([]); setBanked(0); setLeft(6); };
  const gather = (n = left, b = banked, first = !b && !drawn.length) => {
    // Quail (Ex 16:13): a one-in-twelve evening where everyone eats.
    if (first && lots.current.int(12) === 0) { const sc = scores.map((s) => s + 300); setScores(sc); setMsg({ text: 'Quail at evening. Everyone gets 300.', cite: 'quail' }); say('Quail at evening. Everyone gets 300.'); }
    const d = B.drawLots(lots.current, n, players[turn]);
    setDrawn(d); setKeep([]); tap([6, 20, 6]);
    if (B.bust(d)) { play('error'); const line = `${players[turn]} drew ${d.join(', ')}. It bred worms, and stank. ${b ? `${b} points lost.` : ''}`; setMsg({ text: line, cite: 'bust' }); say(line); window.setTimeout(() => next(), solo && turn !== 0 ? BOT_MS : 0); return d; }
    say(`${players[turn]} drew ${d.join(', ')}.`); play('tap'); return d;
  };
  const press = (pts = keptPts, count = kept.length): [number, number] | null => { if (pts === null) return null; const b = banked + pts; const rest = left - count; const n = rest === 0 ? 6 : rest; setBanked(b); setLeft(n); setMsg(rest === 0 ? { text: 'Every lot scored. Six fresh ones.' } : null); setDrawn([]); setKeep([]); return [n, b]; };
  const bank = (pts = keptPts) => { if (pts === null) return; const total = banked + pts; const sc = [...scores]; sc[turn] += total; setScores(sc); play('success'); const line = `${players[turn]} gathered enough for today: ${total}.`; say(line); setMsg({ text: line }); next(sc); };
  const murmur = (who: number) => { const m = [...murmured]; m[who] = true; setMurmured(m); const line = `${players[who]} murmured. ${players[turn]} has to gather again.`; setMsg({ text: line, cite: 'murmur' }); say(line); const k = press(); if (k) window.setTimeout(() => gather(k[0], k[1], false), 50); };
  // The computer keeps the best lots and banks once it has a decent pile or few lots left.
  useEffect(() => {
    if (!solo || winner >= 0 || turn === 0 || !names) return;
    const t = window.setTimeout(() => {
      if (!drawn.length) { gather(); return; }
      if (B.bust(drawn)) return; // the bust timer passes the turn
      const best = B.bestKeep(drawn); const pts = B.mannaScore(best) ?? 0;
      const rest = left - best.length;
      const idx: number[] = []; const pool = [...drawn.entries()]; for (const v of best) { const k = pool.findIndex(([, x]) => x === v); idx.push(pool[k][0]); pool.splice(k, 1); }
      setKeep(idx);
      window.setTimeout(() => { if (banked + pts >= 1000 || (rest > 0 && rest <= 2 && banked + pts >= 300)) bank(pts); else { const k = press(pts, best.length); if (k) window.setTimeout(() => gather(k[0], k[1], false), 400); } }, 600);
    }, BOT_MS);
    return () => window.clearTimeout(t);
  });
  const help = <><p>Draw six lots. Keep the ones that score: a 1 is 100, a 5 is 50, three of a kind is 100 times the number (three 1s are 1,000), four, five or six of a kind double each time, a run of 1 to 6 is 1,500 and three pairs are 750.</p>
    <p>Then bank your points, or gather again with what is left. Draw nothing that scores and it bred worms: the turn's points are gone (Exodus 16:20). Score with all six and you get six fresh lots.</p>
    <p>Once a game, anyone else can <b>murmur</b> (Exodus 16:2) and make the gatherer go again. First to the target wins.</p></>;
  if (!names) return <GameFrame title="Manna" gam="GAM-073" onExit={onExit} help={help}>
    <Players min={2} max={8} solo="Play the computer" onStart={start} intro={<><Kicker>Push your luck</Kicker><p className="res-note">Gather as much as you dare, then stop. Greed goes mouldy.</p>
      <div className="seg" role="radiogroup" aria-label="Play to">{[5000, 10000].map((t) => <button key={t} role="radio" aria-checked={target === t} onClick={() => setTarget(t)}>{t.toLocaleString('en-GB')}</button>)}</div></>} />
  </GameFrame>;
  if (winner >= 0) return <GameFrame title="Manna" gam="GAM-073" onExit={onExit} help={help}>
    <Podium game="manna" computer={names.length === 1} title="Manna" scores={players.map((p, i) => [p, scores[i]])} onRematch={() => start(names)} onRevenge={names.length > 1 ? (f) => start(startingWith(names, f)) : undefined} note={<Reveal refText={MANNA.cap.ref} quote={MANNA.cap.quote}><p className="kicker">Whoever won, nobody went hungry</p></Reveal>} /></GameFrame>;
  const mine = !solo || turn === 0;
  return <GameFrame title="Manna" gam="GAM-073" onExit={onExit} help={help}>
    {region}
    <ScoreStrip scores={players.map((p, i) => [p, scores[i]] as Score)} turn={players[turn]} />
    <p className="res-note">To {target.toLocaleString('en-GB')} · {players[turn]} has {banked} this turn{keptPts ? ` + ${keptPts} kept` : ''}</p>
    <ul className="manna-lots" aria-label="Lots drawn">{drawn.map((v, i) => {
      const on = keep.includes(i);
      return <li key={i}><button className="manna-lot" aria-pressed={on} disabled={!mine} aria-label={`${v}${on ? ', kept' : ''}`} onClick={() => { tap(4); setKeep(on ? keep.filter((k) => k !== i) : [...keep, i]); }}>
        <span aria-hidden="true">{v}</span></button></li>;
    })}</ul>
    {msg && <div aria-live="polite">{msg.cite ? <Reveal refText={MANNA[msg.cite].ref} quote={MANNA[msg.cite].quote}><p className="res-note">{msg.text}</p></Reveal> : <p className="res-note">{msg.text}</p>}</div>}
    {mine && (drawn.length === 0
      ? <button className="btn-sunset lobby-btn" onClick={() => gather()}>{banked ? `Gather ${left} more` : `${solo ? 'Your' : `${players[turn]}'s`} turn: draw ${left} lots`}</button>
      : <>
        {kept.length > 0 && keptPts === null && <p className="res-note">Only scoring lots can be kept.</p>}
        <div className="res-acts">
          <button className="btn-ghost" disabled={keptPts === null} onClick={() => { const k = press(); if (k) gather(k[0], k[1], false); }}>Keep and gather again</button>
          <button className="btn-sunset" disabled={keptPts === null} onClick={() => bank()}>Bank {keptPts !== null ? banked + keptPts : ''}</button>
        </div>
        <button className="btn-ghost lobby-btn" onClick={() => { const best = B.bestKeep(drawn); const pool = [...drawn.entries()]; setKeep(best.map((v) => { const k = pool.findIndex(([, x]) => x === v); const [i] = pool[k]; pool.splice(k, 1); return i; })); }}>Pick the best for me</button>
      </>)}
    {!solo && drawn.length > 0 && <div className="murmur">{players.map((p, i) => i !== turn && !murmured[i] && <button key={p} className="chip" disabled={keptPts === null} onClick={() => murmur(i)}>{p} murmurs</button>)}</div>}
    {!mine && <p className="res-note" aria-live="polite">{players[turn]} is gathering…</p>}
  </GameFrame>;
}

// ------------------------------------------------------------------ Frogs & Locusts ----------
const PLACES: [string, (n: number) => number][] = [['On top', () => 0], ['Second', () => 1], ['In the middle', (n) => Math.floor(n / 2)], ['At the bottom', (n) => n]];
export function FrogsLocusts({ onExit }: Props) {
  const [names, setNames] = useState<string[] | null>(null);
  const [g, setG] = useState<B.Frogs | null>(null);
  const [ready, setReady] = useState(true);
  const [hide, setHide] = useState<B.FCard | null>(null);
  const [log, setLog] = useState('');
  const [target, setTarget] = useState<number | null>(null);
  const [say, region] = useAnnounce();
  const players = names ? seats(names, 2) : [];
  const solo = names?.length === 1;
  const start = (n: string[]) => { setNames(n); setG(B.frogsDeal(newSeed(), seats(n, 2).length)); setReady(n.length === 1); setLog(''); setHide(null); };
  const after = (n: B.Frogs, line: string) => { setLog(line); say(line); if (!solo && n.turn !== g!.turn) setReady(false); setG(n); setTarget(null); };
  const draw = (back?: number) => {
    const p = g!.turn, who = players[p];
    const hasStaff = g!.hands[p].some((c) => c.kind === 'staff');
    const top = g!.draw[0];
    if (top.kind === 'plague' && hasStaff && back === undefined && (!solo || p === 0)) { setHide(top); play('error'); say(`${top.name}! Your staff stops it. Where does the plague go back?`); return; }
    const r = B.frogsDraw(g!, back ?? new Lots().int(g!.draw.length));
    setHide(null);
    if (r.outNow) { play('error'); after(r.g, `${who} drew ${r.card.name}. No staff. ${who === 'You' ? "You're" : `${who} is`} out.`); return; }
    if (r.saved) { play('success'); after(r.g, `${who} drew ${r.card.name}, stretched out the staff, and lived. The plague went back in the pile.`); return; }
    play('tap'); after(r.g, `${who} drew a card.`);
  };
  const act = (id: number, t?: number) => {
    const card = g!.hands[g!.turn].find((c) => c.id === id)!;
    if (card.name === 'Manna' && t === undefined) { setTarget(id); return; }
    const n = B.frogsAct(g!, id, t, newSeed()); if (!n) return;
    tap(6); play('tap');
    after(n, `${players[g!.turn]} played ${card.name}.${t !== undefined ? ` Took a card from ${players[t]}.` : ''}`);
  };
  useEffect(() => {
    if (!g || !solo || g.winner !== undefined || g.turn === 0) return;
    const t = window.setTimeout(() => { const m = B.frogsBot(g, newSeed()); if (m.act !== undefined) act(m.act, m.target); else draw(); }, BOT_MS);
    return () => window.clearTimeout(t);
  });
  const help = <><p>Take turns drawing a card. Somewhere in the pile are plagues. Draw one without Moses' staff and you are out. With a staff, you survive and slip the plague back into the pile wherever you like.</p>
    <p>Before you draw, you can play action cards: <b>Peek</b> at the top three, <b>Shuffle</b>, <b>Sabbath</b> (end your turn without drawing), <b>Pass it on</b> (the next player draws twice) or <b>Manna</b> (take a card from someone). Last one standing wins.</p></>;
  if (!names || !g) return <GameFrame title="Frogs & Locusts" gam="GAM-048" onExit={onExit} help={help}>
    <Players min={2} max={5} solo="Play the computer" onStart={start} intro={<><Kicker>Mind the plagues</Kicker><p className="res-note">Frogs in your shoes. Flies in the fellowship tea. Keep your staff close.</p></>} />
  </GameFrame>;
  if (g.winner !== undefined) return <GameFrame title="Frogs & Locusts" gam="GAM-048" onExit={onExit} help={help}>
    <Podium game="frogs" computer={names.length === 1} title="Frogs & Locusts" scores={players.map((p, i) => [p, i === g.winner ? 1 : 0])} unit="" onRematch={() => start(names)} onRevenge={names.length > 1 ? (f) => start(startingWith(names, f)) : undefined} /></GameFrame>;
  const me = g.turn, mine = !solo || me === 0;
  if (!solo && !ready) return <GameFrame title="Frogs & Locusts" gam="GAM-048" onExit={onExit} help={help}>{region}{log && <p className="res-note">{log}</p>}<Pass to={players[me]} onReady={() => setReady(true)} /></GameFrame>;
  const viewer = solo ? 0 : me;
  const hand = g.hands[viewer];
  const staffs = hand.filter((c) => c.kind === 'staff').length;
  return <GameFrame title="Frogs & Locusts" gam="GAM-048" onExit={onExit} help={help}>
    {region}
    <Seat names={players} turn={me} extra={(i) => (g.out[i] ? 'out' : `${g.hands[i].length} cards`)} />
    <div className="frog-pile"><span className="frog-deck" aria-hidden="true">{g.draw.length}</span><p className="res-note">{g.draw.length} cards in the pile · {g.draw.filter((c) => c.kind === 'plague').length} plagues somewhere{g.owed > 1 ? ` · ${players[me]} draws ${g.owed}` : ''}</p></div>
    {log && <p className="ask-log" aria-live="polite">{log}</p>}
    {hide ? <div className="glass ask-who" role="group" aria-label="Where does the plague go?">
      <Reveal refText={STAFF.ref} quote={STAFF.quote}><p className="kicker">{hide.name}! Staff out</p></Reveal>
      <p className="res-note">Slip it back. Nobody else is watching. Right?</p>
      <div className="moves">{PLACES.map(([l, f]) => <button key={l} className="chip" onClick={() => draw(f(g.draw.length - 1))}>{l}</button>)}</div>
    </div> : <>
      {g.seen && mine && <div className="glass ask-who"><p className="kicker">Top three, for your eyes only</p><ol className="peek">{g.seen.map((c) => <li key={c.id}>{c.name}</li>)}</ol></div>}
      <h2 className="lobby-h">{mine ? (solo ? 'Your hand' : `${players[me]}'s hand`) : `${players[me]} is deciding…`}</h2>
      <p className="res-note">{staffs ? `${staffs} staff${staffs > 1 ? 's' : ''}. You're covered for ${staffs === 1 ? 'one plague' : `${staffs} plagues`}.` : 'No staff. Tread carefully.'}</p>
      <ul className="hand-sets">{hand.filter((c) => c.kind === 'action').map((c) => <li key={c.id} className="glass hand-set">
        <p className="kicker">{c.name}</p><p className="res-note">{c.text}</p>
        {mine && <button className="btn-ghost" onClick={() => act(c.id)}>Play {c.name}</button>}
        {target === c.id && <div className="moves">{players.map((p, i) => i !== me && !g.out[i] && g.hands[i].length > 0 && <button key={p} className="chip" onClick={() => act(c.id, i)}>From {p}</button>)}</div>}
      </li>)}</ul>
      {hand.some((c) => c.kind === 'blank') && <p className="res-note">Also in your hand: {hand.filter((c) => c.kind === 'blank').map((c) => c.name.toLowerCase()).join(', ')}. Useless, but yours.</p>}
      {mine && !g.out[me] && <button className="btn-sunset lobby-btn" onClick={() => draw()}>Draw a card</button>}
    </>}
  </GameFrame>;
}
