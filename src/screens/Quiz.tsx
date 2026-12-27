import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, BookOpen, MessageCircle, Plus, Quote, RotateCcw, Share2, Target, User, Users, X } from 'lucide-react';
import { QUIZZES, groupRead, score, type Result } from '../lib/vibe';
import { guessScores, roomOf, whoSaid } from '../lib/vibeTogether';
import { TALK, TALK_DUO } from '../lib/games/content/vibe';
import { Lots } from '../lib/games/lots';
import { shareCard } from '../lib/connect/card';
import { APP_NAME } from '../lib/brand';
import { usePersist } from '../lib/store';
import { keepVibe } from '../lib/vibeKept';
import { play } from '../lib/sound';
import { notify, Row, tap } from '../ui/kit';

// Vibe Check (GAM-100 to GAM-106). Solo; two people agreeing on one answer; or a group on one phone, where each player
// answers in private before passing it on. A group can also guess each other's results and "Who said that?" before the
// reveal. Live rooms across several phones need the real-time backend and arrive with game night (GAM-001).
type Stage = 'lobby' | 'pass' | 'question' | 'guess-pass' | 'guess' | 'said' | 'reveal';
type Extras = { guess: boolean; talk: boolean };
const EXTRAS: Extras = { guess: false, talk: true };
const MOST = 12;

export default function Quiz({ id, onClose }: { id: string; onClose: () => void }) {
  const go = useNavigate();
  const quiz = QUIZZES[id];
  const duo = !!quiz?.duo;
  const [stage, setStage] = useState<Stage>('lobby');
  const [players, setPlayers] = useState<string[]>([]);
  const [draft, setDraft] = useState('');
  const [picks, setPicks] = useState<string[][]>([]); // picks[player][question]; a duo answers as one player
  const [turn, setTurn] = useState(0); // index into the flattened (question, player) order
  const [shown, setShown] = useState(0); // results revealed so far in a group
  const [extras, setExtras] = usePersist<Extras>('vibe-extras', EXTRAS);
  const [saidOn, setSaidOn] = useState(false); // never remembered: each group says yes for itself, and a rematch is the same group
  const regroup = (names: string[]) => { setPlayers(names); if (saidOn) { setSaidOn(false); notify('New line-up, so "Who said that?" is off. Turn it on if everyone\'s happy with it.'); } };
  const [guesses, setGuesses] = useState<string[][]>([]); // guesses[guesser][player]
  const [guesser, setGuesser] = useState(0);
  const [lots, setLots] = useState(() => new Lots());
  const group = !duo && players.length > 1;
  const n = duo ? 1 : Math.max(players.length, 1);
  const qi = Math.floor(turn / n), pi = turn % n;
  const total = quiz ? quiz.questions.length * n : 0;
  const answered = !['lobby', 'pass', 'question'].includes(stage);
  const results = useMemo<Result[]>(() => (quiz && answered ? picks.map((p) => score(quiz, p)) : []), [quiz, answered, picks]);
  const said = useMemo(() => (quiz && answered && group && saidOn ? whoSaid(quiz, picks, lots) : []), [answered]);
  const pair = players.join(' and ');

  useEffect(() => {
    if (stage !== 'reveal' || !quiz) return;
    play('achievement'); tap([10, 40, 20]);
    if (!group && !duo) keepVibe(quiz.id, results[0].id);
  }, [stage]);
  if (!quiz) return null;

  const begin = (names: string[]) => {
    tap(); setPlayers(names); setPicks(duo ? [[]] : names.map(() => [])); setTurn(0); setShown(0); setLots(new Lots());
    setGuesses(names.map(() => [])); setGuesser(0); setStage(!duo && names.length > 1 ? 'pass' : 'question');
  };
  const addPlayer = () => {
    const name = draft.trim().slice(0, 20); if (!name) return;
    if (players.includes(name)) { notify(`There's already a ${name}. Add a surname, or a nickname.`); return; }
    tap(); regroup([...players, name]); setDraft('');
  };
  const afterGuesses = (): Stage => (saidOn && whoSaid(quiz, picks, lots).length ? 'said' : 'reveal');
  const answer = (rid: string) => {
    tap(10); play('tap');
    const all = picks.map((p, i) => (i === pi ? [...p.slice(0, qi), rid] : p));
    setPicks(all);
    const next = turn + 1;
    if (next < total) { setTurn(next); setStage(group ? 'pass' : 'question'); return; }
    setStage(!group ? 'reveal' : extras.guess ? 'guess-pass' : saidOn && whoSaid(quiz, all, lots).length ? 'said' : 'reveal');
  };
  const lockIn = (mine: string[]) => {
    tap(10); setGuesses(guesses.map((g, i) => (i === guesser ? mine : g)));
    if (guesser + 1 < players.length) { setGuesser(guesser + 1); setStage('guess-pass'); } else setStage(afterGuesses());
  };
  const back = () => { if (turn === 0) { setStage('lobby'); return; } setTurn(turn - 1); setStage('question'); };
  const q = quiz.questions[qi];
  const full = players.length >= (duo ? 2 : MOST);
  const room = roomOf(quiz, results);
  const read = (ref: string) => go(`/bible?ref=${encodeURIComponent(ref)}`);

  return <div className="page px bg-twilight quizpg" style={{ minHeight: '100dvh' }}>
    <div className="backdrop" aria-hidden="true" />
    <div className="page-inner">
      <header className="quiz-bar">
        <button className="round" aria-label="Leave quiz" onClick={onClose}><X size={22} /></button>
        <span className="quiz-prog" role="progressbar" aria-label="Quiz progress" aria-valuenow={answered ? total : turn} aria-valuemin={0} aria-valuemax={total}>
          <i style={{ width: `${((answered ? total : stage === 'lobby' ? 0 : turn) / Math.max(total, 1)) * 100}%` }} /></span>
        {stage === 'question' ? <button className="round" aria-label="Previous question" onClick={back}><ArrowLeft size={22} /></button> : <span style={{ width: 48 }} />}
      </header>

      {stage === 'lobby' && <section className="quiz-q">
        <p className="kicker">Vibe Check · {quiz.minutes} min</p>
        <h1 className="quiz-title">{quiz.title}</h1>
        <p className="res-body">{quiz.blurb}</p>
        {!duo && <button className="btn-sunset lobby-btn" onClick={() => begin([''])}><User size={20} aria-hidden="true" />Just me</button>}
        <div className="glass lobby">
          <h2 className="lobby-h"><Users size={20} aria-hidden="true" />{duo ? 'Who are you two?' : 'Play with friends on this phone'}</h2>
          <p className="res-note left">{duo ? 'Talk it out, then tap one answer together. Arguing is part of it.' : 'Everyone answers in secret, then you pass the phone. Each person gets their own result.'}</p>
          {!full && <form className="lobby-add" onSubmit={(e) => { e.preventDefault(); addPlayer(); }}>
            <label className="sr-only" htmlFor="pname">Player name</label>
            <input id="pname" className="lobby-in" value={draft} maxLength={20} placeholder="Add a name" autoComplete="off" onChange={(e) => setDraft(e.target.value)} />
            <button className="round" type="submit" aria-label="Add player"><Plus size={22} /></button>
          </form>}
          {players.length > 0 && <ul className="chips-row" aria-label="Players">{players.map((p) => <li key={p}><button className="chip" aria-label={`Remove ${p}`} onClick={() => regroup(players.filter((x) => x !== p))}>{p} <X size={14} aria-hidden="true" /></button></li>)}</ul>}
          {players.length > 1 && <div className="vibe-extras" role="group" aria-label={duo ? 'Extras' : 'Extra rounds'}>
            {!duo && <><Row icon={Target} label="Guess each other's results" sw={{ on: extras.guess, set: (guess) => setExtras({ ...extras, guess }) }} />
            <Row icon={Quote} tint="rose" label="Who said that?" sw={{ on: saidOn, set: setSaidOn }} /></>}
            <Row icon={MessageCircle} tint="gold" label="Something to talk about" sw={{ on: extras.talk, set: (talk) => setExtras({ ...extras, talk }) }} />
            {!duo && saidOn && <p className="res-note left" role="status">Who said that? reads a few answers out loud, then says whose they were. Make sure everyone's happy with that.</p>}
          </div>}
          <button className={`${duo ? 'btn-sunset' : 'btn-ghost'} lobby-btn`} disabled={players.length < 2} onClick={() => begin(players)}>{players.length < 2 ? (duo ? 'Add both names' : 'Add at least 2 players') : duo ? `Start, ${pair}` : `Start with ${players.length} players`}</button>
        </div>
      </section>}

      {stage === 'pass' && <Hand kicker={`Question ${qi + 1} of ${quiz.questions.length}`} to={players[pi]} note={saidOn && qi === 0 ? 'No peeking, everyone else. A few answers get read out at the end.' : 'No peeking, everyone else.'} onReady={() => setStage('question')} />}

      {stage === 'question' && <section className="quiz-q" key={turn} aria-live="polite">
        <p className="kicker">{group ? `${players[pi]} · ` : duo ? `${pair} · ` : ''}Question {qi + 1} of {quiz.questions.length}</p>
        <h1 className="quiz-title">{q.q}</h1>
        <div className="answers">{q.a.map(([label, rid], i) => <button key={label} className="answer" style={{ animationDelay: `${i * 50}ms` }} onClick={() => answer(rid)}>{label}</button>)}</div>
      </section>}

      {stage === 'guess-pass' && <Hand key={guesser} kicker="Guess the results" to={players[guesser]} note="You know these people. Prove it." onReady={() => setStage('guess')} />}
      {stage === 'guess' && <Guess key={guesser} players={players} me={guesser} options={quiz.results} onDone={lockIn} />}
      {stage === 'said' && <WhoSaid rounds={said} players={players} onDone={() => { tap(); setStage('reveal'); }} />}

      {stage === 'reveal' && !group && <ResultCard r={results[0]} pair={duo ? pair : ''} talk={duo && extras.talk ? lots : undefined} again={() => begin(duo ? players : [''])} read={() => read(results[0].open)}
        share={() => shareCard(duo ? pair : quiz.title, `${duo ? 'We are' : 'I got'} ${results[0].title}. ${results[0].tag}. (${results[0].ref})`, `${quiz.title} On ${APP_NAME}`)} />}
      {stage === 'reveal' && group && <section className="reveal-list" aria-live="polite">
        <p className="kicker">The results are in</p>
        {results.slice(0, shown).map((r, i) => <article key={players[i]} className="glass reveal-card">
          <p className="kicker">{players[i]} is</p>
          <h2 className="res-name sm">{r.title}</h2>
          <p className="res-tag">{r.tag}</p>
          <p className="res-body">{r.body}</p>
          <p className="res-note left">{r.ref}</p>
          {extras.guess && <p className="res-note left">{called(players.filter((_, g) => g !== i && guesses[g]?.[i] === r.id))}</p>}
          {extras.talk && <p className="vibe-talk"><MessageCircle size={16} aria-hidden="true" />{TALK[(i + lots.seed) % TALK.length]}</p>}
        </article>)}
        {shown < results.length
          ? <button className="btn-sunset lobby-btn" onClick={() => { tap(12); play('success'); setShown(shown + 1); }}>{shown === 0 ? `Reveal ${players[0]}` : `Next: ${players[shown]}`}</button>
          : <>
            {room && <div className="vibe-room">
              <p className="kicker">And together you are</p>
              <h2 className="res-name sm">{room.title}</h2>
              <p className="res-body">{room.body}</p>
              <button className="btn-ghost res-ref" onClick={() => read(room.ref)}><BookOpen size={20} aria-hidden="true" />Read {room.ref}</button>
            </div>}
            <p className="group-read">{groupRead(results)}</p>
            {extras.guess && <Scores scores={guessScores(players, guesses, results)} />}
            <div className="res-acts">
              <button className="btn-ghost" onClick={() => begin(players)}><RotateCcw size={20} aria-hidden="true" />Rematch</button>
              <button className="btn-sunset" onClick={() => shareCard(room ? `We are ${room.title}` : quiz.title, results.map((r, i) => `${players[i]}: ${r.title}`).join('\n'), `${quiz.title} On ${APP_NAME}`)}><Share2 size={20} aria-hidden="true" />Share</button>
            </div>
            <p className="res-note">For fun and reflection. Nothing from this round is kept unless you share it.</p>
          </>}
      </section>}
    </div>
  </div>;
}

const called = (who: string[]) => (who.length ? `${who.join(', ')} called it.` : 'Nobody saw that coming.');

function Hand({ kicker, to, note, onReady }: { kicker: string; to: string; note: string; onReady: () => void }) {
  return <section className="glass pass" aria-live="polite">
    <p className="kicker">{kicker}</p>
    <h1 className="quiz-title">Pass the phone to {to}</h1>
    <p className="res-note">{note}</p>
    <button className="btn-sunset lobby-btn" onClick={() => { tap(); onReady(); }}>I'm {to}, show me</button>
  </section>;
}

/** Guess the Result (GAM-103): one turn each, calling everyone else's. A guess can be left open. */
function Guess({ players, me, options, onDone }: { players: string[]; me: number; options: Result[]; onDone: (g: string[]) => void }) {
  const [mine, setMine] = useState<string[]>(() => players.map(() => ''));
  return <section className="quiz-q">
    <p className="kicker">{players[me]}, guess</p>
    <h1 className="quiz-title">Who got what?</h1>
    <ul className="vibe-guess">{players.map((p, i) => i !== me && <li key={p}><label htmlFor={`g${i}`}>{p}</label>
      <select id={`g${i}`} className="lobby-in" value={mine[i]} onChange={(e) => setMine(mine.map((x, j) => (j === i ? e.target.value : x)))}>
        <option value="">No idea</option>{options.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
      </select></li>)}</ul>
    <button className="btn-sunset lobby-btn" onClick={() => onDone(mine)}>Lock it in</button>
  </section>;
}

/** Who Said That? (GAM-104): an answer with no name on it. The room agrees on one person, then finds out. */
function WhoSaid({ rounds, players, onDone }: { rounds: { q: string; label: string; who: number[] }[]; players: string[]; onDone: () => void }) {
  const [i, setI] = useState(0), [pick, setPick] = useState<number | null>(null), [right, setRight] = useState(0);
  const r = rounds[i], last = i + 1 === rounds.length;
  const choose = (n: number) => { if (pick !== null) return; const ok = r.who.includes(n); setPick(n); if (ok) setRight(right + 1); play(ok ? 'success' : 'tap'); tap(12); };
  return <section className="quiz-q" key={i}>
    <p className="kicker">Who said that? {i + 1} of {rounds.length}</p>
    <p className="res-note left">{r.q}</p>
    <h1 className="quiz-title">“{r.label.replace(/^"|"$/g, '')}”</h1>
    <div className="answers" role="group" aria-label="Who said it?">{players.map((p, n) => <button key={p} className={`answer${pick !== null && r.who.includes(n) ? ' right' : pick === n ? ' wrong' : ''}`} aria-disabled={pick !== null} onClick={() => choose(n)}>{p}</button>)}</div>
    <div role="status">{pick !== null && <p className="res-body">{r.who.includes(pick) ? 'You know your people.' : 'Not this time.'} It was {r.who.map((n) => players[n]).join(' and ')}.{last ? ` The room got ${right} of ${rounds.length}.` : ''}</p>}</div>
    {pick !== null && <button className="btn-sunset lobby-btn" onClick={() => { if (last) onDone(); else { tap(); setI(i + 1); setPick(null); } }}>{last ? 'To the results' : 'Next one'}</button>}
  </section>;
}

function Scores({ scores }: { scores: [string, number][] }) {
  const best = Math.max(...scores.map(([, p]) => p));
  return <div className="podium"><p className="kicker"><Target size={14} aria-hidden="true" /> Who knows who</p>
    <ol className="score-list">{[...scores].sort((a, b) => b[1] - a[1]).map(([p, s]) => <li key={p} className={best && s === best ? 'top' : ''}><span>{p}</span><b>{s} right</b></li>)}</ol></div>;
}

function ResultCard({ r, pair, talk, again, read, share }: { r: Result; pair: string; talk?: Lots; again: () => void; read: () => void; share: () => void }): ReactNode {
  return <section className="glass result" aria-live="polite">
    <p className="kicker">{pair ? `${pair}, you are` : 'You are'}</p>
    <h1 className={`res-name${pair ? ' sm' : ''}`}>{r.title}</h1>
    <p className="res-tag">{r.tag}</p>
    <p className="res-body">{r.body}</p>
    <button className="btn-ghost res-ref" onClick={read}><BookOpen size={20} aria-hidden="true" />Read {r.ref}</button>
    {talk && <p className="vibe-talk"><MessageCircle size={16} aria-hidden="true" />{TALK_DUO[talk.seed % TALK_DUO.length]}</p>}
    <div className="res-acts">
      <button className="btn-ghost" onClick={again}><RotateCcw size={20} aria-hidden="true" />Again</button>
      <button className="btn-sunset" onClick={share}><Share2 size={20} aria-hidden="true" />Share</button>
    </div>
    <p className="res-note">{pair ? 'For fun and reflection. Nothing is kept unless you share it.' : 'For fun and reflection. It waits under You, and only you see it unless you share it.'}</p>
  </section>;
}
