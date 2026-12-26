// The big games: Bible Quiz Night (GAM-024), Bible Bingo (GAM-025), Armour of God (GAM-022), Wolves in Sheep's
// Clothing (GAM-023) and Holy Moly (GAM-020). One phone (or a projector) runs the room; Bingo players can join from
// their own phones with a four-letter code, with nothing sent anywhere. Every answer reveals its verse (GAM-007).
// Names are working titles, LEGAL_REVIEW (GAM-010). Points are bragging points only (LEG-031).
import { useMemo, useState, type ReactNode } from 'react';
import { GameFrame, Players, Podium, Reveal, ScoreStrip, Kicker, Pass, LotDraw, useAnnounce, type Score } from './kit';
import { tap } from '../../ui/kit';
import { play } from '../../lib/sound';
import { startingWith } from '../../lib/games/party';
import { Lots, newSeed } from '../../lib/games/lots';
import * as G from '../../lib/games/biggames';
import { ARMOUR_CITE, WOLVES_CITE } from '../../lib/games/content/cards';
import { EXPANSIONS } from '../../lib/games/content/party';

type Props = { onExit: () => void };

/** One multiple-choice question. `onAnswer` is called once with whether it was right. */
export function Ask({ q, onAnswer, reveal = true, children }: { q: G.Q; onAnswer?: (right: boolean) => void; reveal?: boolean; children?: ReactNode }) {
  const [picked, setPicked] = useState<string | null>(null);
  const done = picked !== null;
  return <section className="bq">
    <h2 className="quiz-title bq-q">{q.q}</h2>
    <ul className="bq-opts">{q.options.map((o) => {
      const state = done ? (o === q.a ? 'yes' : o === picked ? 'no' : '') : '';
      return <li key={o}><button className={`bq-opt ${state}`} disabled={done || !onAnswer} onClick={() => { const r = o === q.a; setPicked(o); play(r ? 'success' : 'error'); tap(r ? 8 : 20); onAnswer?.(r); }}
        aria-label={`${o}${done ? (o === q.a ? ', the answer' : o === picked ? ', your pick' : '') : ''}`}>{o}</button></li>;
    })}</ul>
    {(done || !reveal) && children}
    {done && reveal && q.ref && <Reveal refText={q.ref} quote={q.quote} />}
  </section>;
}

// ------------------------------------------------------------------ Bible Quiz Night ----------
export function QuizNight({ onExit }: Props) {
  const [teams, setTeams] = useState<string[] | null>(null);
  const [seed, setSeed] = useState(newSeed);
  const night = useMemo(() => G.quizNight(seed), [seed]);
  const [ri, setRi] = useState(0);
  const [qi, setQi] = useState(0);
  const [shown, setShown] = useState(false);
  const [right, setRight] = useState<string[]>([]);
  const [roundRight, setRoundRight] = useState<Record<string, number>>({});
  const [score, setScore] = useState<Record<string, number>>({});
  const [joker, setJoker] = useState<Record<string, number>>({}); // team -> round index the joker is on
  const [stage, setStage] = useState<'joker' | 'q' | 'final-wager' | 'final' | 'done'>('joker');
  const [wager, setWager] = useState<Record<string, number>>({});
  const [say, region] = useAnnounce();
  const solo = teams?.length === 1;
  const names = solo ? ['You'] : teams ?? [];
  const round = night.rounds[ri];
  const help = <><p>Five rounds of five, pub-quiz style. Teams answer on paper (or in their heads, no judgement); the host taps who got each one.</p>
    <p>Each team has one <b>joker</b>: play it before a round to double that round. The <b>final</b> is one hard question: wager as much of your score as you dare.</p></>;
  const restart = () => { setSeed(newSeed()); setRi(0); setQi(0); setShown(false); setRight([]); setRoundRight({}); setScore({}); setJoker({}); setStage('joker'); setWager({}); };
  if (!teams) return <GameFrame title="Bible Quiz Night" gam="GAM-024" onExit={onExit} help={help}>
    <Players min={2} max={8} solo="Play on my own" onStart={setTeams} intro={<><Kicker>Pub quiz, church hall</Kicker><p className="res-note">Name your teams. Puns encouraged. "Let Us Pray We Win" is taken.</p></>} />
  </GameFrame>;
  const endQuestion = () => {
    const rr = { ...roundRight }; for (const t of right) rr[t] = (rr[t] ?? 0) + 1;
    if (qi + 1 < round.qs.length) { setRoundRight(rr); setQi(qi + 1); setShown(false); setRight([]); return; }
    const sc = { ...score }; for (const t of names) sc[t] = (sc[t] ?? 0) + G.roundPoints(rr[t] ?? 0, joker[t] === ri);
    setScore(sc); setRoundRight({}); setRight([]); setShown(false); setQi(0);
    say(`End of ${round.title}. ${names.map((t) => `${t} ${sc[t] ?? 0}`).join(', ')}.`);
    if (ri + 1 < night.rounds.length) { setRi(ri + 1); setStage('joker'); } else setStage('final-wager');
  };
  const scores: Score[] = names.map((t) => [t, score[t] ?? 0]);
  if (stage === 'done') return <GameFrame title="Bible Quiz Night" gam="GAM-024" onExit={onExit} help={help}><Podium game="quiznight" title="Bible Quiz Night" scores={scores} onRematch={restart} /></GameFrame>;
  return <GameFrame title="Bible Quiz Night" gam="GAM-024" onExit={onExit} help={help}>
    {region}
    <ScoreStrip scores={scores} />
    {stage === 'joker' && <section className="glass pass"><Kicker>{round.title}</Kicker><h2 className="quiz-title">Jokers?</h2>
      <p className="res-note">A joker doubles this round. One each, all night.</p>
      <div className="moves">{names.map((t) => joker[t] === undefined || joker[t] === ri ? <button key={t} className="chip" aria-pressed={joker[t] === ri} onClick={() => { const j = { ...joker }; if (j[t] === ri) delete j[t]; else j[t] = ri; setJoker(j); }}>{t}: joker</button> : <span key={t} className="chip off">{t} used theirs</span>)}</div>
      <button className="btn-sunset lobby-btn" onClick={() => setStage('q')}>Start the round</button></section>}
    {stage === 'q' && <>
      <p className="res-note">{round.title} · question {qi + 1} of {round.qs.length}</p>
      {solo ? <Ask key={`${ri}-${qi}`} q={round.qs[qi]} onAnswer={(r) => { setRight(r ? ['You'] : []); setShown(true); }}>
        <button className="btn-sunset lobby-btn" onClick={endQuestion}>Next</button></Ask>
      : <Ask key={`${ri}-${qi}`} q={round.qs[qi]} reveal={false}>
        {!shown ? <button className="btn-sunset lobby-btn" onClick={() => { setShown(true); say(`The answer: ${round.qs[qi].a}`); }}>Reveal the answer</button> : <>
          <p className="lobby-h">Answer: {round.qs[qi].a}</p>
          <Reveal refText={round.qs[qi].ref} quote={round.qs[qi].quote} />
          <p className="kicker">Who got it?</p>
          <div className="moves">{names.map((t) => <button key={t} className="chip" aria-pressed={right.includes(t)} onClick={() => setRight(right.includes(t) ? right.filter((x) => x !== t) : [...right, t])}>{t}</button>)}</div>
          <button className="btn-sunset lobby-btn" onClick={endQuestion}>Next</button></>}
      </Ask>}
    </>}
    {stage === 'final-wager' && <section className="glass pass"><Kicker>The final</Kicker><h2 className="quiz-title">Place your wagers</h2>
      <p className="res-note">Category: Bible People, the hard end. Bet up to everything you have.</p>
      {names.map((t) => <label key={t} className="wager"><span>{t} ({score[t] ?? 0})</span>
        <input type="range" min={0} max={Math.max(score[t] ?? 0, 0)} value={wager[t] ?? 0} onChange={(e) => setWager({ ...wager, [t]: +e.target.value })} aria-label={`${t}'s wager`} /><b>{wager[t] ?? 0}</b></label>)}
      <button className="btn-sunset lobby-btn" onClick={() => { setStage('final'); setShown(false); setRight([]); }}>Lock in</button></section>}
    {stage === 'final' && <Ask q={night.final} reveal={solo} onAnswer={solo ? (r) => { setRight(r ? ['You'] : []); setShown(true); } : undefined}>
      {!solo && !shown && <button className="btn-sunset lobby-btn" onClick={() => setShown(true)}>Reveal the answer</button>}
      {shown && <>{!solo && <><p className="lobby-h">Answer: {night.final.a}</p><Reveal refText={night.final.ref} quote={night.final.quote} /><p className="kicker">Who got it?</p>
        <div className="moves">{names.map((t) => <button key={t} className="chip" aria-pressed={right.includes(t)} onClick={() => setRight(right.includes(t) ? right.filter((x) => x !== t) : [...right, t])}>{t}</button>)}</div></>}
        <button className="btn-sunset lobby-btn" onClick={() => { const sc = { ...score }; for (const t of names) sc[t] = G.settleWager(sc[t] ?? 0, wager[t] ?? 0, right.includes(t)); setScore(sc); setStage('done'); }}>Final scores</button></>}
    </Ask>}
  </GameFrame>;
}

// ------------------------------------------------------------------ Bible Bingo ----------
export function BibleBingo({ onExit }: Props) {
  const [mode, setMode] = useState<'' | 'solo' | 'caller' | 'player'>('');
  const [seed, setSeed] = useState(newSeed);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [pattern, setPattern] = useState<G.Pattern>('line');
  const [n, setN] = useState(0);
  const [marked, setMarked] = useState<Set<number>>(new Set());
  const [claim, setClaim] = useState<ReturnType<typeof G.checkClaim> | null>(null);
  const [say, region] = useAnnounce();
  const calls = useMemo(() => G.callOrder(seed), [seed]);
  const card = useMemo(() => G.bingoCard(seed, mode === 'player' ? name : 'solo'), [seed, name, mode]);
  const help = <><p>Each square is a Bible answer. The caller reads a clue (“Lived 969 years”); if the answer is on your card, mark it.</p>
    <p>Patterns: any line, the cross (middle row and middle column) or Full Ark (the whole card). Got it? Tap <b>Amen!</b></p>
    <p>For a group: one phone is the caller and shows a code. Everyone else joins with that code on their own phone. Nothing is sent anywhere: the code is enough to deal the same game.</p></>;
  const pick = (m: 'solo' | 'caller') => { const s = G.bingoSeed(newSeed(), pattern); setSeed(s); setCode(G.codeOf(s)); setMode(m); setN(m === 'solo' ? 1 : 0); setMarked(new Set()); setClaim(null); };
  if (!mode) return <GameFrame title="Bible Bingo" gam="GAM-025" onExit={onExit} help={help}>
    <section className="quiz-q"><Kicker>Know-the-answer bingo</Kicker><p className="res-note">Clues, not numbers. Know your Bible, mark your card, shout Amen.</p>
      <div className="seg" role="radiogroup" aria-label="Pattern">{(Object.keys(G.PATTERN_NAME) as G.Pattern[]).map((p) => <button key={p} role="radio" aria-checked={pattern === p} onClick={() => setPattern(p)}>{G.PATTERN_NAME[p]}</button>)}</div>
      <button className="btn-sunset lobby-btn" onClick={() => pick('solo')}>Play on my own</button>
      <button className="btn-ghost lobby-btn" onClick={() => pick('caller')}>Be the caller for a group</button>
      <form className="glass lobby" onSubmit={(e) => { e.preventDefault(); if (code.length === 4 && name.trim()) { const s = G.seedOf(code); setSeed(s); setPattern(G.patternOf(s)); setMode('player'); setMarked(new Set()); setClaim(null); } }}>
        <h2 className="lobby-h">Join a caller</h2>
        <label className="sr-only" htmlFor="bcode">Game code</label>
        <input id="bcode" className="lobby-in" value={code} maxLength={4} placeholder="Code, e.g. KQMP" autoComplete="off" onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))} />
        <label className="sr-only" htmlFor="bname">Your name</label>
        <input id="bname" className="lobby-in" value={name} maxLength={16} placeholder="Your name" autoComplete="off" onChange={(e) => setName(e.target.value)} />
        <button className="btn-sunset lobby-btn" type="submit" disabled={code.length !== 4 || !name.trim()}>Get my card</button>
      </form></section>
  </GameFrame>;
  const called = calls.slice(0, n);
  const last = called[called.length - 1];
  if (mode === 'caller') return <GameFrame title="Bible Bingo" gam="GAM-025" onExit={onExit} help={help}>
    {region}
    <section className="glass pass bingo-call"><Kicker>Code {code} · {G.PATTERN_NAME[pattern]} · call {n} of {calls.length}</Kicker>
      <h2 className="quiz-title">{last ? last.clue : 'Ready when you are'}</h2>
      {last && <p className="res-note">Answer (for the caller): {last.a}</p>}
      <button className="btn-sunset lobby-btn" disabled={n >= calls.length} onClick={() => { setN(n + 1); play('tap'); say(calls[n].clue); }}>{n ? 'Next clue' : 'First clue'}</button></section>
    {last && <Reveal refText={last.ref} quote={last.quote} />}
    <p className="res-note">When someone shouts Amen, ask for the call number on their phone (they are playing {G.PATTERN_NAME[pattern].toLowerCase()} too: it's in the code). If it is {n} or lower, they have it.</p>
    <details className="bingo-log"><summary>All clues called</summary><ol>{called.map((c) => <li key={c.clue}>{c.clue}: <b>{c.a}</b></li>)}</ol></details>
  </GameFrame>;
  const markable = mode === 'solo';
  const toggle = (i: number) => {
    if (i === G.FREE || claim?.ok) return;
    if (markable && !called.some((c) => c.a === card[i])) { play('error'); say(`${card[i]} hasn't been called.`); return; }
    tap(4); play('tap'); const m = new Set(marked); if (m.has(i)) m.delete(i); else m.add(i); setMarked(m);
  };
  const amen = () => {
    const r = G.checkClaim(card, marked, mode === 'solo' ? called : calls, pattern); setClaim(r);
    if (r.ok) { play('achievement'); tap([10, 40, 20]); say(mode === 'solo' ? `Amen! ${G.PATTERN_NAME[pattern]} on call ${r.at}.` : `Amen! Show the caller: won on call ${r.at}.`); }
    else { play('error'); say(r.wrong.length ? `${r.wrong.length} square${r.wrong.length > 1 ? 's' : ''} not right.` : 'Not the full pattern yet.'); }
  };
  if (claim?.ok && mode === 'solo') return <GameFrame title="Bible Bingo" gam="GAM-025" onExit={onExit} help={help}>
    <Podium game="bingo" title="Bible Bingo" scores={[['', claim.at]]} unit="calls" lowWins onRematch={() => pick('solo')} /></GameFrame>;
  return <GameFrame title="Bible Bingo" gam="GAM-025" onExit={onExit} help={help}>
    {region}
    {mode === 'solo' && <section className="glass bingo-call"><Kicker>Call {n} of {calls.length} · {G.PATTERN_NAME[pattern]}</Kicker><h2 className="quiz-title">{last?.clue}</h2>
      <button className="btn-ghost" disabled={n >= calls.length} onClick={() => { setN(n + 1); play('tap'); say(calls[n].clue); }}>Next clue</button></section>}
    {mode === 'player' && <p className="res-note">Code {code} · {name} · {G.PATTERN_NAME[pattern]}. Listen for the caller.</p>}
    <ul className="bingo" aria-label="Your bingo card">{card.map((a, i) => <li key={i}>
      <button className={`bingo-sq ${i === G.FREE ? 'free' : ''} ${claim?.wrong.includes(i) ? 'bad' : ''}`} aria-pressed={i === G.FREE || marked.has(i)} onClick={() => toggle(i)}>{i === G.FREE ? 'Free' : a}</button></li>)}</ul>
    {claim && !claim.ok && <p className="res-note" aria-live="polite">{claim.wrong.length ? 'The red squares haven’t been called. Unmark them.' : 'Not the full pattern yet. Patience.'}</p>}
    {claim?.ok && mode === 'player' && <section className="glass pass" aria-live="polite"><Kicker>Amen!</Kicker><h2 className="quiz-title">Won on call {claim.at}</h2><p className="res-note">Show the caller this screen.</p></section>}
    <button className="btn-sunset lobby-btn" onClick={amen}>Amen!</button>
  </GameFrame>;
}

// ------------------------------------------------------------------ Armour of God ----------
export function ArmourOfGod({ onExit }: Props) {
  const [names, setNames] = useState<string[] | null>(null);
  const [seed, setSeed] = useState(newSeed);
  const [g, setG] = useState<G.Armour | null>(null);
  const [topic, setTopic] = useState<G.Topic | null>(null);
  const [asked, setAsked] = useState(0);
  const [wasRight, setWasRight] = useState(false);
  const lots = useMemo(() => new Lots(seed), [seed]);
  const banks = useMemo(() => Object.fromEntries(G.ARMOUR.map((p, i) => [p.id, G.bank(seed + i, p.id)])) as Record<G.Topic, G.Q[]>, [seed]);
  const [say, region] = useAnnounce();
  const players = names?.length === 1 ? ['You'] : names ?? [];
  const start = (n: string[]) => { setNames(n); setSeed(newSeed()); setG(G.armourStart(n.length)); setTopic(null); setAsked(0); };
  const help = <><p>Put on the whole armour of God (Ephesians 6:14–17): six pieces, one for each category. Draw a lot to see which category you get. Answer right and you earn that piece and go again; answer wrong and the turn passes.</p>
    <p>First to wear all six wins. On your own, try to do it in as few questions as you can.</p></>;
  if (!names || !g) return <GameFrame title="Armour of God" gam="GAM-022" onExit={onExit} help={help}>
    <Players min={2} max={6} solo="Play on my own" onStart={start} intro={<><Kicker>Six categories, six pieces</Kicker><p className="res-note">Belt, breastplate, shoes, shield, helmet and sword. Suit up.</p></>} />
  </GameFrame>;
  if (g.winner !== undefined) return <GameFrame title="Armour of God" gam="GAM-022" onExit={onExit} help={help}>
    <Podium game="armour" title="Armour of God" scores={players.length === 1 ? [['', asked]] : players.map((p, i) => [p, g.pieces[i].length])} unit={players.length === 1 ? 'questions' : 'pieces'} lowWins={players.length === 1} onRematch={() => start(names)} onRevenge={names.length > 1 ? (f) => start(startingWith(names, f)) : undefined}
      note={<Reveal refText={ARMOUR_CITE.ref} quote={ARMOUR_CITE.quote}><p className="kicker">Fully armoured</p></Reveal>} /></GameFrame>;
  const q = topic ? banks[topic][g.asked[topic] % banks[topic].length] : null;
  const piece = (t: G.Topic) => G.ARMOUR.find((p) => p.id === t)!;
  return <GameFrame title="Armour of God" gam="GAM-022" onExit={onExit} help={help}>
    {region}
    <ul className="armour" aria-label="Armour so far">{players.map((p, i) => <li key={p} aria-current={i === g.turn ? 'true' : undefined}>
      <span className="armour-n">{p}</span>
      <span className="armour-ps">{G.ARMOUR.map((a) => <i key={a.id} role="img" className={g.pieces[i].includes(a.id) ? "on" : ""} title={a.name} aria-label={`${a.name}${g.pieces[i].includes(a.id) ? ', earned' : ''}`} />)}</span></li>)}</ul>
    {!topic ? <LotDraw lots={lots} values={[1, 2, 3, 4, 5, 6]} who={players[g.turn]} label={`${players.length === 1 ? 'Your' : `${players[g.turn]}'s`} turn: draw a lot`}
      render={(v) => <span>{piece(G.ARMOUR[v - 1].id).name}</span>} onResult={(v) => { const t = G.ARMOUR[v - 1].id; window.setTimeout(() => setTopic(t), 700); say(`${G.TOPIC_NAME[t]} for the ${piece(t).name}.`); }} />
      : q && <>
        <p className="kicker">{G.TOPIC_NAME[topic]} · {piece(topic).name}{g.pieces[g.turn].includes(topic) ? ' (already yours)' : ''}</p>
        <Ask key={`${topic}-${g.asked[topic]}`} q={q} onAnswer={(r) => { setAsked(asked + 1); say(r ? `Right. ${players[g.turn]} ${g.pieces[g.turn].includes(topic) ? 'keeps going' : `earns the ${piece(topic).name}`}.` : `Not this time.${players.length > 1 ? ` Over to ${players[(g.turn + 1) % players.length]}.` : ''}`); setWasRight(r); }}>
          <button className="btn-sunset lobby-btn" onClick={() => { setG(G.armourAnswer(g, topic, wasRight)); setTopic(null); }}>Next</button>
        </Ask></>}
  </GameFrame>;
}

// ------------------------------------------------------------------ Wolves in Sheep's Clothing ----------
type WStage = 'roles' | 'night' | 'morning' | 'vote' | 'verdict' | 'over';
export function WolvesGame({ onExit }: Props) {
  const [names, setNames] = useState<string[] | null>(null);
  const [g, setG] = useState<G.Wolves | null>(null);
  const [stage, setStage] = useState<WStage>('roles');
  const [i, setI] = useState(0);
  const [open, setOpen] = useState(false);
  const [picks, setPicks] = useState<Record<number, number>>({});
  const [news, setNews] = useState('');
  const [seen, setSeen] = useState<string>('');
  const [say, region] = useAnnounce();
  const players = names ?? [];
  const start = (n: string[]) => { setNames(n); setG(G.wolvesDeal(newSeed(), n.length)); setStage('roles'); setI(0); setOpen(false); setPicks({}); setNews(''); };
  const help = <><p>Some of the flock are wolves in sheep’s clothing (Matthew 7:15). Everyone gets a secret role. Each night the phone goes round: the wolves lead someone astray, the Shepherd keeps someone safe, the Watchman checks one person. Everyone else taps too, so nobody can tell who did what.</p>
    <p>Each day, talk it through and vote someone out. The flock wins when every wolf is found. The wolves win when they match the flock.</p><p>Five to twelve players.</p></>;
  if (!names || !g) return <GameFrame title="Wolves in Sheep's Clothing" gam="GAM-023" onExit={onExit} help={help}>
    <Players min={5} max={12} onStart={start} intro={<><Kicker>Social deduction</Kicker><p className="res-note">Five or more. One phone, passed round. Poker faces on.</p></>} />
  </GameFrame>;
  const living = players.map((_, k) => k).filter((k) => g.alive[k]);
  const order = stage === 'roles' ? players.map((_, k) => k) : living;
  const who = order[i];
  const nextPerson = (after: () => void) => { setOpen(false); setSeen(''); if (i + 1 < order.length) setI(i + 1); else { setI(0); after(); } };
  const finishNight = (picks: Record<number, number>) => {
    const wolfPicks = living.filter((k) => g.roles[k] === 'wolf').map((k) => picks[k]).filter((x) => x !== undefined);
    const tally = new Map<number, number>(); for (const p of wolfPicks) tally.set(p, (tally.get(p) ?? 0) + 1);
    const target = [...tally.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? -1;
    const shep = living.find((k) => g.roles[k] === 'shepherd');
    const r = target >= 0 ? G.nightFalls(g, target, shep !== undefined ? picks[shep] ?? -1 : -1) : { g: { ...g, night: g.night + 1 }, lost: null };
    const line = r.lost === null ? 'Morning. The whole flock is here. The Shepherd may have had a busy night.' : `Morning. ${players[r.lost]} was led astray in the night. They were the ${G.ROLE_NAME[g.roles[r.lost]]}.`;
    setG(r.g); setNews(line); say(line); setPicks({}); play(r.lost === null ? 'success' : 'error');
    setStage(G.wolvesWinner(r.g) ? 'over' : 'morning');
  };
  const finishVote = (picks: Record<number, number>) => {
    const r = G.dayVote(g, living.map((k) => picks[k] ?? -1));
    const line = r.out === null ? 'A tie. Nobody leaves today.' : `${players[r.out]} is voted out. They were the ${G.ROLE_NAME[g.roles[r.out]]}.`;
    setG(r.g); setNews(line); say(line); setPicks({}); setStage(G.wolvesWinner(r.g) ? 'over' : 'verdict');
  };
  if (stage === 'over') { const w = G.wolvesWinner(g); return <GameFrame title="Wolves in Sheep's Clothing" gam="GAM-023" onExit={onExit} help={help}>
    {region}<p className="ask-log">{news}</p>
    <section className="glass pass" aria-live="polite"><Kicker>Game over</Kicker>
      <h2 className="quiz-title">{w === 'flock' ? 'The flock wins. Every wolf found.' : 'The wolves win. Check your sheep, people.'}</h2>
      <ul className="wolf-roles">{players.map((p, k) => <li key={p} className={(g.roles[k] === 'wolf') === (w === 'wolves') ? 'won' : ''}><b>{p}</b> {G.ROLE_NAME[g.roles[k]]}</li>)}</ul>
      <Reveal refText={WOLVES_CITE.ref} quote={WOLVES_CITE.quote} />
      <button className="btn-sunset lobby-btn" onClick={() => start(names)}>Play again</button></section>
  </GameFrame>; }
  if (stage === 'morning' || stage === 'verdict') return <GameFrame title="Wolves in Sheep's Clothing" gam="GAM-023" onExit={onExit} help={help}>
    {region}<section className="glass pass"><Kicker>{stage === 'morning' ? `Day ${g.night - 1}` : 'The verdict'}</Kicker><h2 className="quiz-title">{news}</h2>
      <p className="res-note">{stage === 'morning' ? 'Talk it through. Who has been acting a little too sheepish? When you are ready, vote.' : 'Night falls again. Eyes down, phone round.'}</p>
      <button className="btn-sunset lobby-btn" onClick={() => { setStage(stage === 'morning' ? 'vote' : 'night'); setI(0); setOpen(false); }}>{stage === 'morning' ? 'Start the vote' : 'Night falls'}</button></section></GameFrame>;
  if (!open) return <GameFrame title="Wolves in Sheep's Clothing" gam="GAM-023" onExit={onExit} help={help}>
    {region}{news && stage === 'night' && i === 0 && <p className="res-note">{news}</p>}
    <Pass to={players[who]} note={stage === 'roles' ? 'Your secret role is next. Hide the screen.' : stage === 'night' ? 'Everyone taps something at night. Keep it quiet.' : 'Your vote is secret.'} onReady={() => setOpen(true)} /></GameFrame>;
  const role = g.roles[who];
  const others = living.filter((k) => k !== who);
  const choose = (k: number) => {
    tap(6); const np = { ...picks, [who]: k }; setPicks(np);
    if (stage === 'night' && role === 'watchman') { setSeen(`${players[k]} is ${g.roles[k] === 'wolf' ? 'a wolf' : 'not a wolf'}.`); return; }
    nextPerson(stage === 'night' ? () => finishNight(np) : () => finishVote(np));
  };
  return <GameFrame title="Wolves in Sheep's Clothing" gam="GAM-023" onExit={onExit} help={help}>
    {region}
    {stage === 'roles' && <section className="glass pass"><Kicker>{players[who]}, you are</Kicker><h2 className="quiz-title">{G.ROLE_NAME[role]}</h2><p className="res-note">{G.ROLE_TEXT[role]}</p>
      {role === 'wolf' && g.roles.filter((r) => r === 'wolf').length > 1 && <p className="res-note">Your pack: {players.filter((_, k) => g.roles[k] === 'wolf' && k !== who).join(', ')}.</p>}
      <button className="btn-sunset lobby-btn" onClick={() => nextPerson(() => setStage('night'))}>Hide it and pass on</button></section>}
    {stage === 'night' && <section className="glass pass"><Kicker>Night {g.night} · {G.ROLE_NAME[role]}</Kicker>
      <h2 className="quiz-title">{role === 'wolf' ? 'Who will you lead astray?' : role === 'shepherd' ? 'Who will you keep safe?' : role === 'watchman' ? 'Who will you watch?' : 'Tap anyone. It keeps things fair.'}</h2>
      {seen ? <><p className="lobby-h" aria-live="polite">{seen}</p><button className="btn-sunset lobby-btn" onClick={() => nextPerson(() => finishNight(picks))}>Got it. Pass on</button></>
        : <div className="moves">{(role === 'shepherd' ? living : others).filter((k) => role !== 'wolf' || g.roles[k] !== 'wolf').map((k) => <button key={k} className="chip" onClick={() => choose(k)}>{players[k]}</button>)}</div>}</section>}
    {stage === 'vote' && <section className="glass pass"><Kicker>The vote</Kicker><h2 className="quiz-title">Who is the wolf?</h2>
      <div className="moves">{others.map((k) => <button key={k} className="chip" onClick={() => choose(k)}>{players[k]}</button>)}<button className="chip" onClick={() => choose(-1)}>Not sure yet</button></div></section>}
  </GameFrame>;
}

// ------------------------------------------------------------------ Holy Moly ----------
export function HolyMoly({ onExit }: Props) {
  const [names, setNames] = useState<string[] | null>(null);
  const [decks, setDecks] = useState<G.Deck[]>(['church', 'bible']);
  const [seed, setSeed] = useState(newSeed);
  const deck = useMemo(() => G.holyDeck(seed, decks), [seed, decks]);
  const [round, setRound] = useState(0);
  const [hands, setHands] = useState<G.HCard[][]>([]);
  const [pile, setPile] = useState(0);
  const [i, setI] = useState(0);
  const [open, setOpen] = useState(false);
  const [plays, setPlays] = useState<{ who: number; card: G.HCard }[]>([]);
  const [write, setWrite] = useState('');
  const [winner, setWinner] = useState<{ who: number; card: G.HCard } | null>(null);
  const [score, setScore] = useState<number[]>([]);
  const [say, region] = useAnnounce();
  const players = names ?? [];
  const TARGET = 5;
  const start = (n: string[], sd = seed) => {
    const d = G.holyDeal(G.holyDeck(sd, decks).answers, n.length);
    setNames(n); setHands(d.hands); setPile(d.pile); setRound(0); setI(0); setOpen(false); setPlays([]); setWinner(null); setScore(n.map(() => 0));
  };
  const help = <><p>Each round, one person is the judge and reads a prompt. Everyone else secretly picks the answer card that fits best (or worst, or funniest), or writes their own. The judge picks a favourite. First to {TARGET} wins.</p>
    <p>Bible cards are real, and show their verse when they win. Keep it kind: laugh with church, not at people.</p></>;
  if (!names) return <GameFrame title="Holy Moly" gam="GAM-020" onExit={onExit} help={help}>
    <Players min={3} max={10} onStart={start} intro={<><Kicker>Fill in the blank</Kicker><p className="res-note">Church Culture and Bible decks. Add a season if you like.</p>
      <div className="moves">{['church', 'bible', ...Object.keys(EXPANSIONS)].map((d) => <button key={d} className="chip" aria-pressed={decks.includes(d)} onClick={() => { const next = decks.includes(d) ? decks.filter((x) => x !== d) : [...decks, d]; if (next.includes('church') || next.includes('bible')) setDecks(next); }}>{d === 'church' ? 'Church Culture' : d === 'bible' ? 'Bible' : d}</button>)}</div></>} />
  </GameFrame>;
  const judge = round % players.length;
  const prompt = deck.prompts[round % deck.prompts.length];
  const order = players.map((_, k) => k).filter((k) => k !== judge);
  const top = Math.max(...score);
  if (top >= TARGET) return <GameFrame title="Holy Moly" gam="GAM-020" onExit={onExit} help={help}>
    <Podium game="holymoly" title="Holy Moly" scores={players.map((p, k) => [p, score[k]])} onRematch={() => { const sd = newSeed(); setSeed(sd); start(names, sd); }} onRevenge={(f) => { const sd = newSeed(); setSeed(sd); start(startingWith(names, f), sd); }} /></GameFrame>;
  const who = order[i];
  const submit = (card: G.HCard, idx: number) => {
    const hs = hands.map((h) => [...h]);
    if (idx >= 0 && deck.answers.length) { hs[who].splice(idx, 1); const [c, p] = G.holyDraw(deck.answers, pile, hs[who]); hs[who].push(c); setPile(p); }
    setHands(hs); setPlays([...plays, { who, card }]); setOpen(false); setWrite(''); tap(6); play('tap');
    if (i + 1 < order.length) setI(i + 1); else setI(order.length);
  };
  const judging = i >= order.length;
  const shuffled = judging ? new Lots(seed + round).shuffle(plays) : [];
  return <GameFrame title="Holy Moly" gam="GAM-020" onExit={onExit} help={help}>
    {region}
    <ScoreStrip scores={players.map((p, k) => [p, score[k]] as Score)} turn={players[judge]} />
    <section className="glass hm-prompt"><Kicker>Round {round + 1} · {players[judge]} judges</Kicker><h2 className="quiz-title">{prompt}</h2></section>
    {winner ? <div aria-live="polite">
      <p className="lobby-h">{players[winner.who]} wins the round: “{G.fillPrompt(prompt, winner.card.text)}”</p>
      {winner.card.ref && winner.card.quote && <Reveal refText={winner.card.ref} quote={winner.card.quote}><p className="kicker">That one is in the Bible</p></Reveal>}
      <button className="btn-sunset lobby-btn" onClick={() => { setRound(round + 1); setI(0); setPlays([]); setWinner(null); setOpen(false); }}>Next round</button></div>
    : judging ? (!open ? <Pass to={players[judge]} note="Judge time. Read them all out loud." onReady={() => setOpen(true)} /> : <>
      <p className="lobby-h">Pick your favourite</p>
      <ul className="hm-plays">{shuffled.map((p) => <li key={p.who}><button className="hm-card" onClick={() => { const s = [...score]; s[p.who]++; setScore(s); setWinner(p); play('achievement'); say(`${players[p.who]} wins the round.`); }}>{G.fillPrompt(prompt, p.card.text)}</button></li>)}</ul></>)
    : !open ? <Pass to={players[who]} note={`${players[judge]} is judging. Pick your card in secret.`} onReady={() => setOpen(true)} /> : <>
      <p className="lobby-h">{players[who]}, pick a card</p>
      <ul className="hm-plays">{hands[who].map((c, k) => <li key={k}><button className="hm-card" onClick={() => submit(c, k)}>{c.text}{c.ref && <small> · {c.ref}</small>}</button></li>)}</ul>
      <form className="lobby-add" onSubmit={(e) => { e.preventDefault(); const t = write.trim(); if (t) submit({ text: t, blank: true }, -1); }}>
        <label className="sr-only" htmlFor="hmw">Write your own answer</label>
        <input id="hmw" className="lobby-in" value={write} maxLength={60} placeholder="Or write your own" autoComplete="off" onChange={(e) => setWrite(e.target.value)} />
        <button className="btn-ghost" type="submit" disabled={!write.trim()}>Play it</button>
      </form></>}
  </GameFrame>;
}
