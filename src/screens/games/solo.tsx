// Solo and daily games: Versle, Tribes, Verse Builder, Speak It, Book Order, Tiered Quiz, Spot the Difference,
// Who Said It?, Timeline Sort (GAM-060 to GAM-069). Every drag is a tap (ACC-006); nothing needs speed (ACC-007).
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Check, Delete, Mic, RotateCcw, Share2, Undo2 } from 'lucide-react';
import { GameFrame, Podium, Reveal, share, useAnnounce, useSettings } from './kit';
import { notify, tap } from '../../ui/kit';
import { play } from '../../lib/sound';
import { usePersist } from '../../lib/store';
import { Lots, dayKey, daySeed, newSeed } from '../../lib/games/lots';
import { markGuess, dailyWord, shareGrid, tribesPuzzle, checkTribe, groupFor, bookRound, booksIn, timelineRound, placed, quizRound, fadeMask, words, recall, changedWords, isNext, builderScore, BUILDER_LEVELS, type Mark, type Q } from '../../lib/games/solo';
import { SECTIONS, MEMORY, SAID } from '../../lib/games/content/text';
import { LEVELS, type Level } from '../../lib/games/content/facts';
import { textOf } from '../../lib/games/cite';
import { getChapter, refLabel, type VersionId } from '../../lib/bible';
import { markDaily } from '../../lib/games/records';
import { APP_NAME } from '../../lib/brand';

type P = { onExit: () => void };
const label = (ref: string) => ref.replace(/^Psalms (\d+)/, 'Psalm $1');

// ---------- Versle ----------
type VersleState = { day: string; rows: string[] };
export function Versle({ onExit }: P) {
  const today = dayKey();
  const target = dailyWord();
  const [st, setSt] = usePersist<VersleState>('games:versle', { day: today, rows: [] });
  const rows = st.day === today ? st.rows : [];
  const [cur, setCur] = useState('');
  const [say, region] = useAnnounce();
  const won = rows.includes(target.word), lost = !won && rows.length >= 6, over = won || lost;
  const marks = rows.map((r) => markGuess(r, target.word));
  const keyMark: Record<string, Mark> = {};
  rows.forEach((r, i) => [...r].forEach((c, j) => { const m = marks[i][j]; if (keyMark[c] !== 'hit') keyMark[c] = m === 'hit' ? 'hit' : keyMark[c] === 'near' || m === 'near' ? 'near' : 'miss'; }));
  const submit = () => {
    if (over) return;
    if (cur.length !== 5) { notify('Five letters, please.'); return; }
    const next = [...rows, cur]; setSt({ day: today, rows: next }); setCur('');
    const m = markGuess(cur, target.word);
    say(`${cur}: ${m.map((x, i) => `${cur[i]} ${x === 'hit' ? 'right place' : x === 'near' ? 'in the word' : 'not in it'}`).join(', ')}`);
    if (cur === target.word) { play('achievement'); tap([10, 40, 20]); markDaily('versle', today); } else if (next.length >= 6) { markDaily('versle', today); } else play('tap');
  };
  const key = (k: string) => { if (over) return; tap(6); if (k === 'del') setCur(cur.slice(0, -1)); else if (k === 'go') submit(); else if (cur.length < 5) setCur(cur + k); };
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if (e.metaKey || e.ctrlKey || (e.target as HTMLElement).closest('input, textarea, [role=dialog]')) return; if (e.key === 'Enter') { if (!(e.target as HTMLElement).closest('button, a, summary')) key('go'); } // Enter on a button presses that button
       else if (e.key === 'Backspace') key('del'); else if (/^[a-z]$/i.test(e.key)) key(e.key.toUpperCase()); };
    window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on);
  });
  const grid = [...rows, ...(over ? [] : [cur.padEnd(5, ' ')])].concat(Array(Math.max(0, 6 - rows.length - (over ? 0 : 1))).fill('     '));
  return <GameFrame title="Versle" gam="GAM-060" onExit={onExit} help={<><p>Guess today's five-letter Bible word in six tries.</p><ul><li>Purple: right letter, right place.</li><li>Gold: in the word, wrong place.</li><li>Grey: not in the word.</li></ul><p>Same word for everyone today. Once solved, it shows you the verse.</p></>}>
    {region}
    <div className="versle" role="grid" aria-label="Guesses">{grid.slice(0, 6).map((r, i) => <div role="row" key={i} className="vrow">{[...r].map((c, j) => { const m = marks[i]?.[j]; return <span role="gridcell" key={j} className={`vcell ${m ?? ''}`} aria-label={c.trim() ? `${c}${m ? `, ${m === 'hit' ? 'right place' : m === 'near' ? 'in the word' : 'not in the word'}` : ''}` : 'empty'}>{c.trim()}</span>; })}</div>)}</div>
    {!over && <div className="vkeys">{['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'].map((row, i) => <div key={row} className="vkrow">
      {i === 2 && <button className="vkey wide" onClick={() => key('go')}>Enter</button>}
      {[...row].map((c) => <button key={c} className={`vkey ${keyMark[c] ?? ''}`} onMouseDown={(e) => e.preventDefault() /* a mouse click leaves Enter free to send the guess */} aria-label={`${c}${keyMark[c] ? `, ${keyMark[c] === 'hit' ? 'placed' : keyMark[c] === 'near' ? 'in the word' : 'not in the word'}` : ''}`} onClick={() => key(c)}>{c}</button>)}
      {i === 2 && <button className="vkey wide" aria-label="Delete letter" onClick={() => key('del')}><Delete size={18} /></button>}
    </div>)}</div>}
    {over && <section className="podium">
      <h2 className="res-name sm">{won ? (rows.length <= 2 ? 'Prophet behaviour.' : rows.length <= 4 ? 'Got it.' : 'Phew. Grace upon grace.') : `It was ${target.word}.`}</h2>
      <Reveal refText={label(target.ref)} quote={target.quote} />
      <button className="btn-sunset lobby-btn" onClick={() => share(`Versle ${today} ${won ? rows.length : 'X'}/6\n${shareGrid(marks)}\n${APP_NAME}`)}><Share2 size={18} aria-hidden="true" />Share (no spoilers)</button>
      <p className="res-note">New word tomorrow.</p>
    </section>}
  </GameFrame>;
}

// ---------- Tribes ----------
type TribesState = { day: string; found: string[]; misses: number };
export function Tribes({ onExit }: P) {
  const today = dayKey();
  const p = useMemo(() => tribesPuzzle(daySeed()), [today]);
  const [st, setSt] = usePersist<TribesState>('games:tribes', { day: today, found: [], misses: 0 });
  const s = st.day === today ? st : { day: today, found: [], misses: 0 };
  const [sel, setSel] = useState<string[]>([]);
  const [say, region] = useAnnounce();
  const done = s.found.length === 4 || s.misses >= 4;
  const solved = p.groups.filter((g) => s.found.includes(g.name));
  const left = p.tiles.filter((t) => !solved.some((g) => g.words.includes(t)));
  const toggle = (w: string) => { tap(6); setSel(sel.includes(w) ? sel.filter((x) => x !== w) : sel.length < 4 ? [...sel, w] : sel); };
  const submit = () => {
    const r = checkTribe(sel, p);
    if (r.group) { play('success'); say(`Found: ${r.group}`); const found = [...s.found, r.group]; setSt({ ...s, found }); setSel([]); if (found.length === 4) { markDaily('tribes', today); play('achievement'); } }
    else { play('error'); const misses = s.misses + 1; setSt({ ...s, misses }); say(r.oneAway ? 'One away.' : 'Not a group.'); notify(r.oneAway ? 'One away…' : 'Not quite.'); if (misses >= 4) markDaily('tribes', today); }
  };
  const shown = done ? p.groups : solved;
  return <GameFrame title="Tribes" gam="GAM-051" onExit={onExit} help={<><p>Sort 16 Bible words into four groups of four. Pick four, then check.</p><p>Four mistakes and the day's puzzle shows itself. New puzzle every day, same for everyone.</p></>}>
    {region}
    <p className="kicker">Mistakes left: {Math.max(0, 4 - s.misses)}</p>
    {shown.map((g) => { const def = groupFor(g.name); return <details key={g.name} className="glass tribe-found"><summary><b>{g.name}</b><span>{g.words.join(', ')}</span></summary>
      {def?.cites?.slice(0, 1).map((c) => <Reveal key={c.ref} refText={label(c.ref)} quote={c.quote} />)}{def?.books && <p className="res-note left">Straight from the list of books.</p>}</details>; })}
    {!done && <>
      <div className="tile-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>{left.map((w) => <button key={w} className="tile" aria-pressed={sel.includes(w)} onClick={() => toggle(w)}>{w}</button>)}</div>
      <div className="row2"><button className="btn-ghost" disabled={!sel.length} onClick={() => setSel([])}>Clear</button><button className="btn-sunset" disabled={sel.length !== 4} onClick={submit}>Check</button></div>
    </>}
    {done && <><p className="res-note">{s.found.length === 4 ? `Solved with ${s.misses} mistake${s.misses === 1 ? '' : 's'}.` : 'Tomorrow is a new day. Lamentations 3:23 energy.'}</p>
      <button className="btn-sunset lobby-btn" onClick={() => share(`Tribes ${today}: ${s.found.length}/4 groups, ${s.misses} mistakes. ${APP_NAME}`)}><Share2 size={18} aria-hidden="true" />Share</button></>}
  </GameFrame>;
}

// ---------- Ordering games: Book Order and Timeline Sort ----------
function OrderBoard({ items, answer, onChecked }: { items: string[]; answer: string[]; onChecked: (right: number) => void }) {
  const [order, setOrder] = useState<string[]>([]);
  const [checked, setChecked] = useState(false);
  const bank = items.filter((x) => !order.includes(x));
  return <>
    <ol className="slots" aria-label="Your order">{answer.map((_, i) => { const x = order[i]; const ok = checked && x === answer[i];
      return <li key={i}><span className="slot-n" aria-hidden="true">{i + 1}</span>{x ? <button className={`tile slot ${checked ? (ok ? 'right' : 'wrong') : ''}`} disabled={checked} aria-label={`${i + 1}: ${x}${checked ? (ok ? ', correct' : `, should be ${answer[i]}`) : ', tap to take back'}`} onClick={() => { tap(); setOrder(order.filter((y) => y !== x)); }}>{x}{checked && !ok && <small> → {answer[i]}</small>}</button> : <span className="slot empty">Tap below</span>}</li>; })}</ol>
    {!checked && <div className="word-bank" aria-label="Still to place">{bank.map((x) => <button key={x} className="tile" onClick={() => { tap(6); setOrder([...order, x]); }}>{x}</button>)}</div>}
    {!checked && <div className="row2"><button className="btn-ghost" disabled={!order.length} onClick={() => setOrder(order.slice(0, -1))}><Undo2 size={18} aria-hidden="true" /> Undo</button>
      <button className="btn-sunset" disabled={order.length !== answer.length} onClick={() => { const r = placed(order, answer); setChecked(true); play(r === answer.length ? 'success' : 'error'); onChecked(r); }}><Check size={18} aria-hidden="true" /> Check</button></div>}
  </>;
}

export function BookOrder({ onExit }: P) {
  const [round, setRound] = useState(0);
  const [seed, setSeed] = useState(newSeed);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState<number | null>(null);
  const ROUNDS = 4;
  const r = useMemo(() => {
    if (round === 0) { const names = SECTIONS.map(([n]) => n); return { title: 'Put the sections in order', answer: names, items: new Lots(seed).shuffle(names) }; }
    const b = bookRound(seed + round); return { title: `${b.title}: put these books in order`, answer: b.answer, items: new Lots(seed + round).shuffle(b.answer) };
  }, [round, seed]);
  if (round >= ROUNDS) return <GameFrame title="Book Order" gam="GAM-063" onExit={onExit}><Podium game="book-order" title="Book Order" scores={[['', score]]} onRematch={() => { setRound(0); setScore(0); setSeed(newSeed()); setDone(null); }} /></GameFrame>;
  return <GameFrame title="Book Order" gam="GAM-063" onExit={onExit} help={<p>Tap the books (or sections) in the order they come in the Bible. Tap a placed one to take it back. Round 1 is the sections; then stretches of books.</p>}>
    <p className="kicker">Round {round + 1} of {ROUNDS}</p>
    <h2 className="quiz-title">{r.title}</h2>
    <OrderBoard key={`${round}-${seed}`} items={r.items} answer={r.answer} onChecked={(n) => { setDone(n); setScore(score + n); }} />
    {done !== null && <><p className="res-note">{done === r.answer.length ? 'Perfect. Sword drill champion energy.' : `${done} of ${r.answer.length} in place.`}</p>
      {round > 0 && <p className="res-note">These are in {booksIn(r.title.split(':')[0]).length > r.answer.length ? 'the' : ''} {r.title.split(':')[0]}.</p>}
      <button className="btn-sunset lobby-btn" onClick={() => { setDone(null); setRound(round + 1); }}>Next</button></>}
  </GameFrame>;
}

export function TimelineSort({ onExit }: P) {
  const [round, setRound] = useState(0);
  const [seed, setSeed] = useState(newSeed);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState<number | null>(null);
  const ROUNDS = 3;
  const r = useMemo(() => timelineRound(seed + round), [seed, round]);
  if (round >= ROUNDS) return <GameFrame title="Timeline Sort" gam="GAM-069" onExit={onExit}><Podium game="timeline" title="Timeline Sort" scores={[['', score]]} onRematch={() => { setRound(0); setScore(0); setSeed(newSeed()); setDone(null); }} /></GameFrame>;
  return <GameFrame title="Timeline Sort" gam="GAM-069" onExit={onExit} help={<p>Put the events in the order the book tells them. Each answer shows its verse.</p>}>
    <p className="kicker">Round {round + 1} of {ROUNDS} · {r.title}</p>
    <h2 className="quiz-title">What happened first?</h2>
    <OrderBoard key={`${seed}-${round}`} items={r.shown.map((e) => e.label)} answer={r.answer.map((e) => e.label)} onChecked={(n) => { setDone(n); setScore(score + n); }} />
    {done !== null && <><ul className="cites">{r.answer.map((e) => <li key={e.ref}><b>{e.label}</b> <span>{label(e.ref)}</span></li>)}</ul>
      <button className="btn-sunset lobby-btn" onClick={() => { setDone(null); setRound(round + 1); }}>Next</button></>}
  </GameFrame>;
}

// ---------- Multiple choice: Tiered Quiz, Who Said It? ----------
function Choice({ qs, game, title, gam, onExit, onAgain, help, kicker }: { qs: Q[]; game: string; title: string; gam: string; onExit: () => void; onAgain: () => void; help: ReactNode; kicker?: string }) {
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState('');
  const [score, setScore] = useState(0);
  const [say, region] = useAnnounce();
  const q = qs[i];
  if (!q) return <GameFrame title={title} gam={gam} onExit={onExit}><Podium game={game} title={title} scores={[['', score]]} unit={`of ${qs.length}`} onRematch={onAgain} /></GameFrame>;
  const pick = (o: string) => { if (picked) return; setPicked(o); const ok = o === q.answer; if (ok) setScore(score + 1); play(ok ? 'success' : 'error'); tap(ok ? 10 : [10, 30, 10]); say(ok ? 'Correct.' : `Not quite. It's ${q.answer}.`); };
  return <GameFrame title={title} gam={gam} onExit={onExit} help={help}>
    {region}
    <p className="kicker">{kicker ? `${kicker} · ` : ''}{i + 1} of {qs.length} · {score} right</p>
    <h2 className="quiz-title">{q.q}</h2>
    <div className="answers">{q.options.map((o) => <button key={o} className={`answer ${picked ? (o === q.answer ? 'right' : o === picked ? 'wrong' : '') : ''}`} disabled={!!picked && o !== picked && o !== q.answer} aria-pressed={picked === o} onClick={() => pick(o)}>{o}</button>)}</div>
    {picked && <>{q.cite ? <Reveal refText={label(q.cite.ref)} quote={q.cite.quote} /> : <p className="res-note left">{q.note}</p>}
      <button className="btn-sunset lobby-btn" onClick={() => { tap(); setPicked(''); setI(i + 1); }}>{i + 1 < qs.length ? 'Next' : 'See score'}</button></>}
  </GameFrame>;
}

export function TieredQuiz({ onExit }: P) {
  const [s, set] = useSettings();
  const [run, setRun] = useState<{ seed: number; level: Level } | null>(null); // the level is fixed for the round
  const qs = useMemo(() => (run ? quizRound(run.seed, run.level, 10) : []), [run]);
  if (run) return <Choice key={run.seed} qs={qs} game="tiered-quiz" title="Tiered Quiz" gam="GAM-064" kicker={LEVELS[run.level - 1]} onExit={onExit} onAgain={() => setRun(null)} help={<p>Ten questions at your level. Every answer shows its verse, or says where it comes from.</p>} />;
  return <GameFrame title="Tiered Quiz" gam="GAM-064" onExit={onExit} help={<p>Pick a level from Seed (just starting) to Cedar (you read Leviticus for fun). Ten questions per round.</p>}>
    <h2 className="quiz-title">Pick your level</h2>
    <div className="answers">{LEVELS.map((l, i) => <button key={l} className="answer" aria-pressed={s.level === i + 1} onClick={() => { tap(); const level = (i + 1) as Level; set({ level }); setRun({ seed: newSeed(), level }); }}><b>{l}</b> · {['Just starting out', 'Sunday school graduate', 'Small group regular', 'Bible study leader', 'Reads Leviticus for fun'][i]}</button>)}</div>
  </GameFrame>;
}

export function WhoSaidIt({ onExit }: P) {
  const [seed, setSeed] = useState(newSeed);
  const qs = useMemo<Q[]>(() => { const l = new Lots(seed); return l.pick(SAID, 8).map((s) => ({ q: `"${s.line}"`, options: l.shuffle([s.who, ...s.wrong]), answer: s.who, cite: { ref: s.ref, quote: s.quote } })); }, [seed]);
  return <Choice key={seed} qs={qs} game="who-said-it" title="Who Said It?" gam="GAM-068" onExit={onExit} onAgain={() => setSeed(newSeed())} help={<p>Eight famous lines. Who said each one? The verse shows after you answer.</p>} />;
}

// ---------- Verse Builder ----------
export function VerseBuilder({ onExit }: P) {
  const [pick, setPick] = useState<string | null>(null);
  const [level, setLevel] = useState(0);
  const [placedN, setPlaced] = useState(0);
  const [miss, setMiss] = useState(0);
  const [seed] = useState(newSeed);
  const [say, region] = useAnnounce();
  const text = pick ? textOf(pick) : '';
  const ws = useMemo(() => words(text), [text]);
  const mask = useMemo(() => fadeMask(ws.length, level, seed + level), [ws.length, level, seed]);
  const bank = useMemo(() => new Lots(seed + level * 7).shuffle(ws.map((w, i) => [w, i] as const)), [ws, level, seed]);
  const [used, setUsed] = useState<number[]>([]);
  if (!pick) return <GameFrame title="Verse Builder" gam="GAM-061" onExit={onExit} help={<p>Build a verse from its words. Each level hides more of it, until you know it by heart.</p>}>
    <h2 className="quiz-title">Pick a verse to learn</h2>
    <div className="answers">{MEMORY.map((m) => <button key={m.ref} className="answer" onClick={() => { tap(); setPick(m.ref); setLevel(0); setPlaced(0); setUsed([]); setMiss(0); }}><b>{label(m.ref)}</b> · {m.quote}…</button>)}</div>
  </GameFrame>;
  if (level >= BUILDER_LEVELS) return <GameFrame title="Verse Builder" gam="GAM-061" onExit={onExit}><Podium game="verse-builder" title="Verse Builder" scores={[['', builderScore(miss)]]} unit="%" onRematch={() => setPick(null)} note={<Reveal refText={label(pick)} quote={text} />} /></GameFrame>;
  const place = (w: string, idx: number) => {
    if (isNext(ws, placedN, w)) {
      tap(6); play('tap'); setUsed([...used, idx]); const n = placedN + 1; setPlaced(n);
      if (n === ws.length) { play('success'); say(level + 1 < BUILDER_LEVELS ? 'Done. Next level hides more.' : 'You know it by heart.'); window.setTimeout(() => { setLevel(level + 1); setPlaced(0); setUsed([]); }, 700); }
    } else { setMiss(miss + 1); play('error'); tap([10, 30, 10]); say(`Not that one. Word ${placedN + 1} comes next.`); }
  };
  return <GameFrame title="Verse Builder" gam="GAM-061" onExit={onExit} help={<p>Tap the words in order. Level 1 shows the whole verse faintly; by level 4 it's all you.</p>}>
    {region}
    <p className="kicker">{label(pick)} · Level {level + 1} of {BUILDER_LEVELS}</p>
    <div className="built-line" aria-label="Verse so far">{ws.map((w, i) => <span key={i} className={i < placedN ? 'bw done' : mask[i] ? 'bw blank' : 'bw ghost'} aria-hidden={i >= placedN}>{i < placedN || !mask[i] ? w : '____'}</span>)}<span className="sr-only">{ws.slice(0, placedN).join(' ')}</span></div>
    <div className="word-bank">{bank.map(([w, idx]) => <button key={idx} className="tile" disabled={used.includes(idx)} onClick={() => place(w, idx)}>{w}</button>)}</div>
    <p className="res-note">{miss ? `${miss} slip${miss === 1 ? '' : 's'}. Grace abounds.` : 'No slips yet.'}</p>
  </GameFrame>;
}

// ---------- Speak It ----------
type Rec = { start: () => void; stop: () => void; abort: () => void; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onend: () => void; lang: string; interimResults: boolean; continuous: boolean };
export function SpeakIt({ onExit }: P) {
  const [pick, setPick] = useState<string | null>(null);
  const [said, setSaid] = useState('');
  const [score, setScore] = useState<number | null>(null);
  const [listening, setListening] = useState(false);
  const [peek, setPeek] = useState(true);
  const SR = (window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec }).SpeechRecognition ?? (window as unknown as { webkitSpeechRecognition?: new () => Rec }).webkitSpeechRecognition;
  const text = pick ? textOf(pick) : '';
  // One recording at a time, and it belongs to this verse: leaving, trying again or scoring switches the microphone off
  // and ignores anything it says afterwards.
  const rec = useRef<Rec | null>(null);
  const hush = () => { const r = rec.current; rec.current = null; if (r) { r.onresult = () => {}; r.onend = () => {}; r.abort(); } setListening(false); };
  useEffect(() => hush, []);
  const listen = () => {
    if (!SR) return;
    hush();
    const r = new SR(); r.lang = 'en-GB'; r.interimResults = false; r.continuous = false;
    r.onresult = (e) => { const t = Array.from(e.results).map((x) => x[0].transcript).join(' '); setSaid(t); };
    r.onend = () => { rec.current = null; setListening(false); };
    rec.current = r; setListening(true); setPeek(false); r.start();
  };
  if (!pick) return <GameFrame title="Speak It" gam="GAM-062" onExit={onExit} help={<p>Read a verse, hide it, then say it out loud (or type it). Your score is how much of it you got, in order.</p>}>
    <h2 className="quiz-title">Pick a verse</h2>
    <div className="answers">{MEMORY.map((m) => <button key={m.ref} className="answer" onClick={() => { setPick(m.ref); setSaid(''); setScore(null); setPeek(true); }}><b>{label(m.ref)}</b> · {m.quote}…</button>)}</div>
  </GameFrame>;
  return <GameFrame title="Speak It" gam="GAM-062" onExit={onExit}>
    <p className="kicker">{label(pick)}</p>
    {peek ? <blockquote className="verse-big">{text}</blockquote> : <button className="btn-ghost" onClick={() => setPeek(true)}>Peek at the verse</button>}
    {peek && <button className="btn-ghost lobby-btn" onClick={() => setPeek(false)}>Hide it, I'm ready</button>}
    {SR ? <button className="btn-sunset lobby-btn" aria-pressed={listening} onClick={listen} disabled={listening}><Mic size={20} aria-hidden="true" />{listening ? 'Listening…' : 'Say it'}</button>
      : <p className="res-note left">Your browser can't listen here. Type it instead.</p>}
    {SR && <p className="res-note left">Say it uses your browser's own speech service. Some browsers send the recording to their maker (Chrome sends it to Google) to turn it into words. {APP_NAME} never keeps the audio. Rather not? Type it.</p>}
    <label className="sr-only" htmlFor="said">Type the verse</label>
    <textarea id="said" className="lobby-in said" rows={4} value={said} placeholder="Or type it here" onChange={(e) => setSaid(e.target.value)} />
    <button className="btn-sunset lobby-btn" disabled={!said.trim()} onClick={() => { hush(); const s = recall(said, text); setScore(s); play(s >= 90 ? 'achievement' : 'success'); setPeek(true); }}><Check size={18} aria-hidden="true" /> Score me</button>
    {score !== null && <section className="podium" aria-live="polite"><h2 className="res-name sm">{score}%</h2><p className="res-note">{score >= 95 ? "Hidden in your heart. Psalm 119:11 would be proud." : score >= 70 ? 'Nearly there. One more go?' : 'Good start. Read it again and have another go.'}</p>
      <div className="res-acts"><button className="btn-ghost" onClick={() => { hush(); setSaid(''); setScore(null); setPeek(true); }}><RotateCcw size={18} aria-hidden="true" />Again</button><button className="btn-ghost" onClick={() => { hush(); setPick(null); }}>Another verse</button></div></section>}
  </GameFrame>;
}

// ---------- Spot the Difference ----------
const COMPARE: VersionId[] = ['web', 'bsb'];
export function SpotDifference({ onExit }: P) {
  const [seed, setSeed] = useState(newSeed);
  const ref = useMemo(() => new Lots(seed).draw(MEMORY.filter((m) => !m.ref.includes('–'))).ref, [seed]);
  const [other, setOther] = useState<{ v: VersionId; text: string }[] | null>(null);
  const [err, setErr] = useState(false);
  const [found, setFound] = useState<Record<string, number[]>>({});
  const kjv = textOf(ref);
  useEffect(() => {
    let current = true; // a slow answer for the last verse must not land on this one
    setOther(null); setErr(false); setFound({});
    const m = ref.match(/^(.+) (\d+):(\d+)$/)!;
    Promise.all(COMPARE.map((v) => getChapter(m[1], +m[2], v).then((vs) => ({ v, text: vs.find((x) => x.verse === +m[3])?.text ?? '' }))))
      .then((xs) => { if (current) setOther(xs.filter((x) => x.text)); }).catch(() => { if (current) setErr(true); });
    return () => { current = false; };
  }, [ref]);
  const diffs = useMemo(() => Object.fromEntries((other ?? []).map((o) => [o.v, changedWords(kjv, o.text)])), [other, kjv]);
  const total = Object.values(diffs).reduce((a, d) => a + d.length, 0);
  const got = Object.values(found).reduce((a, d) => a + d.length, 0);
  return <GameFrame title="Spot the Difference" gam="GAM-067" onExit={onExit} help={<p>One verse in three translations. Tap each word in the WEB and BSB that differs from the KJV. Same meaning, different words: that's translation.</p>}>
    <p className="kicker">{label(ref)} · found {got} of {total || '…'}</p>
    <div className="glass trans"><b>KJV</b><p>{kjv}</p></div>
    {err && <p className="res-note left">Couldn't load the other translations. Download them under Bible, or try again with signal.</p>}
    {!other && !err && <p className="res-note left">Loading translations…</p>}
    {other?.map((o) => <div key={o.v} className="glass trans"><b>{o.v.toUpperCase()}</b><p>{words(o.text).map((w, i) => { const hit = found[o.v]?.includes(i); const diff = diffs[o.v]?.includes(i);
      return <button key={i} className={`wtap ${hit ? 'hit' : ''}`} aria-pressed={hit} onClick={() => { if (diff && !hit) { tap(8); play('success'); setFound({ ...found, [o.v]: [...(found[o.v] ?? []), i] }); } else if (!diff) { play('error'); notify('Same as the KJV, that one.'); } }}>{w}</button>; })}</p></div>)}
    {other && got === total && total > 0 && <p className="res-note">All found. Translators, take a bow.</p>}
    <button className="btn-ghost lobby-btn" onClick={() => setSeed(newSeed())}>Another verse</button>
    <p className="res-note">KJV, WEB and BSB are all public domain. {refLabel({ book: ref.split(' ').slice(0, -1).join(' '), chapter: +ref.split(' ').pop()!.split(':')[0] })}</p>
  </GameFrame>;
}
