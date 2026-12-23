// Card games: Patience of Job (GAM-079), Bible Snap (GAM-077), Pairs (GAM-078), Fishers of Men (GAM-075),
// Bible Families (GAM-076) and Amen! (GAM-074). Every card is a button with a full spoken name (ACC-006); colour is
// never the only cue (Amen! cards carry a shape); timers can be slowed or switched off (ACC-007).
// Names are working titles, LEGAL_REVIEW (GAM-010). Points are bragging points only (LEG-031).
import { useEffect, useMemo, useRef, useState } from 'react';
import { Undo2 } from 'lucide-react';
import { GameFrame, Players, Podium, Reveal, ScoreStrip, Kicker, Pass, useAnnounce, useSettings, type Score } from './kit';
import { tap } from '../../ui/kit';
import { play } from '../../lib/sound';
import { startingWith } from '../../lib/games/party';
import { Lots, dayKey, daySeed, newSeed } from '../../lib/games/lots';
import { markDaily } from '../../lib/games/records';
import * as G from '../../lib/games/cardgames';
import { AMEN, JOB } from '../../lib/games/content/cards';

type Props = { onExit: () => void };
const BOTS = ['Barnabas', 'Lydia', 'Silas', 'Dorcas'];
const bot = (name: string) => BOTS.includes(name);

// ------------------------------------------------------------------ Patience of Job ----------
function PlayingCard({ c, sel, onClick, label }: { c?: G.PCard; sel?: boolean; onClick?: () => void; label?: string }) {
  if (!c) return <button className="pc pc-empty" onClick={onClick} aria-label={label ?? 'Empty space'} />;
  if (!c.up) return <span className="pc pc-back" role="img" aria-label="Face-down card" />;
  return <button className={`pc ${G.red(c.s) ? 'pc-red' : ''}`} aria-pressed={sel} onClick={onClick} aria-label={label ?? G.cardName(c)}>
    <span className="pc-r">{G.RANKS[c.r]}</span><span className="pc-s" aria-hidden="true">{G.SUITS[c.s]}</span>
  </button>;
}

export function PatienceOfJob({ onExit }: Props) {
  const [day, setDay] = useState(dayKey); // the day this deal belongs to, even if it is finished after midnight
  const [daily, setDaily] = useState(true);
  const [hist, setHist] = useState<G.Patience[]>(() => [G.deal(daySeed())]);
  const [sel, setSel] = useState<G.From | null>(null);
  const [streakN, setStreakN] = useState(0);
  const [say, region] = useAnnounce();
  const g = hist[hist.length - 1];
  const won = G.won(g);
  const push = (n: G.Patience | null, msg?: string) => {
    setSel(null);
    if (!n) { play('error'); say('That card does not go there.'); return; }
    tap(6); play('tap'); setHist([...hist, n]); if (msg) say(msg);
    if (G.won(n)) { play('achievement'); if (daily) setStreakN(markDaily('patience', day)); }
  };
  const restart = (d: boolean) => { const now = new Date(), s = d ? daySeed(now) : newSeed(); setDay(dayKey(now)); setStreakN(0); setDaily(d); setHist([G.deal(s)]); setSel(null); };
  const pick = (f: G.From) => {
    if (sel && JSON.stringify(sel) === JSON.stringify(f)) { push(G.autoMove(g, f), 'Moved.'); return; }
    if (sel && f.kind === 'tab') { push(G.move(g, sel, { kind: 'tab', i: f.i })); return; }
    if (sel && f.kind === 'found') { push(G.move(g, sel, { kind: 'found', i: f.i })); return; }
    if (!G.moving(g, f).length) return;
    tap(4); setSel(f); say(`Picked up ${G.moving(g, f).map(G.cardName).join(', ')}. Tap where it goes, or tap it again to send it.`);
  };
  const toTab = (i: number) => { if (sel) push(G.move(g, sel, { kind: 'tab', i })); };
  const toFound = (i: number) => sel ? push(G.move(g, sel, { kind: 'found', i })) : pick({ kind: 'found', i });
  const isSel = (f: G.From) => !!sel && JSON.stringify(sel) === JSON.stringify(f);

  return <GameFrame title="Patience of Job" gam="GAM-079" onExit={onExit} help={<>
    <p>Classic patience. Build four piles, ace to king, one per suit. In the columns, stack down in alternating colours. Only a king goes in an empty column.</p>
    <p>Tap a card to pick it up, then tap where it goes. Tap the same card twice and it finds a home on its own.</p>
    <p>The daily deal is the same for everyone today, so you can compare notes.</p></>}>
    {region}
    <div className="pt-top">
      <div className="seg" role="radiogroup" aria-label="Which deal">
        <button role="radio" aria-checked={daily} onClick={() => restart(true)}>Daily deal</button>
        <button role="radio" aria-checked={!daily} onClick={() => restart(false)}>New deal</button>
      </div>
      <span className="pt-moves">{g.moves} moves</span>
      <button className="ibtn" aria-label="Undo" disabled={hist.length < 2} onClick={() => { tap(); setSel(null); setHist(hist.slice(0, -1)); }}><Undo2 size={20} /></button>
    </div>
    {won ? <section className="podium" aria-live="polite">
      <Kicker>Done in {g.moves} moves</Kicker>
      <h2 className="res-name sm">Patience, rewarded</h2>
      {daily && streakN > 0 && <p className="res-note">{streakN === 1 ? 'Day one of your streak.' : `${streakN} days in a row. Job would be proud.`}</p>}
      <Reveal refText={JOB.ref} quote={JOB.quote} />
      <div className="res-acts"><button className="btn-sunset" onClick={() => restart(false)}>Deal again</button></div>
    </section> : <div className="pt">
      <div className="pt-row">
        <button className="pc pc-stock" aria-label={g.stock.length ? `Stock, ${g.stock.length} cards. Turn one over` : 'Turn the pile back over'} onClick={() => push(G.draw(g))}>
          <span aria-hidden="true">{g.stock.length || '↺'}</span>
        </button>
        <PlayingCard c={g.waste[g.waste.length - 1]} sel={isSel({ kind: 'waste' })} onClick={() => pick({ kind: 'waste' })} label={g.waste.length ? undefined : 'Nothing turned over yet'} />
        <span className="pt-gap" />
        {g.found.map((f, i) => <PlayingCard key={i} c={f[f.length - 1]} sel={isSel({ kind: 'found', i })} onClick={() => toFound(i)}
          label={f.length ? `Home pile ${i + 1}: ${G.cardName(f[f.length - 1])}` : `Empty home pile ${i + 1}`} />)}
      </div>
      <div className="pt-tab">{g.tab.map((col, i) => <ol key={i} className="pt-col" aria-label={`Column ${i + 1}`}>
        {col.length === 0 && <li><PlayingCard onClick={() => toTab(i)} label={`Empty column ${i + 1}`} /></li>}
        {col.map((c, at) => <li key={at}><PlayingCard c={c} sel={isSel({ kind: 'tab', i, at })} onClick={() => sel && !c.up ? toTab(i) : sel && at === col.length - 1 && !isSel({ kind: 'tab', i, at }) ? toTab(i) : pick({ kind: 'tab', i, at })} /></li>)}
      </ol>)}</div>
      {G.canFinish(g) && <button className="btn-sunset lobby-btn" onClick={() => push(G.finish(g), 'All home.')}>Send them all home</button>}
    </div>}
  </GameFrame>;
}

// ------------------------------------------------------------------ Bible Snap ----------
const SPEEDS: [string, number][] = [['Gentle', 2600], ['Brisk', 1700], ['Snappy', 1100]];
export function BibleSnap({ onExit }: Props) {
  const [s] = useSettings();
  const [names, setNames] = useState<string[] | null>(null);
  const [speed, setSpeed] = useState(1);
  const [seed, setSeed] = useState(newSeed);
  const deck = useMemo(() => G.snapDeck(seed), [seed]);
  const [n, setN] = useState(0);
  const [scores, setScores] = useState<Record<string, number>>({});
  const [last, setLast] = useState<{ who: string; ok: boolean; card?: G.SnapCard } | null>(null);
  const [say, region] = useAnnounce();
  const pile = deck.slice(0, n);
  const over = n > deck.length; // the last card gets its turn too: the round ends one step after it
  const manual = s.timer === 0;
  const ms = SPEEDS[speed][1] * (s.timer || 1);
  const solo = names?.length === 1;
  const players = solo ? ['You', 'Barnabas'] : names ?? [];
  const snapped = useRef(-1);
  useEffect(() => {
    if (!names || over || manual) return;
    const t = window.setTimeout(() => setN((x) => x + 1), ms);
    return () => window.clearTimeout(t);
  }, [names, n, over, manual, ms]);
  // The computer snaps a beat after a match, slower than a quick human.
  useEffect(() => {
    if (!solo || !G.isSnap(pile) || snapped.current === n) return;
    const t = window.setTimeout(() => snap('Barnabas'), Math.min(ms * 0.8, 1400));
    return () => window.clearTimeout(t);
  });
  const snap = (who: string) => {
    if (over) return;
    const ok = G.isSnap(pile) && snapped.current !== n;
    if (ok) snapped.current = n;
    setScores((x) => ({ ...x, [who]: (x[who] ?? 0) + (ok ? 1 : -1) }));
    setLast({ who, ok, card: ok ? pile[pile.length - 1] : undefined });
    if (ok) { play('success'); tap([10, 30, 10]); say(`${who === 'You' ? 'You' : who} snapped ${pile[pile.length - 1].word}.`); }
    else { play('error'); tap(20); say(`${who === 'You' ? 'You' : who} snapped too soon. Minus one.`); }
  };
  const restart = () => { setSeed(newSeed()); setN(0); setScores({}); setLast(null); snapped.current = -1; };
  if (!names) return <GameFrame title="Bible Snap" gam="GAM-077" onExit={onExit}>
    <Players min={2} max={4} solo="Play the computer" onStart={setNames} intro={<>
      <Kicker>Snap</Kicker><p className="res-note">Verse words flip over one at a time. Two the same in a row? Hit your button first. Snap too soon and it costs you.</p>
      <div className="seg" role="radiogroup" aria-label="Speed">{SPEEDS.map(([l], i) => <button key={l} role="radio" aria-checked={speed === i} onClick={() => setSpeed(i)}>{l}</button>)}</div>
    </>} />
  </GameFrame>;
  const top = pile[pile.length - 1];
  return <GameFrame title="Bible Snap" gam="GAM-077" onExit={onExit}>
    {region}
    <ScoreStrip scores={players.map((p) => [p, scores[p] ?? 0] as Score)} />
    {over ? <Podium game="snap" computer={solo} title="Bible Snap" scores={players.map((p) => [p, scores[p] ?? 0])} onRematch={restart} /> : <>
      <div className="snap-pile" aria-live="off">
        {pile.length > 1 && <div className="snap-card under" aria-hidden="true">{pile[pile.length - 2].word}</div>}
        <div className={`snap-card ${top ? '' : 'empty'}`} key={n}>{top ? top.word : 'Ready?'}</div>
      </div>
      <p className="res-note">{deck.length - n} cards left</p>
      {last && <div className="snap-last" aria-live="polite">{last.ok && last.card
        ? <Reveal refText={last.card.ref} quote={last.card.quote}><p className="kicker">{last.who === 'You' ? 'You' : last.who} snapped {last.card.word}</p></Reveal>
        : <p className="res-note">{last.who === 'You' ? 'You' : last.who} snapped too soon. Minus one, and a little grace.</p>}</div>}
      <div className={`snap-btns n${solo ? 1 : players.length}`}>
        {players.filter((p) => !bot(p) || !solo).map((p) => <button key={p} className="btn-sunset snap-btn" onClick={() => snap(p)}>Snap{players.length > 1 && !solo ? `, ${p}` : '!'}</button>)}
      </div>
      {manual && <button className="btn-ghost lobby-btn" onClick={() => setN(n + 1)}>{n < deck.length ? 'Turn the next card' : 'Finish'}</button>}
    </>}
  </GameFrame>;
}

// ------------------------------------------------------------------ Pairs ----------
const PAIRS_BOT = 'Barnabas';
export function Pairs({ onExit }: Props) {
  const [names, setNames] = useState<string[] | null>(null);
  const [vsBot, setVsBot] = useState(false); // kept apart from the name: a real Barnabas may be playing
  const [odd, setOdd] = useState(false);
  const [seed, setSeed] = useState(newSeed);
  const board = useMemo(() => G.pairsBoard(seed, odd), [seed, odd]);
  const [open, setOpen] = useState<number[]>([]);
  const [found, setFound] = useState<number[]>([]);
  const [turn, setTurn] = useState(0);
  const [moves, setMoves] = useState(0);
  const [scores, setScores] = useState<Record<string, number>>({});
  const [shown, setShown] = useState<number | null>(null);
  const [seen, setSeen] = useState<number[]>([]);
  const [say, region] = useAnnounce();
  const [s] = useSettings();
  const players = names ?? [];
  const who = players[turn % Math.max(players.length, 1)];
  const done = found.length === board.pairs.length;
  const bot = vsBot && who === PAIRS_BOT;
  useEffect(() => {
    if (!bot || done || open.length === 2) return;
    const t = window.setTimeout(() => {
      const hidden = board.tiles.filter((x) => !found.includes(x.pair)).map((x) => x.id);
      const pick = G.pairsBot(board.tiles, hidden, seen, open[0] ?? null, new Lots()); // choose once: asked inside find(), it chose afresh for every card and could match none
      flip(board.tiles.find((x) => x.id === pick)!);
    }, 1300);
    return () => clearTimeout(t);
  }, [bot, done, open, found]);
  const flip = (t: G.Tile) => {
    if (open.length === 2 || open.includes(t.id) || found.includes(t.pair)) return;
    tap(4); play('tap');
    const o = [...open, t.id]; setOpen(o); setSeen([...new Set([...seen, t.id])]); say(bot ? `${who} turned over ${t.label}` : t.label);
    if (o.length < 2) return;
    setMoves(moves + 1);
    const [a, b] = o.map((id) => board.tiles.find((x) => x.id === id)!);
    if (a.pair === b.pair) {
      play('success'); setFound([...found, a.pair]); setShown(a.pair); setOpen([]);
      setScores({ ...scores, [who]: (scores[who] ?? 0) + 1 });
      say(`${board.pairs[a.pair].a} and ${board.pairs[a.pair].b}. A pair.`);
    } else {
      window.setTimeout(() => { setOpen([]); setTurn((x) => x + 1); }, 1400 * (s.timer || 1.5));
    }
  };
  const next = (o: boolean) => { setOdd(o); setSeed(newSeed()); setOpen([]); setFound([]); setMoves(0); setShown(null); setSeen([]); setTurn(0); if (!o) setScores({}); };
  if (!names) return <GameFrame title="Pairs" gam="GAM-078" onExit={onExit}>
    <Players min={2} max={6} solo="Play on my own" onStart={setNames} intro={<><Kicker>Memory</Kicker><p className="res-note">Twelve cards, six famous pairs. Find who goes with whom. Match one and you go again.</p><button className="btn-ghost lobby-btn" onClick={() => { setVsBot(true); setNames(['You', PAIRS_BOT]); }}>Play the computer</button></>} />
  </GameFrame>;
  const solo = players.length === 1;
  const p = shown !== null ? board.pairs[shown] : null;
  return <GameFrame title={odd ? 'Pairs: unlikely duos' : 'Pairs'} gam="GAM-078" onExit={onExit}>
    {region}
    {!solo && <ScoreStrip scores={players.map((n) => [n, scores[n] ?? 0] as Score)} turn={who} />}
    {done ? (odd ? <Podium game="pairs" computer={vsBot} title="Pairs" scores={solo ? [['', moves]] : players.map((n) => [n, scores[n] ?? 0])} unit={solo ? 'moves' : 'pairs'} lowWins={solo} onRematch={() => next(false)} onRevenge={solo ? undefined : (f) => { setNames(startingWith(players, f)); next(false); }} />
      : <section className="podium"><Kicker>All found in {moves} moves</Kicker><h2 className="res-name sm">Bonus round</h2>
        <p className="res-note">Now the unlikely duos. A prophet and his catering birds, and friends.</p>
        <div className="res-acts"><button className="btn-sunset" onClick={() => next(true)}>Bring on the odd ones</button></div></section>)
    : <>
      <p className="res-note" aria-live="polite">{solo ? `${moves} moves` : who === 'You' ? 'Your turn' : `${who}'s turn`}</p>
      <ul className="pairs-grid">{board.tiles.map((t) => {
        const up = open.includes(t.id) || found.includes(t.pair);
        return <li key={t.id}><button className={`pair-tile ${up ? 'up' : ''} ${found.includes(t.pair) ? 'got' : ''}`} aria-label={up ? t.label : 'Hidden card'} aria-pressed={up} aria-disabled={bot} onClick={() => { if (!bot) flip(t); }}>
          <span>{up ? t.label : ''}</span></button></li>;
      })}</ul>
      {p && <Reveal refText={p.ref} quote={p.quote}><p className="kicker">{p.a} and {p.b}</p></Reveal>}
    </>}
  </GameFrame>;
}

// ------------------------------------------------------------------ Fishers of Men / Bible Families ----------
function AskGameScreen({ onExit, mode }: Props & { mode: 'fish' | 'family' }) {
  const title = mode === 'fish' ? 'Fishers of Men' : 'Bible Families';
  const gam = mode === 'fish' ? 'GAM-075' : 'GAM-076';
  const [names, setNames] = useState<string[] | null>(null);
  const [g, setG] = useState<G.AskGame | null>(null);
  const [ready, setReady] = useState(false);
  const [from, setFrom] = useState<number | null>(null);
  const [log, setLog] = useState('');
  const [made, setMade] = useState<string | null>(null);
  const [say, region] = useAnnounce();
  const solo = names?.length === 1;
  const players = solo ? ['You', 'Barnabas', 'Lydia'] : names ?? [];
  const start = (n: string[]) => { const ps = n.length === 1 ? 3 : n.length; setNames(n); setG(G.askStart(G.askDeal(newSeed(), ps, mode))); setReady(n.length === 1); setLog(''); setMade(null); };
  const over = g ? G.askOver(g) : false;
  const me = g?.turn ?? 0;
  const human = !solo || me === 0;
  const after = (r: G.AskResult, asker: string, target: string, what: string) => {
    const label = G.cardLabel(r.g, what);
    const set = r.g.sets.find((s) => s.id === G.setOf(what))!;
    const ask = mode === 'fish' ? `${set.name}` : label;
    let line = r.got ? `${asker} asked ${target} for ${ask} and got ${r.got === 1 ? 'one' : r.got}.` : mode === 'fish' ? `${asker} asked ${target} for ${ask}. "Go fishing."${r.fished && asker === 'You' ? ` You caught ${G.cardLabel(r.g, r.fished)}.` : ''}` : `${asker} asked ${target} for ${label}. Not there.`;
    if (set.gasp && label === set.gasp) line += ' The room gasps.';
    const newSet = r.g.made.flat().find((s) => !g!.made.flat().includes(s));
    if (newSet) { line += ` ${asker} completed ${r.g.sets.find((s) => s.id === newSet)!.name}.`; setMade(newSet); play('achievement'); } else play(r.got ? 'success' : 'tap');
    setLog(line); say(line); setG(r.g); setFrom(null);
    if (!solo && r.g.turn !== g!.turn) setReady(false);
  };
  // Computer turns in solo play.
  useEffect(() => {
    if (!g || !solo || over || g.turn === 0) return;
    const t = window.setTimeout(() => {
      const { from: f, what } = G.botAsk(g, g.turn, newSeed());
      after(G.ask(g, f, what), players[g.turn], players[f] === 'You' ? 'you' : players[f], what);
    }, 1500);
    return () => window.clearTimeout(t);
  });
  if (!names || !g) return <GameFrame title={title} gam={gam} onExit={onExit}>
    <Players min={2} max={6} solo="Play the computer" onStart={start} intro={<><Kicker>{mode === 'fish' ? 'Matthew 4:19' : 'Happy families, Bible style'}</Kicker>
      <p className="res-note">{mode === 'fish' ? 'Collect sets of four: disciples, Gospels, prophets and more. Ask anyone for a set you hold. If they have none, go fishing.' : 'Collect whole households. Ask someone for one named person from a family you hold. Get them and you go again.'}</p></>} />
  </GameFrame>;
  const scores: Score[] = players.map((p, i) => [p, g.made[i].length]);
  if (over) return <GameFrame title={title} gam={gam} onExit={onExit}><Podium game={mode} computer={solo} title={title} scores={scores} unit="sets" onRematch={() => start(names)} onRevenge={names.length > 1 ? (f) => start(startingWith(names, f)) : undefined} /></GameFrame>;
  if (!solo && !ready) return <GameFrame title={title} gam={gam} onExit={onExit}>{region}{log && <p className="res-note">{log}</p>}<Pass to={players[me]} onReady={() => setReady(true)} /></GameFrame>;
  const mine = g.hands[human ? me : 0];
  const bySet = g.sets.map((s) => ({ s, cards: mine.filter((c) => G.setOf(c) === s.id) })).filter((x) => x.cards.length);
  const lastSet = made ? g.sets.find((s) => s.id === made) : null;
  return <GameFrame title={title} gam={gam} onExit={onExit}>
    {region}
    <ScoreStrip scores={scores} turn={players[me]} />
    {log && <p className="ask-log" aria-live="polite">{log}</p>}
    {lastSet && <Reveal refText={lastSet.ref} quote={lastSet.quote}><p className="kicker">{lastSet.name}</p></Reveal>}
    {human && mine.length > 0 && <div className="glass ask-who" role="group" aria-label="Who will you ask?">
      <p className="kicker">Ask who?</p>
      <div className="seg">{players.map((p, i) => i === me || !g.hands[i].length ? null : <button key={p} aria-pressed={from === i} onClick={() => { tap(); setFrom(i); }}>{p} · {g.hands[i].length}</button>)}</div>
      {from === null && <p className="res-note">Pick a player, then what you want from them.</p>}
    </div>}
    <h2 className="lobby-h">{human ? (solo ? 'Your hand' : `${players[me]}'s hand`) : `${players[me]} is thinking…`}</h2>
    {!mine.length && <p className="res-note">No cards. Sit tight.</p>}
    <ul className="hand-sets">{bySet.map(({ s, cards }) => <li key={s.id} className="glass hand-set">
      <p className="kicker">{s.name} · {cards.length} of 4</p>
      <div className="chips-row">{cards.map((c) => <span key={c} className="chip">{G.cardLabel(g, c)}</span>)}</div>
      {human && from !== null && <div className="chips-row ask-row">{mode === 'fish'
        ? <button className="btn-sunset" onClick={() => after(G.ask(g, from, G.cardId(s.id, 0)), solo ? 'You' : players[me], players[from], G.cardId(s.id, 0))}>Ask for {s.name}</button>
        : [0, 1, 2, 3].map((i) => G.cardId(s.id, i)).filter((c) => !cards.includes(c)).map((c) =>
          <button key={c} className="chip" onClick={() => after(G.ask(g, from, c), solo ? 'You' : players[me], players[from], c)}>Ask for {G.cardLabel(g, c)}</button>)}</div>}
    </li>)}</ul>
    {mode === 'fish' && <p className="res-note">{g.sea.length} cards in the sea</p>}
  </GameFrame>;
}
export const FishersOfMen = ({ onExit }: Props) => <AskGameScreen onExit={onExit} mode="fish" />;
export const BibleFamilies = ({ onExit }: Props) => <AskGameScreen onExit={onExit} mode="family" />;

// ------------------------------------------------------------------ Amen! ----------
function ACardView({ x, onClick, disabled }: { x: G.ACard; onClick?: () => void; disabled?: boolean }) {
  const label = G.aName(x);
  const inner = <><span className="ac-shape" aria-hidden="true">{x.c ? G.SHAPE[x.c] : '✦'}</span><span className="ac-v">{x.k === 'n' ? x.n : G.KIND_NAME[x.k]}</span></>;
  const cls = `ac ac-${x.c ?? 'wild'} ${x.k === 'n' ? '' : 'ac-act'}`;
  return onClick ? <button className={cls} onClick={onClick} disabled={disabled} aria-label={`${label}${disabled ? ', cannot play' : ''}`}>{inner}</button>
    : <span className={cls} role="img" aria-label={label}>{inner}</span>;
}
export function AmenGame({ onExit }: Props) {
  const [names, setNames] = useState<string[] | null>(null);
  const [g, setG] = useState<G.Amen | null>(null);
  const [ready, setReady] = useState(true);
  const [wild, setWild] = useState<number | null>(null);
  const [drew, setDrew] = useState<G.ACard | null>(null);
  const [log, setLog] = useState('');
  const [say, region] = useAnnounce();
  const lots = useRef(new Lots());
  const solo = names?.length === 1;
  const players = solo ? ['You', 'Barnabas', 'Lydia'] : names ?? [];
  const start = (n: string[]) => { setNames(n); setG(G.amenDeal(newSeed(), n.length === 1 ? 3 : n.length)); setReady(n.length === 1); setLog(''); setDrew(null); };
  const announce = (m: string) => { setLog(m); say(m); };
  const turnTo = (n: G.Amen, msg: string) => {
    setDrew(null); setWild(null);
    // In pass-the-phone play, a turn change hides the hand.
    if (!solo && n.turn !== g!.turn) setReady(false);
    setG(n); announce(msg);
  };
  const playCard = (id: number, colour?: G.Colour) => {
    const x = g!.hands[g!.turn].find((c) => c.id === id)!;
    if (!x.c && !colour) { setWild(id); return; }
    const n = G.amenPlay(g!, id, colour); if (!n) { play('error'); return; }
    tap(6); play('tap');
    const who = players[g!.turn];
    turnTo(n, `${who} played ${G.aName(x)}${colour ? `, calling ${colour}` : ''}.${n.winner !== undefined ? '' : n.hands[g!.turn].length === 1 && !n.said[g!.turn] ? ` ${who} has one card left…` : ''}`);
  };
  // Computer turns: play, and say Amen! most of the time on the last card.
  useEffect(() => {
    if (!g || !solo || g.winner !== undefined || g.turn === 0) return;
    const t = window.setTimeout(() => {
      const who = players[g.turn];
      if (g.hands[0].length === 1 && !g.said[0]) { const c = G.catchOut(g, 0); if (c) { setG(c); announce(`Caught! ${who} spotted you forgot to say Amen. Draw two.`); play('error'); return; } }
      const m = G.amenBot(g);
      if (m.play === undefined) { const r = G.amenDraw(g); turnTo(r.g, `${who} drew a card.`); return; }
      let n = G.amenPlay(g, m.play, m.colour)!;
      const x = g.hands[g.turn].find((c) => c.id === m.play)!;
      if (n.winner === undefined && n.hands[g.turn].length === 1 && lots.current.next() < 0.75) { n = G.sayAmen(n, g.turn); }
      turnTo(n, `${who} played ${G.aName(x)}${x.c ? '' : `, calling ${n.colour}`}.${n.said[g.turn] ? ` "Amen!"` : ''}`);
    }, 1300);
    return () => window.clearTimeout(t);
  });
  if (!names || !g) return <GameFrame title="Amen!" gam="GAM-074" onExit={onExit}>
    <Players min={2} max={10} solo="Play the computer" onStart={start} intro={<><Kicker>Match by colour or number</Kicker>
      <p className="res-note">Seven cards each. Match the top card by colour, number or action. Down to one? Tap Amen! before anyone catches you.</p></>} />
  </GameFrame>;
  const help = <>
    <p>Match the top card by colour, by number, or by action. Each colour has its own shape, so you never need to tell scarlet from purple.</p>
    <p><b>Sabbath</b>: the next player rests. <b>Turn Around</b>: play changes direction. <b>Double Portion</b>: the next player draws two and rests (2 Kings 2:9). <b>The Wind</b>: wild, you choose the colour (John 3:8). <b>Four Winds</b>: wild, and the next player draws four.</p>
    <p>On your last card, tap <b>Amen!</b>. Forget, and anyone can tap <b>Caught!</b> to make you draw two.</p></>;
  if (g.winner !== undefined) return <GameFrame title="Amen!" gam="GAM-074" onExit={onExit} help={help}>
    <Podium game="amen" computer={solo} title="Amen!" scores={players.map((p, i) => [p, i === g.winner ? 0 : g.hands[i].length])} unit="cards left" lowWins onRematch={() => start(names)} onRevenge={names.length > 1 ? (f) => start(startingWith(names, f)) : undefined}
      note={<Reveal refText={AMEN.last.ref} quote={AMEN.last.quote}><p className="kicker">Most cards left? Some comfort</p></Reveal>} />
  </GameFrame>;
  const me = g.turn;
  const human = !solo || me === 0;
  if (!solo && !ready) return <GameFrame title="Amen!" gam="GAM-074" onExit={onExit} help={help}>{region}{log && <p className="res-note">{log}</p>}<Pass to={players[me]} onReady={() => setReady(true)} /></GameFrame>;
  const viewer = solo ? 0 : me;
  const hand = g.hands[viewer];
  const top = g.pile[g.pile.length - 1];
  const catchable = players.map((_, i) => i).filter((i) => i !== viewer && g.hands[i].length === 1 && !g.said[i]);
  return <GameFrame title="Amen!" gam="GAM-074" onExit={onExit} help={help}>
    {region}
    <ul className="amen-seats" aria-label="Players">{players.map((p, i) => <li key={p} aria-current={i === me ? 'true' : undefined}><span>{p}</span><b>{g.hands[i].length}</b>{g.said[i] && g.hands[i].length === 1 && <em>Amen!</em>}</li>)}</ul>
    <div className="amen-table">
      <div className="amen-top"><ACardView x={top} /><p className="res-note">Colour: <b>{g.colour}</b> {G.SHAPE[g.colour]} · {g.dir === 1 ? 'clockwise' : 'anticlockwise'}</p></div>
      {log && <p className="ask-log" aria-live="polite">{log}</p>}
    </div>
    {catchable.length > 0 && <div className="res-acts">{catchable.map((i) => <button key={i} className="btn-ghost" onClick={() => { const n = G.catchOut(g, i); if (n) { setG(n); play('success'); announce(`Caught! ${players[i]} draws two.`); } }}>Caught, {players[i]}!</button>)}</div>}
    {wild !== null ? <div className="glass ask-who" role="group" aria-label="Choose a colour">
      <p className="kicker">Choose the colour</p>
      <div className="amen-colours">{G.COLOURS.map((c) => <button key={c} className={`ac ac-${c}`} onClick={() => playCard(wild, c)} aria-label={c}><span className="ac-shape" aria-hidden="true">{G.SHAPE[c]}</span><span className="ac-v">{c}</span></button>)}</div>
    </div> : <>
      <h2 className="lobby-h">{human ? (solo ? 'Your hand' : `${players[me]}'s hand`) : `${players[me]} is playing…`}</h2>
      <ul className="amen-hand">{hand.map((x) => <li key={x.id}><ACardView x={x} disabled={!human || !G.playable(x, g) || (!!drew && drew.id !== x.id)} onClick={() => playCard(x.id)} /></li>)}</ul>
      {human && <div className="res-acts">
        {drew ? <button className="btn-ghost" onClick={() => turnTo(G.amenPass(g), `${players[me]} drew and passed.`)}>Keep it and pass</button>
          : <button className="btn-ghost" onClick={() => { const r = G.amenDraw(g); if (r.g.turn === g.turn && r.card) { setG(r.g); setDrew(r.card); announce(`You drew ${G.aName(r.card)}. Play it or pass.`); } else turnTo(r.g, `${players[me]} drew a card.`); }}>Draw</button>}
      </div>}
      <button className="btn-sunset lobby-btn amen-say" disabled={hand.length > 2 || g.said[viewer]} onClick={() => { tap(12); play('success'); setG(G.sayAmen(g, viewer)); announce(`${players[viewer]}: "Amen!"`); }}>{g.said[viewer] ? 'Amen said' : 'Amen!'}</button>
    </>}
  </GameFrame>;
}
