import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, BookOpen, Plus, RotateCcw, Share2, User, Users, X } from 'lucide-react';
import { QUIZZES, groupRead, score, type Result } from '../lib/vibe';
import { usePersist } from '../lib/store';
import { play } from '../lib/sound';
import { notify, tap } from '../ui/kit';

// Vibe Check (GAM-100 to GAM-104): solo, or a group on one phone, Kahoot style. Each round shows the question,
// then each player answers in private before passing the phone on. Everyone gets their own result, then a group reveal.
// Live rooms across several phones need the real-time backend and arrive with game night (GAM-001).
type Stage = 'lobby' | 'pass' | 'question' | 'reveal';

export default function Quiz({ id, onClose }: { id: string; onClose: () => void }) {
  const go = useNavigate();
  const quiz = QUIZZES[id];
  const [stage, setStage] = useState<Stage>('lobby');
  const [players, setPlayers] = useState<string[]>([]);
  const [draft, setDraft] = useState('');
  const [picks, setPicks] = useState<string[][]>([]); // picks[player][question]
  const [turn, setTurn] = useState(0); // index into the flattened (question, player) order
  const [shown, setShown] = useState(0); // results revealed so far in a group
  const [, setResults] = usePersist<Record<string, string>>('vibe-results', {});
  const group = players.length > 1;
  const n = Math.max(players.length, 1);
  const qi = Math.floor(turn / n), pi = turn % n;
  const total = quiz ? quiz.questions.length * n : 0;
  const results: Result[] = quiz && stage === 'reveal' ? picks.map((p) => score(quiz, p)) : [];

  useEffect(() => {
    if (stage !== 'reveal' || !quiz) return;
    play('achievement'); tap([10, 40, 20]);
    if (!group) setResults((r) => ({ ...r, [quiz.id]: results[0].id }));
  }, [stage]);
  if (!quiz) return null;

  const begin = (names: string[]) => { tap(); setPlayers(names); setPicks(names.map(() => [])); setTurn(0); setShown(0); setStage(names.length > 1 ? 'pass' : 'question'); };
  const addPlayer = () => { const name = draft.trim().slice(0, 20); if (!name) return; if (players.includes(name)) { notify(`There's already a ${name}. Add a surname, or a nickname.`); return; } tap(); setPlayers([...players, name]); setDraft(''); };
  const answer = (rid: string) => {
    tap(10); play('tap');
    setPicks((all) => all.map((p, i) => (i === pi ? [...p.slice(0, qi), rid] : p)));
    const next = turn + 1;
    if (next >= total) { setStage('reveal'); return; }
    setTurn(next); setStage(group ? 'pass' : 'question');
  };
  const back = () => { if (turn === 0) { setStage('lobby'); return; } setTurn(turn - 1); setStage('question'); };
  const q = quiz.questions[qi];

  return <div className="page px bg-twilight quizpg" style={{ minHeight: '100dvh' }}>
    <div className="backdrop" aria-hidden="true" />
    <div className="page-inner">
      <header className="quiz-bar">
        <button className="round" aria-label="Leave quiz" onClick={onClose}><X size={22} /></button>
        <span className="quiz-prog" role="progressbar" aria-label="Quiz progress" aria-valuenow={stage === 'reveal' ? total : turn} aria-valuemin={0} aria-valuemax={total}>
          <i style={{ width: `${((stage === 'reveal' ? total : stage === 'lobby' ? 0 : turn) / Math.max(total, 1)) * 100}%` }} /></span>
        {stage === 'question' ? <button className="round" aria-label="Previous question" onClick={back}><ArrowLeft size={22} /></button> : <span style={{ width: 48 }} />}
      </header>

      {stage === 'lobby' && <section className="quiz-q">
        <p className="kicker">Vibe Check · {quiz.minutes} min</p>
        <h1 className="quiz-title">{quiz.title}</h1>
        <p className="res-body">{quiz.blurb}</p>
        <button className="btn-sunset lobby-btn" onClick={() => begin([''])}><User size={20} aria-hidden="true" />Just me</button>
        <div className="glass lobby">
          <h2 className="lobby-h"><Users size={20} aria-hidden="true" />Play with friends on this phone</h2>
          <p className="res-note left">Everyone answers in secret, then you pass the phone. Each person gets their own result.</p>
          <form className="lobby-add" onSubmit={(e) => { e.preventDefault(); addPlayer(); }}>
            <label className="sr-only" htmlFor="pname">Player name</label>
            <input id="pname" className="lobby-in" value={draft} maxLength={20} placeholder="Add a name" autoComplete="off" onChange={(e) => setDraft(e.target.value)} />
            <button className="round" type="submit" aria-label="Add player"><Plus size={22} /></button>
          </form>
          {players.length > 0 && <ul className="chips-row" aria-label="Players">{players.map((p) => <li key={p}><button className="chip" aria-label={`Remove ${p}`} onClick={() => setPlayers(players.filter((x) => x !== p))}>{p} <X size={14} aria-hidden="true" /></button></li>)}</ul>}
          <button className="btn-ghost lobby-btn" disabled={players.length < 2} onClick={() => begin(players)}>{players.length < 2 ? 'Add at least 2 players' : `Start with ${players.length} players`}</button>
        </div>
      </section>}

      {stage === 'pass' && <section className="glass pass" aria-live="polite">
        <p className="kicker">Question {qi + 1} of {quiz.questions.length}</p>
        <h1 className="quiz-title">Pass the phone to {players[pi]}</h1>
        <p className="res-note">No peeking, everyone else.</p>
        <button className="btn-sunset lobby-btn" onClick={() => { tap(); setStage('question'); }}>I'm {players[pi]}, show me</button>
      </section>}

      {stage === 'question' && <section className="quiz-q" key={turn} aria-live="polite">
        <p className="kicker">{group ? `${players[pi]} · ` : ''}Question {qi + 1} of {quiz.questions.length}</p>
        <h1 className="quiz-title">{q.q}</h1>
        <div className="answers">{q.a.map(([label, rid], i) => <button key={label} className="glass answer" style={{ animationDelay: `${i * 50}ms` }} onClick={() => answer(rid)}>{label}</button>)}</div>
      </section>}

      {stage === 'reveal' && !group && <ResultCard r={results[0]} quizTitle={quiz.title} again={() => begin([''])} read={() => go(`/bible?ref=${encodeURIComponent(results[0].open)}`)} />}
      {stage === 'reveal' && group && <section className="reveal-list" aria-live="polite">
        <p className="kicker">The results are in</p>
        {results.slice(0, shown).map((r, i) => <article key={players[i]} className="glass reveal-card">
          <p className="kicker">{players[i]} is</p>
          <h2 className="res-name sm">{r.title}</h2>
          <p className="res-tag">{r.tag}</p>
          <p className="res-body">{r.body}</p>
          <p className="res-note left">{r.ref}</p>
        </article>)}
        {shown < results.length
          ? <button className="btn-sunset lobby-btn" onClick={() => { tap(12); play('success'); setShown(shown + 1); }}>{shown === 0 ? `Reveal ${players[0]}` : `Next: ${players[shown]}`}</button>
          : <>
            <p className="group-read">{groupRead(results)}</p>
            <div className="res-acts">
              <button className="btn-ghost" onClick={() => begin(players)}><RotateCcw size={20} aria-hidden="true" />Rematch</button>
              <button className="btn-sunset" onClick={() => shareText(`Our ${quiz.title} results: ${results.map((r, i) => `${players[i]}: ${r.title}`).join(', ')}. Play it in Verse.`)}><Share2 size={20} aria-hidden="true" />Share</button>
            </div>
            <p className="res-note">For fun and reflection. Results stay on this phone unless you share them.</p>
          </>}
      </section>}
    </div>
  </div>;
}

async function shareText(text: string) {
  try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); notify('Copied. Go start some group chat chaos.'); } } catch { /* share sheet closed */ }
}

function ResultCard({ r, quizTitle, again, read }: { r: Result; quizTitle: string; again: () => void; read: () => void }) {
  return <section className="glass result" aria-live="polite">
    <p className="kicker">You are</p>
    <h1 className="res-name">{r.title}</h1>
    <p className="res-tag">{r.tag}</p>
    <p className="res-body">{r.body}</p>
    <button className="btn-ghost res-ref" onClick={read}><BookOpen size={20} aria-hidden="true" />Read {r.ref}</button>
    <div className="res-acts">
      <button className="btn-ghost" onClick={again}><RotateCcw size={20} aria-hidden="true" />Again</button>
      <button className="btn-sunset" onClick={() => shareText(`I got ${r.title} (${r.tag}) on "${quizTitle}". Your turn: Verse.`)}><Share2 size={20} aria-hidden="true" />Share</button>
    </div>
    <p className="res-note">For fun and reflection. Only you see this unless you share it.</p>
  </section>;
}
