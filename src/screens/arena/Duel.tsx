// One duel, played to the end: ten questions, then the two rows of stars side by side. The same screen serves the
// computer and a stranger. Answers lock when tapped and the verse always shows (GAM-007). No clock (ACC-007).
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, X } from 'lucide-react';
import { GameFrame, Reveal, reduced, useAnnounce } from '../games/kit';
import { play } from '../../lib/sound';
import { usePersist } from '../../lib/store';
import { recordGame } from '../../lib/games/records';
import { BANK, BOTS, DUELS, ROUNDS, WORTH, botAnswers, duelRound, duelTitle, keepRun, keyOf, right, scoreOf, type BotId, type DuelId } from '../../lib/arena/duel';
import { DAY, getDuel, getSheet, sendSheet, settle, standing, watchDuel, type Card, type Duel as DuelDoc, type Result } from '../../lib/arena/cloud';
import { handleName } from '../../lib/arena/names';
import { notify, tap } from '../../ui/kit';
import { OFFLINE } from '../connect/common';

export type Match = { game: DuelId; seed: number; bot: BotId } | { duel: DuelDoc; uid: string; card: Card };
const gameOf = (d: DuelDoc) => DUELS.find((x) => keyOf(x.id) === d.game)!.id;

export default function Duel({ match, onExit, onAgain }: { match: Match; onExit: () => void; onAgain: () => void }) {
  const online = 'duel' in match ? match : null;
  const game = 'duel' in match ? gameOf(match.duel) : match.game, seed = 'duel' in match ? match.duel.seed : match.seed;
  const old = !!online && online.duel.v !== BANK;
  const qs = useMemo(() => (old ? [] : duelRound(game, seed)), [game, seed, old]);
  // Kept as you go, so leaving halfway (or a phone call) never costs an answer, and never gives a second go at one.
  const [runs, setRuns] = usePersist<Record<string, string>>('arena-run', {});
  const [mine, setMine] = useState(() => (online ? runs[online.duel.id] ?? '' : ''));
  const [at, setAt] = useState(mine.length);
  const [say, region] = useAnnounce();
  const next = useRef<HTMLButtonElement>(null), head = useRef<HTMLHeadingElement>(null);
  const title = duelTitle(game);
  const answer = (i: number) => {
    if (mine.length > at) return;
    const a = mine + i, ok = qs[at].options[i] === qs[at].answer;
    setMine(a); if (online) setRuns((all) => keepRun(all, online.duel.id, a));
    tap(ok ? [8, 30, 8] : 20); play(ok ? 'success' : 'tap');
    say(ok ? `Right. ${WORTH[at]} ${WORTH[at] === 1 ? 'point' : 'points'}.` : `Not this one. It was ${qs[at].answer}.`);
    requestAnimationFrame(() => next.current?.focus({ preventScroll: true }));
  };
  const on = () => { setAt(at + 1); window.scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' }); };
  useEffect(() => { if (at > 0) head.current?.focus({ preventScroll: true }); }, [at]);

  if (old) return <GameFrame title={title} gam="GAM-001" onExit={onExit}><section className="glass ar-card"><h2 className="ar-h">This duel was dealt from a different version</h2><p>Close the app and open it again to get the latest one, then try again.</p><button className="btn-ghost block" onClick={onExit}>Back</button></section></GameFrame>;
  if (at >= ROUNDS) return <GameFrame title={title} gam="GAM-001" onExit={onExit}>{region}
    {online ? <OnlineEnd m={online} answers={mine} onExit={onExit} onAgain={onAgain} /> : 'bot' in match && <BotEnd game={game} seed={seed} bot={match.bot} answers={mine} onExit={onExit} onAgain={onAgain} />}</GameFrame>;
  const q = qs[at], picked = mine.length > at ? +mine[at] : null;
  return <GameFrame title={title} gam="GAM-001" onExit={onExit} help={<><p>Ten questions. The first four are worth one point each, the next three two, and the last three three.</p><p>Your rival gets exactly the same ten. There's no clock, so take your time.</p></>}>
    {region}
    <ol className="ar-track" aria-label={`Question ${at + 1} of ${ROUNDS}`}>{right(qs, mine).map((ok, i) => <li key={i} data-s={i < mine.length ? (ok ? 'yes' : 'no') : i === at ? 'now' : ''} style={{ ['--w' as string]: WORTH[i] }}>
      {i < mine.length && (ok ? <Check size={12} strokeWidth={3.5} aria-hidden="true" /> : <X size={12} strokeWidth={3.5} aria-hidden="true" />)}
      <span className="sr-only">Question {i + 1}: {i < mine.length ? (ok ? 'right' : 'wrong') : i === at ? 'this one' : 'to come'}</span></li>)}</ol>
    <section className="quiz-q" key={at}>
      <p className="kicker">Question {at + 1} · {WORTH[at]} {WORTH[at] === 1 ? 'point' : 'points'}</p>
      <h2 className="quiz-title ar-q" ref={head} tabIndex={-1}>{q.q}</h2>
      <ul className="bq-opts">{q.options.map((o, i) => {
        const good = picked !== null && o === q.answer, bad = picked === i && o !== q.answer;
        return <li key={o}><button className={`bq-opt${good ? ' yes' : bad ? ' no' : ''}`} aria-disabled={picked !== null} onClick={() => answer(i)}>
          <span>{o}</span>{good ? <Check size={18} aria-label="Right answer" /> : bad ? <X size={18} aria-label="Your answer" /> : null}</button></li>;
      })}</ul>
      {picked !== null && <>
        {q.cite ? <Reveal refText={q.cite.ref} quote={q.cite.quote} /> : <p className="res-note left">{q.note}</p>}
        <button ref={next} className="btn-sunset lobby-btn" onClick={on}>{at + 1 < ROUNDS ? 'Next question' : 'See how you did'}<ArrowRight size={18} aria-hidden="true" /></button>
      </>}
    </section>
  </GameFrame>;
}

/** Two rows of stars, one for each player: lit where they got it right. */
function Stars({ rows }: { rows: { name: string; score: number | null; lit: boolean[] | null; me?: boolean }[] }) {
  return <ul className="ar-versus">{rows.map((r) => <li key={r.name} className={r.me ? 'me' : ''}>
    <span className="who">{r.name}</span><b className="pts">{r.score ?? '–'}</b>
    <span className="stars" role="img" aria-label={r.lit ? `${r.lit.filter(Boolean).length} of ${ROUNDS} right` : 'Not played yet'}>{Array.from({ length: ROUNDS }, (_, i) => <i key={i} data-on={!!r.lit?.[i]} style={{ ['--w' as string]: WORTH[i], ['--d' as string]: `${i * 60}ms` }} />)}</span>
  </li>)}</ul>;
}
const HEAD = { win: 'You take it', draw: 'Dead level', loss: 'Not today' };
const Acts = ({ onExit, onAgain }: { onExit: () => void; onAgain: () => void }) => <div className="res-acts"><button className="btn-ghost" onClick={onExit}>Back to the Arena</button><button className="btn-sunset" onClick={onAgain}>Another round</button></div>;

function BotEnd({ game, seed, bot, answers, onExit, onAgain }: { game: DuelId; seed: number; bot: BotId; answers: string; onExit: () => void; onAgain: () => void }) {
  const b = BOTS.find((x) => x.id === bot)!;
  const qs = useMemo(() => duelRound(game, seed), [game, seed]);
  const theirs = useMemo(() => botAnswers(qs, bot, seed), [qs, bot, seed]);
  const m = scoreOf(qs, answers), t = scoreOf(qs, theirs), kind = m > t ? 'win' : m === t ? 'draw' : 'loss';
  const done = useRef(false);
  useEffect(() => { if (done.current) return; done.current = true; recordGame(`duel-${game}`, [], [], undefined, true); play(kind === 'loss' ? 'tap' : 'achievement'); }, []);
  return <section className="ar-end" aria-live="polite">
    <p className="kicker">Against the computer</p><h2 className="ar-big">{HEAD[kind]}</h2>
    <Stars rows={[{ name: 'You', score: m, lit: right(qs, answers), me: true }, { name: `${b.name} (computer)`, score: t, lit: right(qs, theirs) }]} />
    <p className="res-note">Practice rounds don't touch the leaderboard.</p>
    <Acts onExit={onExit} onAgain={onAgain} />
  </section>;
}

function OnlineEnd({ m, answers, onExit, onAgain }: { m: { duel: DuelDoc; uid: string; card: Card }; answers: string; onExit: () => void; onAgain: () => void }) {
  const [d, setD] = useState(m.duel);
  const [sent, setSent] = useState<'busy' | 'yes' | 'failed' | 'late'>(m.duel.done.includes(m.card.pid) ? 'yes' : 'busy');
  const [res, setRes] = useState<Result | null>(null);
  const [rivalSheet, setRivalSheet] = useState<string | null>(null);
  const [stuck, setStuck] = useState(false);
  const qs = useMemo(() => duelRound(gameOf(m.duel), m.duel.seed), [m.duel]);
  const score = scoreOf(qs, answers);
  const send = () => { setSent('busy'); sendSheet(m.card, m.duel, answers, score).then(() => setSent('yes')).catch(async () => {
    // Refused, or no signal? Ask how the duel stands before promising that another try could work.
    const now = await getDuel(m.duel.id).catch(() => null);
    if (now?.done.includes(m.card.pid)) { setD(now); setSent('yes'); }
    else if (now && standing(now, m.card.pid) === 'missed') setSent('late');
    else { setSent('failed'); notify(OFFLINE); }
  }); };
  const started = useRef(false);
  useEffect(() => { if (!started.current && sent === 'busy') { started.current = true; send(); } }, []);
  useEffect(() => {
    if (sent !== 'yes') return;
    let off: (() => void) | undefined, gone = false;
    watchDuel(d.id, setD, () => {}).then((f) => { if (gone) f(); else off = f; }).catch(() => {});
    return () => { gone = true; off?.(); };
  }, [sent]);
  // The day can run out while this screen is open. The server checks it too, so a fast phone clock only means trying again.
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (sent !== 'yes' || !d.joined || d.done.length === 2) return;
    const t = window.setTimeout(() => setNow(Date.now()), Math.max(0, d.joined + DAY - Date.now()) + 1000);
    return () => window.clearTimeout(t);
  }, [sent, d.joined, d.done.length]);
  const st = standing(d, m.card.pid, now), over = sent === 'yes' && (st === 'over' || st === 'forfeit');
  const asking = useRef(false);
  const collect = () => { if (asking.current) return; asking.current = true; setStuck(false); settle(m.uid, m.card, d).then(async (r) => { if (!r) { setStuck(true); return; } setRes(r); play(r.kind === 'loss' ? 'tap' : 'achievement'); setRivalSheet((await getSheet(d.id, d.p.find((p) => p !== m.card.pid)!))?.a ?? null); }).catch(() => setStuck(true)).finally(() => { asking.current = false; }); };
  useEffect(() => { if (over) collect(); }, [over]);
  const i = d.p.indexOf(m.card.pid), rival = d.h[1 - i];
  const name = rival ? handleName(rival) : 'Someone out there';
  return <section className="ar-end" aria-live="polite">
    <p className="kicker">{rival ? `Against ${handleName(rival)}` : 'Your answers are in'}</p>
    <h2 className="ar-big">{res ? HEAD[res.kind] : over ? 'Adding it up…' : `${score} points`}</h2>
    <Stars rows={[{ name: 'You', score, lit: right(qs, answers), me: true }, { name, score: res?.theirs ?? null, lit: rivalSheet ? right(qs, rivalSheet) : null }]} />
    {sent === 'busy' && <p className="res-note" role="status">Sending your answers…</p>}
    {sent === 'failed' && <><p className="res-note">Your answers haven't gone through yet. They're safe on this phone.</p><button className="btn-ghost block" onClick={send}>Send them again</button></>}
    {sent === 'late' && <p className="res-note" role="status">Time ran out on this one. You had a day to answer, so it can't count now. Start a fresh duel whenever you like.</p>}
    {sent === 'yes' && !over && <p className="res-note">{st === 'their-turn' ? `${handleName(rival)} has a day to answer. If they don't, the win is yours.` : "First one here. The next person to pick this game gets your ten questions. We'll keep the result for you."}</p>}
    {stuck && <button className="btn-ghost block" onClick={collect}>Try fetching the result again</button>}
    {res && <p className="ar-award">{res.counted === 'full' ? "Ten results a day count, and you've had yours. These points will wait in your duels until tomorrow." : `+${res.pts} ${res.pts === 1 ? 'point' : 'points'}${m.card.board ? '' : ', kept off the leaderboard as you asked'}`}</p>}
    <Acts onExit={onExit} onAgain={onAgain} />
  </section>;
}
