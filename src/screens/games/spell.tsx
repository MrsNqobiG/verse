// Spell or Sink (user request, 20 Dec 2026). Peter steps out on the water (Matthew 14:29); every wrong
// letter sinks him a step; sink all the way and Jesus catches him (Matthew 14:31). Solo, or pass the phone.
// Every key is a button (ACC-006), no timer (ACC-007), the scene stays still under reduced motion.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Lightbulb } from 'lucide-react';
import { GameFrame, Players, Podium, Reveal, ScoreStrip, Kicker, useAnnounce, reduced, type Score } from './kit';
import { notify, tap } from '../../ui/kit';
import { play } from '../../lib/sound';
import { newSeed } from '../../lib/games/lots';
import { STEPS, SOLVE_BONUS, hintOf, isLetter, letterPoints, spellRound, spellState } from '../../lib/games/spell';
import { WATER } from '../../lib/games/content/spell';

const ROUNDS = 5;
const ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];

function Sea({ misses, caught }: { misses: number; caught: boolean }) {
  const depth = caught ? 0 : misses;
  const y = 18 + depth * 9;
  const still = reduced();
  return <svg className="sea" viewBox="0 0 320 170" role="img" aria-label={caught ? 'Peter went under, and Jesus caught him' : misses === 0 ? 'Peter is standing on the water' : `Peter has sunk ${misses} of ${STEPS} steps`}>
    <defs>
      <radialGradient id="neb1" cx="30%" cy="30%" r="55%"><stop offset="0" stopColor="#7A4D9F" stopOpacity=".7" /><stop offset=".6" stopColor="#4B2E83" stopOpacity=".35" /><stop offset="1" stopColor="#4B2E83" stopOpacity="0" /></radialGradient>
      <radialGradient id="neb2" cx="62%" cy="22%" r="40%"><stop offset="0" stopColor="#0B1B3F" stopOpacity=".9" /><stop offset="1" stopColor="#0B1B3F" stopOpacity="0" /></radialGradient>
      <radialGradient id="moon" cx="78%" cy="18%" r="45%"><stop offset="0" stopColor="#F7B267" stopOpacity=".55" /><stop offset="1" stopColor="#F7B267" stopOpacity="0" /></radialGradient>
      <linearGradient id="deep" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0B1B3F" /><stop offset="1" stopColor="#050A1A" /></linearGradient>
    </defs>
    <rect width="320" height="170" fill="#050A1A" />
    <rect width="320" height="170" fill="url(#neb2)" />
    <rect width="320" height="170" fill="url(#neb1)" />
    <ellipse cx="96" cy="46" rx="70" ry="14" transform="rotate(-14 96 46)" fill="#E6E8FF" opacity=".08" />
    <rect width="320" height="170" fill="url(#moon)" />
    {[[22, 18], [60, 40], [104, 14], [148, 34], [196, 12], [232, 44], [290, 70], [40, 74], [126, 66], [270, 26]].map(([x, yy], i) => <circle key={i} cx={x} cy={yy} r={i % 3 ? 1 : 1.6} fill="#E6E8FF" opacity={i % 2 ? 0.6 : 0.9} />)}
    <circle cx="250" cy="34" r="11" fill="#F7B267" opacity=".9" />
    <g className={still ? 'peter still' : 'peter'} style={{ transform: `translateY(${y}px)` }}>
      <circle cx="160" cy="44" r="8" fill="#E6E8FF" />
      <path d="M150 56 q10 -6 20 0 l4 34 h-28 z" fill="#E6E8FF" />
      <path d={depth >= 4 ? 'M150 60 l-14 -22 M170 60 l14 -22' : 'M150 60 l-14 14 M170 60 l14 14'} stroke="#E6E8FF" strokeWidth="5" strokeLinecap="round" fill="none" />
    </g>
    {caught && <path d="M300 0 C 250 40 200 50 176 66" stroke="#F7B267" strokeWidth="6" strokeLinecap="round" fill="none" opacity=".95" />}
    <path className={still ? '' : 'wave'} d="M0 104 q20 -8 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 v66 h-320 z" fill="url(#deep)" />
    <path d="M0 104 q20 -8 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0" stroke="#7A4D9F" strokeWidth="2" fill="none" opacity=".8" />
    <g aria-hidden="true">{Array.from({ length: STEPS }, (_, i) => <rect key={i} x={20 + i * 16} y="150" width="12" height="6" rx="3" fill={i < misses ? '#7A4D9F' : '#F7B267'} />)}</g>
  </svg>;
}

type Turn = { guessed: string[]; extra: number; hinted: boolean };
const fresh = (): Turn => ({ guessed: [], extra: 0, hinted: false });

export function SpellOrSink({ onExit }: { onExit: () => void }) {
  const [players, setPlayers] = useState<string[] | null>(null);
  const [seed, setSeed] = useState(newSeed);
  const words = useMemo(() => spellRound(seed, false, ROUNDS), [seed]);
  const [round, setRound] = useState(0);
  const [t, setT] = useState<Turn>(fresh);
  const [who, setWho] = useState(0);
  const [pts, setPts] = useState<Record<string, number>>({});
  const [whole, setWhole] = useState('');
  const [say, region] = useAnnounce();
  const nextBtn = useRef<HTMLButtonElement>(null);
  const solo = players?.length === 1;
  const w = words[round];
  const st = spellState(w.answer, t.guessed, t.extra);
  const over = st.solved || st.sunk;
  useEffect(() => { if (over) nextBtn.current?.focus({ preventScroll: true }); }, [over]);
  const name = players?.[who] ?? '';
  const add = (n: string, p: number) => setPts((x) => ({ ...x, [n]: (x[n] ?? 0) + p }));
  const nextPlayer = () => players && players.length > 1 && setWho((who + 1) % players.length);

  const finish = (solved: boolean) => {
    if (solved) {
      play('achievement'); tap([10, 40, 20]);
      add(name, solo ? STEPS - spellState(w.answer, t.guessed, t.extra).misses : SOLVE_BONUS);
      say(`${solo ? 'Spelled it' : `${name} spelled it`}: ${w.answer}.`);
    } else { play('error'); say(`Peter sank, and Jesus caught him. The word was ${w.answer}.`); }
  };
  const guess = (g: string) => {
    if (over || !players) return;
    if (t.guessed.includes(g)) { notify(`${g} is already up there.`); return; }
    tap(6);
    const next = { ...t, guessed: [...t.guessed, g] }; setT(next);
    const s = spellState(w.answer, next.guessed, next.extra);
    if (g.length === 1 && w.answer.includes(g)) {
      if (!solo) add(name, letterPoints(w.answer, g));
      if (s.solved) finish(true); else { play('tap'); say(`${g}: yes, ${letterPoints(w.answer, g)}.`); }
    } else if (s.solved) finish(true);
    else {
      if (s.sunk) finish(false); else { play('tap'); say(`${g.length > 1 ? `Not ${g}` : `No ${g}`}. Peter sinks a step. ${STEPS - s.misses} left.`); }
      nextPlayer();
    }
  };
  const hint = () => { if (over || t.hinted) return; const n = { ...t, hinted: true, extra: t.extra + 1 }; setT(n); if (spellState(w.answer, n.guessed, n.extra).sunk) finish(false); else say('Hint shown. That cost a step.'); };
  const go = () => { setRound(round + 1); setT(fresh()); setWhole(''); nextPlayer(); };
  const again = () => { setSeed(newSeed()); setRound(0); setT(fresh()); setPts({}); setWho(0); };

  useEffect(() => {
    const on = (e: KeyboardEvent) => { if (e.metaKey || e.ctrlKey || (e.target as HTMLElement).tagName === 'INPUT') return; if (/^[a-z]$/i.test(e.key)) guess(e.key.toUpperCase()); };
    window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on);
  });

  const help = <><p>Peter has stepped out of the boat. Spell the Bible word before he sinks.</p><ul><li>A wrong letter sinks him one step. Six steps and he's under.</li><li>Guess the whole word any time. Wrong costs two steps.</li><li>The hint shows the verse with the word blanked. It costs a step.</li><li>Playing together: a right letter scores a point for each tile and you go again. A wrong one passes the phone. Finish the word for {SOLVE_BONUS} more.</li></ul><p>Nobody drowns. Jesus catches him every time.</p></>;
  const frame = (body: React.ReactNode) => <GameFrame title="Spell or Sink" gam="Spell or Sink" onExit={onExit} help={help}>{region}{body}</GameFrame>;

  if (!players) return frame(<Players min={2} max={8} solo="Play on my own" onStart={setPlayers} intro={<Kicker>Five words. Keep Peter above the water.</Kicker>} />);
  if (round >= ROUNDS) {
    const scores: Score[] = players.map((p) => [p || 'You', pts[p] ?? 0]);
    return frame(<Podium game="spell" title="Spell or Sink" scores={scores} onRematch={again} unit="pts" note={<p className="muted">{solo ? 'A point for every step Peter had left.' : 'A point a tile, and three for finishing a word.'}</p>} />);
  }
  const used = new Set(t.guessed);
  return frame(<section className="spell">
    {!solo && <ScoreStrip scores={players.map((p) => [p, pts[p] ?? 0])} turn={name} />}
    <Kicker>Word {round + 1} of {ROUNDS} · {w.answer.includes(' ') ? `${w.answer.split(' ').length} words` : `${w.answer.length} letters`} · {w.ref.replace(/^Psalms/, 'Psalm')}</Kicker>
    <Sea misses={st.misses} caught={st.sunk} />
    <p className="spell-word" aria-label={over ? w.answer : `${st.shown.replace(/_/g, ' blank ').replace(/\s+/g, ' ')}`}>{(over ? w.answer : st.shown).split(' ').map((word, i) => <span key={i} className="sl-word">{[...word].map((c, j) => <span key={j} className={isLetter(c) || c === '_' ? 'sl-tile' : 'sl-punct'}>{c === '_' ? '' : c}</span>)}</span>)}</p>
    {t.hinted && !over && <p className="spell-hint">“{hintOf(w)}”</p>}
    {!over && <>
      {!solo && <p className="turn-line" aria-live="polite"><b>{name}</b>, your letter.</p>}
      <div className="vkeys">{ROWS.map((row) => <div key={row} className="vkrow">{[...row].map((c) => {
        const mark = used.has(c) ? (w.answer.includes(c) ? 'hit' : 'miss') : '';
        return <button key={c} className={`vkey ${mark}`} disabled={used.has(c)} aria-label={`${c}${mark ? (mark === 'hit' ? ', in the word' : ', not in the word') : ''}`} onClick={() => guess(c)}>{c}</button>;
      })}</div>)}</div>
      <form className="spell-whole" onSubmit={(e) => { e.preventDefault(); const g = whole.trim().toUpperCase().replace(/\s+/g, ' '); if (g) { guess(g); setWhole(''); } }}>
        <label className="sr-only" htmlFor="whole">Guess the whole word</label>
        <input id="whole" className="lobby-in" value={whole} placeholder="Know it? Spell it all" autoComplete="off" autoCapitalize="characters" onChange={(e) => setWhole(e.target.value)} />
        <button className="chip" type="submit">Guess</button>
        <button className="round" type="button" onClick={hint} disabled={t.hinted} aria-label="Show the verse as a hint, costs a step"><Lightbulb size={20} /></button>
      </form>
    </>}
    {over && <>
      <Reveal refText={(st.sunk ? WATER.caught : w).ref} quote={(st.sunk ? WATER.caught : w).quote}>
        <p className="big-prompt">{st.sunk ? 'Lord, save me! And he did.' : solo ? `Spelled. ${STEPS - st.misses} steps to spare.` : `${name} spelled it.`}</p>
      </Reveal>
      {st.sunk && <Reveal refText={w.ref} quote={w.quote}><p className="muted">The word was <b>{w.answer}</b>.</p></Reveal>}
      <button ref={nextBtn} className="btn-sunset lobby-btn" onClick={go}>{round + 1 >= ROUNDS ? 'See the scores' : 'Next word'}</button>
    </>}
  </section>);
}
