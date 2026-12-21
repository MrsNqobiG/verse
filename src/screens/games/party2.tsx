// Acting, drawing and team games on one phone: Bible Charades (GAM-056), Bible Pictionary (GAM-057),
// Broken Telephone: Parables (GAM-046) and Spies of Canaan (GAM-050).
// Every drawing step has a words-only alternative; tilting has buttons and keys (GAM-006, ACC-001, ACC-006).
import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Eraser, Eye, EyeOff, PenLine, SkipForward, Type, Undo2 } from 'lucide-react';
import { Countdown, GameFrame, Pass, Players, Podium, Reveal, ScoreStrip, useAnnounce, useSettings, type Score } from './kit';
import { tap } from '../../ui/kit';
import { play } from '../../lib/sound';
import { Lots, newSeed } from '../../lib/games/lots';
import { THINGS, PARABLES } from '../../lib/games/content/party';
import { award, spyGrid, spyStatus, startingWith, type Team } from '../../lib/games/party';

type P = { onExit: () => void };
const label = (ref: string) => ref.replace(/^Psalms (\d+)/, 'Psalm $1');
const asScores = (players: string[], s: Record<string, number>): Score[] => players.map((p) => [p, s[p] ?? 0]);

/** A drawing pad. Exports a PNG data URL. Labelled for screen readers; words-only mode is offered beside it. */
function Sketch({ onDone, cta = 'Done' }: { onDone: (png: string) => void; cta?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<[number, number][][]>([]);
  const [n, setN] = useState(0);
  const redraw = () => {
    const c = ref.current; if (!c) return; const g = c.getContext('2d')!; g.fillStyle = '#FAF8FF'; g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = '#211B50'; g.lineWidth = 5; g.lineCap = 'round'; g.lineJoin = 'round';
    for (const s of strokes.current) { g.beginPath(); s.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }
  };
  useEffect(redraw, [n]);
  const pt = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => { const r = e.currentTarget.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 600, ((e.clientY - r.top) / r.height) * 600]; };
  return <div className="sketch">
    <canvas ref={ref} width={600} height={600} role="img" aria-label="Drawing pad" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); strokes.current.push([pt(e)]); redraw(); }}
      onPointerMove={(e) => { if (e.buttons !== 1 && e.pointerType === 'mouse') return; const s = strokes.current[strokes.current.length - 1]; if (!s || !e.currentTarget.hasPointerCapture(e.pointerId)) return; s.push(pt(e)); redraw(); }}
      onPointerUp={() => setN(n + 1)} />
    <div className="row3"><button className="btn-ghost" onClick={() => { strokes.current.pop(); setN(n + 1); }}><Undo2 size={18} aria-hidden="true" /> Undo</button>
      <button className="btn-ghost" onClick={() => { strokes.current = []; setN(n + 1); }}><Eraser size={18} aria-hidden="true" /> Clear</button>
      <button className="btn-sunset" onClick={() => onDone(ref.current!.toDataURL('image/png'))}><Check size={18} aria-hidden="true" /> {cta}</button></div>
  </div>;
}

// ---------- Bible Charades (GAM-056): phone on forehead ----------
export function Charades({ onExit }: P) {
  const [s] = useSettings();
  const [kids, setKids] = useState(false);
  const [stage, setStage] = useState<'set' | 'play' | 'done'>('set');
  const [seed, setSeed] = useState(newSeed);
  const [i, setI] = useState(0);
  const [got, setGot] = useState<string[]>([]);
  const [passed, setPassed] = useState<string[]>([]);
  const [tilt, setTilt] = useState(false);
  const [say, region] = useAnnounce();
  const words = useMemo(() => new Lots(seed).shuffle(THINGS.filter((t) => !kids || t.kids)), [seed, kids]);
  const w = words[i % words.length];
  const next = (ok: boolean) => { tap(ok ? 12 : [6, 20, 6]); play(ok ? 'success' : 'tap'); (ok ? setGot : setPassed)((x) => [...x, w.word]); say(ok ? 'Got it' : 'Passed'); setI((x) => x + 1); };
  const latch = useRef(0);
  useEffect(() => {
    if (stage !== 'play' || !tilt) return;
    const on = (e: DeviceOrientationEvent) => { const b = e.beta ?? 90; const now = Date.now(); if (now - latch.current < 1200) return; if (b < 45) { latch.current = now; next(true); } else if (b > 135) { latch.current = now; next(false); } };
    window.addEventListener('deviceorientation', on); return () => window.removeEventListener('deviceorientation', on);
  });
  useEffect(() => {
    if (stage !== 'play') return;
    const on = (e: KeyboardEvent) => { if (e.key === 'ArrowDown' || e.key === 'Enter') next(true); if (e.key === 'ArrowUp' || e.key === ' ') next(false); };
    window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on);
  });
  const help = <p>Hold the phone to your forehead, screen out. Your team acts or describes the word. Tap "Got it" or "Pass" (or tilt down/up if tilting is on; arrow keys also work). Timer follows your game settings.</p>;
  if (stage === 'done') return <GameFrame title="Bible Charades" gam="GAM-056" onExit={onExit}><Podium game="charades" title="Bible Charades" scores={[['', got.length]]} unit="guessed" onRematch={() => { setSeed(newSeed()); setI(0); setGot([]); setPassed([]); setStage('set'); }}
    note={<ul className="cites">{got.map((g) => <li key={g} className="ok">{g}</li>)}{passed.map((g) => <li key={g} className="bad">{g} (passed)</li>)}</ul>} /></GameFrame>;
  if (stage === 'set') return <GameFrame title="Bible Charades" gam="GAM-056" onExit={onExit} help={help}>
    <h2 className="quiz-title">Phone on your forehead. Team, act it out.</h2>
    <label className="row-toggle"><input type="checkbox" checked={kids} onChange={(e) => setKids(e.target.checked)} /> Kids' words only</label>
    <label className="row-toggle"><input type="checkbox" checked={tilt} onChange={(e) => { setTilt(e.target.checked); const D = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> }; D.requestPermission?.().catch(() => setTilt(false)); }} /> Tilt to answer (down = got it, up = pass)</label>
    <p className="res-note left">{s.timer ? `${Math.round(60 * s.timer)} seconds a round.` : 'Timer is off: play until you stop.'}</p>
    <button className="btn-sunset lobby-btn" onClick={() => setStage('play')}>Start</button>
  </GameFrame>;
  return <GameFrame title="Bible Charades" gam="GAM-056" onExit={onExit} help={help}>
    {region}
    <Countdown seconds={60} onEnd={() => setStage('done')} />
    <section className="charade" aria-live="polite"><p className="charade-word">{w.word}</p></section>
    <div className="row2"><button className="btn-ghost lobby-btn" onClick={() => next(false)}><SkipForward size={20} aria-hidden="true" /> Pass</button><button className="btn-sunset lobby-btn" onClick={() => next(true)}><Check size={20} aria-hidden="true" /> Got it</button></div>
    <p className="res-note">{got.length} got · {passed.length} passed</p>
    <button className="btn-ghost lobby-btn" onClick={() => setStage('done')}>End round</button>
  </GameFrame>;
}

// ---------- Bible Pictionary (GAM-057) ----------
export function Pictionary({ onExit }: P) {
  const [players, setPlayers] = useState<string[]>([]);
  const [seed, setSeed] = useState(newSeed);
  const [turn, setTurn] = useState(0);
  const [stage, setStage] = useState<'pass' | 'draw' | 'guess' | 'reveal'>('pass');
  const [by, setBy] = useState<string | null>(null);
  const [words, setWords] = useState(false);
  const [desc, setDesc] = useState('');
  const [pts, setPts] = useState<Record<string, number>>({});
  const list = useMemo(() => new Lots(seed).shuffle(THINGS), [seed]);
  const help = <p>The artist secretly sees a Bible scene and draws it while everyone shouts guesses. Prefer not to draw? Switch to words-only and describe it without saying the words. When someone gets it, tap who: they and the artist both score.</p>;
  if (!players.length) return <GameFrame title="Bible Pictionary" gam="GAM-057" onExit={onExit} help={help}><Players min={2} onStart={setPlayers} /></GameFrame>;
  if (turn >= players.length * 2) return <GameFrame title="Bible Pictionary" gam="GAM-057" onExit={onExit}><Podium game="pictionary" title="Bible Pictionary" scores={asScores(players, pts)} onRematch={() => { setTurn(0); setPts({}); setSeed(newSeed()); setStage('pass'); }} onRevenge={(f) => { setPlayers(startingWith(players, f)); setTurn(0); setPts({}); setSeed(newSeed()); setStage('pass'); }} /></GameFrame>;
  const artist = players[turn % players.length]; const w = list[turn % list.length];
  const settle = (g: string | null) => { if (g) { setPts(award(pts, [g, artist])); play('success'); } setBy(g); setStage('reveal'); };
  const next = () => { setTurn(turn + 1); setStage('pass'); setDesc(''); };
  return <GameFrame title="Bible Pictionary" gam="GAM-057" onExit={onExit} help={help}>
    <ScoreStrip scores={asScores(players, pts)} turn={artist} />
    {stage === 'pass' && <Pass to={artist} note="You're the artist. Only you look at the next screen." onReady={() => setStage('draw')} />}
    {stage === 'draw' && <section className="quiz-q"><p className="kicker">{artist}, draw this</p><h2 className="quiz-title">{w.word}</h2>
      <div className="seg"><button aria-pressed={!words} onClick={() => setWords(false)}><PenLine size={16} aria-hidden="true" /> Draw</button><button aria-pressed={words} onClick={() => setWords(true)}><Type size={16} aria-hidden="true" /> Words only</button></div>
      {words ? <><label className="kicker" htmlFor="desc">Describe it (no names from the answer)</label><textarea id="desc" className="lobby-in said" value={desc} onChange={(e) => setDesc(e.target.value)} /><button className="btn-sunset lobby-btn" onClick={() => setStage('guess')}>Show the room</button></>
        : <Sketch cta="Show the room" onDone={(png) => { setDesc(png); setStage('guess'); }} />}</section>}
    {stage === 'guess' && <section className="quiz-q"><p className="kicker">Everyone guess out loud</p>
      {desc.startsWith('data:image') ? <img className="sketch-img" src={desc} alt={`${artist}'s drawing`} /> : <p className="narr">{desc || `${artist} is describing it out loud.`}</p>}
      <Countdown seconds={90} onEnd={() => {}} label="Guessing" />
      <p className="kicker">Who got it?</p><div className="answers">{players.filter((p) => p !== artist).map((p) => <button key={p} className="answer" onClick={() => settle(p)}>{p}</button>)}<button className="answer" onClick={() => settle(null)}>Nobody. Reveal it.</button></div></section>}
    {stage === 'reveal' && <section className="podium" aria-live="polite"><p className="kicker">{by ? `${by} got it. One each for ${by} and ${artist}.` : 'Nobody got it. Art is subjective.'}</p>
      <Reveal refText={label(w.ref)} quote={w.quote}><b>{w.word}</b></Reveal>
      <button className="btn-sunset lobby-btn" onClick={next}>Next artist</button></section>}
  </GameFrame>;
}

// ---------- Broken Telephone: Parables (GAM-046): draw → describe → draw ----------
type Link = { who: string; kind: 'draw' | 'words'; value: string };
export function Telephone({ onExit }: P) {
  const [players, setPlayers] = useState<string[]>([]);
  const [seed, setSeed] = useState(newSeed);
  const [chain, setChain] = useState<Link[]>([]);
  const [open, setOpen] = useState(false);
  const [words, setWords] = useState(false);
  const [draft, setDraft] = useState('');
  const [shown, setShown] = useState(0);
  const parable = useMemo(() => new Lots(seed).draw(PARABLES), [seed]);
  const help = <p>The first player gets a parable and draws it. The next sees only the drawing and describes it in words. The next draws that description… Then watch the whole chain fall apart. Anyone can describe instead of drawing.</p>;
  if (!players.length) return <GameFrame title="Broken Telephone" gam="GAM-046" onExit={onExit} help={help}><Players min={3} onStart={setPlayers} /></GameFrame>;
  const step = chain.length; const done = step >= players.length; const who = players[step];
  const prev = chain[step - 1];
  const mustDraw = step % 2 === 0;
  const push = (l: Link) => { setChain([...chain, l]); setOpen(false); setDraft(''); setWords(false); tap(); play('send'); };
  return <GameFrame title="Broken Telephone" gam="GAM-046" onExit={onExit} help={help}>
    {!done && !open && <Pass to={who} note="Only you look." onReady={() => setOpen(true)} />}
    {!done && open && <section className="quiz-q"><p className="kicker">{who} · step {step + 1} of {players.length}</p>
      {step === 0 ? <h2 className="quiz-title">Draw: {parable.word}</h2> : prev.kind === 'draw' ? <img className="sketch-img" src={prev.value} alt="The drawing you were passed" /> : <p className="narr">{prev.value}</p>}
      {mustDraw && !words ? <><p className="kicker">{step === 0 ? 'Draw it' : 'Draw what you read'}</p><Sketch cta="Pass it on" onDone={(png) => push({ who, kind: 'draw', value: png })} />
        <button className="btn-ghost lobby-btn" onClick={() => setWords(true)}><Type size={18} aria-hidden="true" /> I'd rather describe</button></>
        : <form className="quiz-q" onSubmit={(e) => { e.preventDefault(); if (draft.trim()) push({ who, kind: 'words', value: draft.trim() }); }}><label className="kicker" htmlFor="tel">{step === 0 ? 'Describe it without naming it' : 'Describe what you see'}</label>
          <textarea id="tel" className="lobby-in said" maxLength={140} value={draft} onChange={(e) => setDraft(e.target.value)} /><button className="btn-sunset lobby-btn" type="submit" disabled={!draft.trim()}>Pass it on</button></form>}</section>}
    {done && <section className="podium" aria-live="polite"><p className="kicker">It started as</p><h2 className="quiz-title">{parable.word}</h2>
      {chain.slice(0, shown).map((l, i) => <div key={i} className="glass chain"><b>{l.who}</b>{l.kind === 'draw' ? <img className="sketch-img" src={l.value} alt={`${l.who}'s drawing`} /> : <p className="narr">{l.value}</p>}</div>)}
      {shown < chain.length ? <button className="btn-sunset lobby-btn" onClick={() => { play('tap'); setShown(shown + 1); }}>Show the next one</button>
        : <><Reveal refText={label(parable.ref)} quote={parable.quote}><b>The real story</b></Reveal><button className="btn-sunset lobby-btn" onClick={() => { setChain([]); setShown(0); setSeed(newSeed()); }}>New parable</button></>}</section>}
  </GameFrame>;
}

// ---------- Spies of Canaan (GAM-050): two teams, one-word clues ----------
export function Spies({ onExit }: P) {
  const [seed, setSeed] = useState(newSeed);
  const g = useMemo(() => spyGrid(seed), [seed]);
  const [open, setOpen] = useState<number[]>([]);
  const [team, setTeam] = useState<Team>(g.first);
  const [peek, setPeek] = useState(false);
  const [clue, setClue] = useState('');
  const [lastBy, setLastBy] = useState<Team | undefined>();
  const [say, region] = useAnnounce();
  useEffect(() => { setTeam(g.first); setOpen([]); setClue(''); setPeek(false); }, [g]); // a new grid starts with its map hidden
  const st = spyStatus(g, open, lastBy);
  const name = (t: Team) => (t === 'gold' ? 'Gold' : 'Violet');
  const reveal = (i: number) => {
    if (open.includes(i) || st.winner) return;
    const r = g.key[i]; setOpen([...open, i]); setLastBy(team); tap(10);
    if (r === team) { play('success'); say(`${g.words[i]}: yours. Keep going.`); }
    else { play('error'); say(r === 'jericho' ? `${g.words[i]} was Jericho. The walls fall on ${name(team)}.` : `${g.words[i]}: ${r === 'camp' ? 'camp' : name(r as Team)}. Turn over.`); if (r !== 'jericho') { setTeam(team === 'gold' ? 'violet' : 'gold'); setClue(''); } }
  };
  const help = <><p>Two teams, Gold and Violet. Each team has a spy who can see the secret map (tap "Spy: see the map", others look away). The spy gives a one-word clue and a number ("Water, 2"). Their team taps words.</p><p>Your colour: keep going. Camp (grey): turn over. The other team's colour: you just helped them. Jericho: the walls fall and you lose (Joshua 6:20).</p><p>First team to find all its words wins. {name(g.first)} goes first with 9 words; the other team has 8.</p></>;
  return <GameFrame title="Spies of Canaan" gam="GAM-050" onExit={onExit} help={help}>
    {region}
    <div className="spy-head"><span className={`spy-team ${team}`}>{st.winner ? `${name(st.winner)} wins` : `${name(team)}'s turn`}</span><span>Gold {st.left.gold} · Violet {st.left.violet}</span></div>
    {!st.winner && <form className="lobby-add" onSubmit={(e) => e.preventDefault()}><label className="sr-only" htmlFor="clue">Clue</label><input id="clue" className="lobby-in" maxLength={24} placeholder="Spy's clue, e.g. Water 2" value={clue} onChange={(e) => setClue(e.target.value)} /></form>}
    <div className="spy-grid" role="grid" aria-label="Word grid">{g.words.map((w, i) => { const isOpen = open.includes(i) || !!st.winner; const r = g.key[i];
      return <button key={w} className={`spy-card ${isOpen || peek ? r : ''} ${isOpen ? 'open' : ''}`} aria-label={`${w}${isOpen || peek ? `, ${r}` : ''}`} disabled={isOpen} onClick={() => reveal(i)}>{w}{(isOpen || peek) && <small aria-hidden="true">{r === 'jericho' ? 'Jericho' : r === 'camp' ? 'camp' : name(r as Team)}</small>}</button>; })}</div>
    {!st.winner && <div className="row2"><button className="btn-ghost" aria-pressed={peek} onClick={() => setPeek(!peek)}>{peek ? <><EyeOff size={18} aria-hidden="true" /> Hide map</> : <><Eye size={18} aria-hidden="true" /> Spy: see the map</>}</button>
      <button className="btn-sunset" onClick={() => { setTeam(team === 'gold' ? 'violet' : 'gold'); setClue(''); setPeek(false); }}>End turn</button></div>}
    {st.winner && <><p className="narr">{st.jericho ? 'The walls came down. Ouch.' : `${name(st.winner)} found every word. The land is scouted.`}</p><button className="btn-sunset lobby-btn" onClick={() => { setSeed(newSeed()); setLastBy(undefined); }}>New grid</button></>}
  </GameFrame>;
}
