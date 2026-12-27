// Party games on one phone, passed around (GAM-042 to GAM-045, GAM-047, GAM-052 to GAM-054, GAM-058, GAM-059).
// Secret answers happen behind a "pass the phone" screen. Write-ins only exist here, in the room, never online.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Flame, Heart, MessageCircle, SkipForward, Users } from 'lucide-react';
import { Countdown, GameFrame, Pass, Players, Podium, Reveal, ScoreStrip, StoryTime, useAdults, useNight, useSettings, type Score } from './kit';
import { notify, tap } from '../../ui/kit';
import { play } from '../../lib/sound';
import { Lots, newSeed } from '../../lib/games/lots';
import { recordGame } from '../../lib/games/records';
import { NHIE, MOST_LIKELY, ANNOUNCE, FLOCK, SPECTRA, CONNECT, EDITIONS, PLACES, BLESSING_STARTERS, TALE_STARTERS } from '../../lib/games/content/party';
import { BLUFFS } from '../../lib/games/content/facts';
import { burnLamps, lampWinner, flock, spectrumPoints, tally, stranger, twoTruths, bluffScores, award, addRound, campPoints, isTruth, startingWith, type CampEnd } from '../../lib/games/party';

type P = { onExit: () => void };
const label = (ref: string) => ref.replace(/^Psalms (\d+)/, 'Psalm $1');
const asScores = (players: string[], s: Record<string, number>): Score[] => players.map((p) => [p, s[p] ?? 0]);

/** Collect one secret input from each player in turn. */
function Secret<T>({ players, ask, onDone, note }: { players: string[]; ask: (who: string, give: (v: T) => void) => ReactNode; onDone: (all: Record<string, T>) => void; note?: string }) {
  const [i, setI] = useState(0);
  const [open, setOpen] = useState(false);
  const [got, setGot] = useState<Record<string, T>>({});
  const who = players[i];
  if (!open) return <Pass to={who} note={note} onReady={() => setOpen(true)} />;
  return <>{ask(who, (v) => { tap(8); play('tap'); const g = { ...got, [who]: v }; setGot(g); setOpen(false); if (i + 1 >= players.length) onDone(g); else setI(i + 1); })}</>;
}

// ---------- Never Have I Ever (GAM-042, A.10) ----------
export function NeverHaveI({ onExit }: P) {
  const night = useNight();
  const [s] = useSettings();
  const adults = useAdults();
  const [players, setPlayers] = useState<string[]>([]);
  const [deck, setDeck] = useState('');
  const [anon, setAnon] = useState(false);
  const [seed, setSeed] = useState(newSeed);
  const [round, setRound] = useState(0);
  const [lamps, setLamps] = useState<Record<string, number>>({});
  const [stage, setStage] = useState<'card' | 'secret' | 'reveal' | 'story' | 'end'>('card');
  // In anonymous mode only the number is kept: no name is ever stored, so no later switch can show one (GAM-006).
  const [have, setHave] = useState<string[]>([]);
  const [haveN, setHaveN] = useState(0);
  const [shownAnon, setShownAnon] = useState(false);
  const [winners, setWinners] = useState<string[]>([]);
  const [haves, setHaves] = useState(0);
  // Taking back "Everyone here is 18+" ends a deep-deck game there and then (GAM-006): nothing from it is kept.
  useEffect(() => {
    if (adults || !NHIE.find((x) => x.id === deck)?.deep) return;
    setDeck(''); setRound(0); setStage('card'); setHave([]); setHaveN(0); setWinners([]); setHaves(0); setLamps(Object.fromEntries(players.map((x) => [x, 5])));
  }, [adults, deck]);
  const d = NHIE.find((x) => x.id === deck && (!x.deep || adults));
  const cards = useMemo(() => (d ? new Lots(seed).shuffle(d.cards) : []), [d, seed]);
  const help = <><p>A prompt appears. Everyone secretly taps "I have" or "Never", then all are revealed at once.</p><p>Everyone starts with five lamps of oil (Matthew 25). Each "I have" burns one. Last lamp burning wins.</p><p>Anonymous mode only ever says how many: no names, no lamps and no winner, because a lamp going out would tell on you.</p><p>Anyone who tapped "I have" can tell the story, if they want to. Nobody has to.</p></>;
  if (!players.length) return <GameFrame title="Never Have I Ever" gam="GAM-042" onExit={onExit} help={help}><Players min={2} onStart={(n) => { setPlayers(n); setLamps(Object.fromEntries(n.map((x) => [x, 5]))); }} intro={<h2 className="quiz-title">Stories, not confessions.</h2>} /></GameFrame>;
  const anonToggle = <label className="row-toggle"><input type="checkbox" checked={anon} onChange={(e) => setAnon(e.target.checked)} /> Anonymous reveal ("4 of 6 have…")</label>;
  if (!d) return <GameFrame title="Never Have I Ever" gam="GAM-042" onExit={onExit} help={help}>
    <h2 className="quiz-title">Pick a deck</h2>
    <div className="answers">{NHIE.filter((x) => !x.deep || adults).map((x) => <button key={x.id} className="answer" onClick={() => { tap(); setDeck(x.id); setRound(0); setHaves(0); setStage('card'); if (x.deep) setAnon(true); }}><b>{x.name}</b>{x.deep ? ' · deep, anonymous by default' : ''}</button>)}</div>
    {!adults && <p className="res-note left">The Faith Journey deck is for adults. Turn on "Everyone here is 18+" in game settings to see it.</p>}
    {anonToggle}
  </GameFrame>;
  const card = cards[round % cards.length];
  const reset = () => { setRound(0); setSeed(newSeed()); setLamps(Object.fromEntries(players.map((x) => [x, 5]))); setStage('card'); setWinners([]); setHaves(0); };
  const finish = () => { if (anon) recordGame('nhie', []); setStage('end'); };
  if (stage === 'end' && anon) return <GameFrame title="Never Have I Ever" gam="GAM-042" onExit={onExit} help={help}><section className="podium" aria-live="polite"><p className="kicker">Done</p>
    <h2 className="res-name sm">What's said here stays here</h2><p className="narr">{round + 1} card{round ? 's' : ''}, {haves} "I have"{haves === 1 ? '' : 's'} between you, and nobody's name on any of them.</p>
    {night && <p className="res-note">No names, so no points tonight either.</p>}
    <button className="btn-sunset lobby-btn" onClick={night ? night.onDone : reset}>{night ? 'On with the night' : 'Again'}</button></section></GameFrame>;
  if (stage === 'end') return <GameFrame title="Never Have I Ever" gam="GAM-042" onExit={onExit}><Podium game="nhie" title="Never Have I Ever" scores={asScores(players, lamps)} unit="lamps" onRematch={reset} winners={winners.length ? winners : undefined} note={winners.length > 0 && <p className="narr">{winners.join(' and ')} kept the lamp burning. Matthew 25:4 energy.</p>} /></GameFrame>;
  return <GameFrame title="Never Have I Ever" gam="GAM-042" onExit={onExit} help={help}>
    {!anon && <ScoreStrip scores={asScores(players, lamps)} />}
    {stage === 'story' && <StoryTime seed={round} onDone={() => { setRound(round + 1); setStage('card'); }} />}
    {stage === 'card' && <section className="glass story"><p className="kicker">{d.name} · card {round + 1}</p><h2 className="big-prompt">Never have I ever {card}.</h2>
      <button className="btn-sunset lobby-btn" onClick={() => { tap(); setStage('secret'); }}>Everyone answer in secret</button>
      <button className="btn-ghost lobby-btn" onClick={() => setRound(round + 1)}><SkipForward size={18} aria-hidden="true" /> Skip this card</button>{round === 0 && anonToggle}</section>}
    {stage === 'secret' && <Secret<boolean> players={players} ask={(who, give) => <section className="quiz-q"><p className="kicker">{who}, in secret</p><h2 className="big-prompt">Never have I ever {card}.</h2>
      <div className="row2"><button className="btn-sunset lobby-btn" onClick={() => give(true)}>I have</button><button className="btn-ghost lobby-btn" onClick={() => give(false)}>Never</button></div></section>}
      onDone={(all) => { const h = players.filter((p) => all[p]); setHaveN(h.length); setShownAnon(anon); setHave(anon ? [] : h); setHaves(haves + h.length); if (anon) { play('success'); setStage('reveal'); return; } const after = burnLamps(lamps, h); const w = lampWinner(lamps, after); setLamps(after); play('success'); if (w) { setWinners(w); setStage('end'); } else setStage('reveal'); }} />}
    {stage === 'reveal' && <section className="podium" aria-live="polite"><p className="kicker">The reveal</p>
      <h2 className="quiz-title">{shownAnon ? `${haveN} of ${players.length} have.` : have.length ? `${have.join(', ')} ${have.length === 1 ? 'has' : 'have'}.` : 'Nobody has. Saints, all of you.'}</h2>
      {haveN > 0 && <p className="res-note">Story moment: {shownAnon ? 'anyone who has' : have.join(' or ')} can take 60 seconds to tell it. Totally optional.</p>}
      <button className="btn-sunset lobby-btn" onClick={() => { const next = round + 1; if (s.story && next % 4 === 0) setStage('story'); else { setRound(next); setStage('card'); } }}>Next card</button>
      <button className="btn-ghost lobby-btn" onClick={finish}>End game</button></section>}
  </GameFrame>;
}

// ---------- Two Truths and a Lie: Obscure Bible Facts (GAM-043, A.11) ----------
export function TwoTruths({ onExit }: P) {
  const [mode, setMode] = useState<'' | 'spot' | 'bluff'>(useNight() ? 'bluff' : ''); // a Game Night needs everyone playing
  const [seed, setSeed] = useState(newSeed);
  const [picked, setPicked] = useState(-1);
  const [score, setScore] = useState(0);
  const [n, setN] = useState(0);
  const st = useMemo(() => twoTruths(seed), [seed]);
  const help = <><p><b>Spot the lie:</b> two real Bible facts and one popular myth. Find the myth. Every fact shows its verse.</p><p><b>Bluff Mode:</b> a real fact with a blank. Everyone writes a convincing fake; then everyone picks the real one. 2 points for the truth, 1 for each person your fake fooled.</p></>;
  if (!mode) return <GameFrame title="Two Truths and a Lie" gam="GAM-043" onExit={onExit} help={help}><h2 className="quiz-title">How are we playing?</h2>
    <div className="answers"><button className="answer" onClick={() => setMode('spot')}><b>Spot the lie</b> · solo or the whole room on one screen</button><button className="answer" onClick={() => setMode('bluff')}><b>Bluff Mode</b> · 3+ players, pass the phone</button></div></GameFrame>;
  if (mode === 'bluff') return <Bluff onExit={onExit} help={help} />;
  if (n >= 6) return <GameFrame title="Two Truths and a Lie" gam="GAM-043" onExit={onExit}><Podium game="two-truths" title="Two Truths and a Lie" scores={[['', score]]} unit="of 6" onRematch={() => { setN(0); setScore(0); setSeed(newSeed()); setPicked(-1); }} /></GameFrame>;
  return <GameFrame title="Two Truths and a Lie" gam="GAM-043" onExit={onExit} help={help}>
    <p className="kicker">Round {n + 1} of 6 · which one is the lie?</p>
    <div className="answers">{st.map((x, i) => <button key={i} className={`answer ${picked >= 0 ? (x.truth ? 'right' : 'wrong') : ''}`} aria-pressed={picked === i} disabled={picked >= 0 && picked !== i} onClick={() => { if (picked >= 0) return; setPicked(i); const ok = !x.truth; if (ok) setScore(score + 1); play(ok ? 'success' : 'error'); }}>{x.text}</button>)}</div>
    {picked >= 0 && <>{st.map((x, i) => x.truth ? <Reveal key={i} refText={label(x.cite!.ref)} quote={x.cite!.quote}><b>True</b></Reveal>
      : <div key={i} className="verse-reveal"><b className="bad">The lie</b><p className="res-body">{x.fix}</p>{x.cite && <blockquote>"{x.cite.quote}" ({label(x.cite.ref)})</blockquote>}</div>)}
      <button className="btn-sunset lobby-btn" onClick={() => { setPicked(-1); setN(n + 1); setSeed(newSeed()); }}>Next</button></>}
  </GameFrame>;
}

function Bluff({ onExit, help }: P & { help: ReactNode }) {
  const [players, setPlayers] = useState<string[]>([]);
  const [seed, setSeed] = useState(newSeed);
  const [round, setRound] = useState(0);
  const [stage, setStage] = useState<'write' | 'pick' | 'reveal'>('write');
  const [fakes, setFakes] = useState<Record<string, string>>({});
  const [picks, setPicks] = useState<Record<string, string>>({});
  const [total, setTotal] = useState<Record<string, number>>({});
  const [draft, setDraft] = useState('');
  const b = useMemo(() => new Lots(seed).shuffle(BLUFFS), [seed])[round % BLUFFS.length];
  const options = useMemo(() => new Lots(seed + round).shuffle([...new Set([b.answer, ...Object.values(fakes)].map((x) => x.trim().toLowerCase()))]), [fakes, b, seed, round]);
  if (!players.length) return <GameFrame title="Bluff Mode" gam="GAM-043" onExit={onExit} help={help}><Players min={3} onStart={setPlayers} /></GameFrame>;
  if (round >= 5) return <GameFrame title="Bluff Mode" gam="GAM-043" onExit={onExit}><Podium game="bluff" title="Bluff Mode" scores={asScores(players, total)} onRematch={() => { setRound(0); setTotal({}); setSeed(newSeed()); setStage('write'); }} /></GameFrame>;
  return <GameFrame title="Bluff Mode" gam="GAM-043" onExit={onExit} help={help}>
    <ScoreStrip scores={asScores(players, total)} />
    <p className="kicker">Round {round + 1} of 5</p><h2 className="big-prompt">{b.text}</h2>
    {stage === 'write' && <Secret<string> players={players} note="Write a fake answer. Make it convincing." ask={(who, give) => <form className="quiz-q" onSubmit={(e) => { e.preventDefault(); if (isTruth(draft, b.answer)) { notify('Too close to the truth. Write something sneakier.'); return; } if (draft.trim()) { give(draft.trim().slice(0, 40)); setDraft(''); } }}>
      <label className="kicker" htmlFor="fake">{who}, your fake answer</label><input id="fake" className="lobby-in" value={draft} maxLength={40} autoComplete="off" onChange={(e) => setDraft(e.target.value)} />
      <button className="btn-sunset lobby-btn" type="submit" disabled={!draft.trim()}>Lock it in</button></form>} onDone={(all) => { setFakes(all); setStage('pick'); }} />}
    {stage === 'pick' && <Secret<string> players={players} note="Find the real answer." ask={(who, give) => <section className="quiz-q"><p className="kicker">{who}: which is real?</p>
      <div className="answers">{options.filter((o) => o !== fakes[who]?.toLowerCase()).map((o) => <button key={o} className="answer" onClick={() => give(o)}>{o}</button>)}</div></section>}
      onDone={(all) => { setPicks(all); setTotal(addRound(total, bluffScores(all, fakes, b.answer), players)); setStage('reveal'); }} />}
    {stage === 'reveal' && <section className="podium" aria-live="polite">
      <Reveal refText={label(b.ref)} quote={b.quote}><b>It's "{b.answer}".</b></Reveal>
      <ul className="cites">{players.map((p) => <li key={p}><b>{p}</b> picked "{picks[p]}"{fakes[p] ? `, wrote "${fakes[p]}"` : ''}</li>)}</ul>
      <button className="btn-sunset lobby-btn" onClick={() => { setRound(round + 1); setFakes({}); setPicks({}); setStage('write'); }}>Next</button></section>}
  </GameFrame>;
}

// ---------- Most Likely To: Church Edition (GAM-044) ----------
export function MostLikely({ onExit }: P) {
  const [players, setPlayers] = useState<string[]>([]);
  const [seed, setSeed] = useState(newSeed);
  const [i, setI] = useState(0);
  const [stage, setStage] = useState<'prompt' | 'vote' | 'reveal'>('prompt');
  const [res, setRes] = useState<[string, number][]>([]);
  const [crowns, setCrowns] = useState<Record<string, number>>({});
  const prompts = useMemo(() => new Lots(seed).shuffle(MOST_LIKELY), [seed]);
  const help = <p>Read the prompt, then everyone secretly votes for who's most likely to. Affectionate only: it's a compliment game in disguise.</p>;
  if (!players.length) return <GameFrame title="Most Likely To" gam="GAM-044" onExit={onExit} help={help}><Players min={3} onStart={setPlayers} /></GameFrame>;
  if (i >= 8) return <GameFrame title="Most Likely To" gam="GAM-044" onExit={onExit}><Podium game="most-likely" title="Most Likely To" scores={asScores(players, crowns)} unit="votes" onRematch={() => { setI(0); setCrowns({}); setSeed(newSeed()); setStage('prompt'); }} /></GameFrame>;
  const p = prompts[i];
  return <GameFrame title="Most Likely To" gam="GAM-044" onExit={onExit} help={help}>
    <p className="kicker">{i + 1} of 8</p><h2 className="big-prompt">Who's most likely to {p}?</h2>
    {stage === 'prompt' && <button className="btn-sunset lobby-btn" onClick={() => setStage('vote')}>Vote in secret</button>}
    {stage === 'vote' && <Secret<string> players={players} ask={(who, give) => <section className="quiz-q"><p className="kicker">{who}, your vote</p><div className="answers">{players.map((x) => <button key={x} className="answer" onClick={() => give(x)}>{x}{x === who ? ' (yes, you can)' : ''}</button>)}</div></section>}
      onDone={(all) => { const t = tally(Object.values(all)); setRes(t); setCrowns(addRound(crowns, t, players)); play('success'); setStage('reveal'); }} />}
    {stage === 'reveal' && <section className="podium" aria-live="polite"><h2 className="res-name sm">{res[0]?.[0]}</h2><ol className="score-list">{res.map(([n, v]) => <li key={n}><span>{n}</span><b>{v}</b></li>)}</ol>
      <p className="res-note">{res[0]?.[0]}, defend yourself. Or accept it graciously.</p>
      <button className="btn-sunset lobby-btn" onClick={() => { setI(i + 1); setStage('prompt'); }}>Next</button></section>}
  </GameFrame>;
}

// ---------- Testimony or Tall Tale (GAM-045) ----------
export function TallTale({ onExit }: P) {
  const [players, setPlayers] = useState<string[]>([]);
  const [teller, setTeller] = useState(0);
  const [stage, setStage] = useState<'pass' | 'write' | 'tell' | 'guess' | 'reveal'>('pass');
  const [lines, setLines] = useState(['', '', '']);
  const [fake, setFake] = useState(-1);
  const [guesses, setGuesses] = useState<Record<string, number>>({});
  const [pts, setPts] = useState<Record<string, number>>({});
  const help = <p>The storyteller writes three one-line stories from their life: two true testimonies and one tall tale. They tell all three, then everyone guesses the made-up one. 1 point per right guess; the storyteller gets 1 for each person fooled.</p>;
  if (!players.length) return <GameFrame title="Testimony or Tall Tale" gam="GAM-045" onExit={onExit} help={help}><Players min={3} onStart={setPlayers} /></GameFrame>;
  if (teller >= players.length) return <GameFrame title="Testimony or Tall Tale" gam="GAM-045" onExit={onExit}><Podium game="tall-tale" title="Testimony or Tall Tale" scores={asScores(players, pts)} onRematch={() => { setTeller(0); setPts({}); setStage('pass'); }} onRevenge={(f) => { setPlayers(startingWith(players, f)); setTeller(0); setPts({}); setStage('pass'); }} /></GameFrame>;
  const who = players[teller]; const others = players.filter((p) => p !== who);
  return <GameFrame title="Testimony or Tall Tale" gam="GAM-045" onExit={onExit} help={help}>
    <ScoreStrip scores={asScores(players, pts)} turn={who} />
    {stage === 'pass' && <Pass to={who} note="You're the storyteller. Only you should see the next screen." onReady={() => setStage('write')} />}
    {stage === 'write' && <section className="quiz-q"><p className="kicker">{who}: two true, one tall tale</p><p className="res-note left">Ideas: {TALE_STARTERS.slice(teller % 3, teller % 3 + 3).join(' · ')}</p>
      {lines.map((l, i) => <div key={i} className="tale-line"><label className="sr-only" htmlFor={`tl${i}`}>Story {i + 1}</label><input id={`tl${i}`} className="lobby-in" maxLength={80} value={l} placeholder={`Story ${i + 1}, in one line`} onChange={(e) => setLines(lines.map((x, j) => (j === i ? e.target.value : x)))} />
        <button className="chip" aria-pressed={fake === i} onClick={() => setFake(i)}>{fake === i ? 'Tall tale' : 'Mark as tall tale'}</button></div>)}
      <button className="btn-sunset lobby-btn" disabled={lines.some((l) => !l.trim()) || fake < 0} onClick={() => setStage('tell')}>Ready to tell</button></section>}
    {stage === 'tell' && <section className="quiz-q"><p className="kicker">{who}, tell all three</p><ol className="score-list">{lines.map((l, i) => <li key={i}><span>{l}</span></li>)}</ol>
      <button className="btn-sunset lobby-btn" onClick={() => setStage('guess')}>Everyone guess</button></section>}
    {stage === 'guess' && <Secret<number> players={others} ask={(g, give) => <section className="quiz-q"><p className="kicker">{g}: which is the tall tale?</p><div className="answers">{lines.map((l, i) => <button key={i} className="answer" onClick={() => give(i)}>{l}</button>)}</div></section>}
      onDone={(all) => { setGuesses(all); const right = others.filter((o) => all[o] === fake); const fooled = others.length - right.length; setPts(award(award(pts, right), [who], fooled)); play('success'); setStage('reveal'); }} />}
    {stage === 'reveal' && <section className="podium" aria-live="polite"><p className="kicker">The tall tale was</p><h2 className="quiz-title">{lines[fake]}</h2>
      <ul className="cites">{others.map((o) => <li key={o}><b>{o}</b> {guesses[o] === fake ? 'saw through it' : 'was fooled'}</li>)}</ul>
      <button className="btn-sunset lobby-btn" onClick={() => { setTeller(teller + 1); setLines(['', '', '']); setFake(-1); setStage('pass'); }}>Next storyteller</button></section>}
  </GameFrame>;
}

// ---------- Church Announcements Improv (GAM-047) ----------
export function Announcements({ onExit }: P) {
  const [players, setPlayers] = useState<string[]>([]);
  const [seed, setSeed] = useState(newSeed);
  const [round, setRound] = useState(0);
  const [stage, setStage] = useState<'scene' | 'write' | 'read' | 'vote' | 'reveal'>('scene');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [res, setRes] = useState<[string, number][]>([]);
  const [pts, setPts] = useState<Record<string, number>>({});
  const [draft, setDraft] = useState('');
  const scenes = useMemo(() => new Lots(seed).shuffle(ANNOUNCE), [seed]);
  const help = <p>A situation appears. Everyone secretly writes the church notice for it. Read them out in your best announcements voice, then vote for the best (not your own).</p>;
  if (!players.length) return <GameFrame title="Announcements Improv" gam="GAM-047" onExit={onExit} help={help}><Players min={3} onStart={setPlayers} /></GameFrame>;
  if (round >= 4) return <GameFrame title="Announcements Improv" gam="GAM-047" onExit={onExit}><Podium game="announce" title="Announcements Improv" scores={asScores(players, pts)} unit="votes" onRematch={() => { setRound(0); setPts({}); setSeed(newSeed()); setStage('scene'); }} /></GameFrame>;
  const order = new Lots(seed + round).shuffle(Object.keys(notes));
  return <GameFrame title="Announcements Improv" gam="GAM-047" onExit={onExit} help={help}>
    <ScoreStrip scores={asScores(players, pts)} />
    <p className="kicker">Round {round + 1} of 4 · the situation</p><h2 className="big-prompt">{scenes[round]}</h2>
    {stage === 'scene' && <button className="btn-sunset lobby-btn" onClick={() => setStage('write')}>Write your notices</button>}
    {stage === 'write' && <Secret<string> players={players} ask={(who, give) => <form className="quiz-q" onSubmit={(e) => { e.preventDefault(); if (draft.trim()) { give(draft.trim()); setDraft(''); } }}>
      <label className="kicker" htmlFor="note">{who}: your announcement</label><textarea id="note" className="lobby-in said" maxLength={160} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Good morning church family…" />
      <button className="btn-sunset lobby-btn" type="submit" disabled={!draft.trim()}>Submit</button></form>} onDone={(all) => { setNotes(all); setStage('read'); }} />}
    {stage === 'read' && <section className="quiz-q"><p className="kicker">Read them out loud</p><ol className="score-list">{order.map((k, i) => <li key={k}><span>{i + 1}. {notes[k]}</span></li>)}</ol><button className="btn-sunset lobby-btn" onClick={() => setStage('vote')}>Vote</button></section>}
    {stage === 'vote' && <Secret<string> players={players} ask={(who, give) => <section className="quiz-q"><p className="kicker">{who}: best notice (not yours)</p><div className="answers">{order.filter((k) => k !== who).map((k) => <button key={k} className="answer" onClick={() => give(k)}>{notes[k]}</button>)}</div></section>}
      onDone={(all) => { const t = tally(Object.values(all)); setRes(t); setPts(addRound(pts, t, players)); play('success'); setStage('reveal'); }} />}
    {stage === 'reveal' && <section className="podium" aria-live="polite"><p className="kicker">Notice of the week, by {res[0]?.[0]}</p><p className="narr">{notes[res[0]?.[0]]}</p>
      <button className="btn-sunset lobby-btn" onClick={() => { setRound(round + 1); setNotes({}); setStage('scene'); }}>Next</button></section>}
  </GameFrame>;
}

// ---------- Flock Mentality (GAM-052) ----------
export function Flock({ onExit }: P) {
  const [players, setPlayers] = useState<string[]>([]);
  const [seed, setSeed] = useState(newSeed);
  const [round, setRound] = useState(0);
  const [stage, setStage] = useState<'q' | 'answer' | 'reveal'>('q');
  const [r, setR] = useState<ReturnType<typeof flock> | null>(null);
  const [ans, setAns] = useState<Record<string, string>>({});
  const [pts, setPts] = useState<Record<string, number>>({});
  const [sheep, setSheep] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const qs = useMemo(() => new Lots(seed).shuffle(FLOCK), [seed]);
  const target = 6;
  const winner = players.find((p) => (pts[p] ?? 0) >= target && sheep !== p);
  const help = <><p>Answer like the group. The biggest matching group scores a point each (a tie for biggest scores nobody).</p><p>If exactly one person gives an answer nobody else did, they hold the lost sheep (Luke 15). You can't win while holding it. First to {target} wins.</p></>;
  if (!players.length) return <GameFrame title="Flock Mentality" gam="GAM-052" onExit={onExit} help={help}><Players min={3} onStart={setPlayers} /></GameFrame>;
  if (winner || round >= 12) return <GameFrame title="Flock Mentality" gam="GAM-052" onExit={onExit}><Podium game="flock" title="Flock Mentality" scores={asScores(players, pts)} winners={winner ? [winner] : undefined} onRematch={() => { setRound(0); setPts({}); setSheep(null); setSeed(newSeed()); setStage('q'); }} /></GameFrame>;
  return <GameFrame title="Flock Mentality" gam="GAM-052" onExit={onExit} help={help}>
    <ScoreStrip scores={asScores(players, pts)} />{sheep && <p className="res-note left">{sheep} is holding the lost sheep.</p>}
    <p className="kicker">Round {round + 1}</p><h2 className="big-prompt">{qs[round % qs.length]}</h2>
    {stage === 'q' && <button className="btn-sunset lobby-btn" onClick={() => setStage('answer')}>Answer in secret</button>}
    {stage === 'answer' && <Secret<string> players={players} ask={(who, give) => <form className="quiz-q" onSubmit={(e) => { e.preventDefault(); if (draft.trim()) { give(draft.trim().slice(0, 30)); setDraft(''); } }}>
      <label className="kicker" htmlFor="fa">{who}: think like the flock</label><input id="fa" className="lobby-in" maxLength={30} value={draft} autoComplete="off" onChange={(e) => setDraft(e.target.value)} />
      <button className="btn-sunset lobby-btn" type="submit" disabled={!draft.trim()}>Lock it in</button></form>}
      onDone={(all) => { const f = flock(all); setAns(all); setR(f); setPts(award(pts, f.points)); if (f.sheep) setSheep(f.sheep); play('success'); setStage('reveal'); }} />}
    {stage === 'reveal' && r && <section className="podium" aria-live="polite">
      <ul className="cites">{r.groups.map((g) => <li key={g[0]}><b>{ans[g[0]]}</b> · {g.join(', ')}</li>)}</ul>
      <p className="narr">{r.points.length ? `${r.points.join(', ')} moved with the flock. +1 each.` : 'No clear flock this time. Sheep, scattered.'}{r.sheep ? ` ${r.sheep} wandered off and now holds the lost sheep.` : ''}</p>
      <button className="btn-sunset lobby-btn" onClick={() => { setRound(round + 1); setStage('q'); }}>Next</button></section>}
  </GameFrame>;
}

// ---------- Martha or Mary (GAM-053, A.13) ----------
export function MarthaMary({ onExit }: P) {
  const [players, setPlayers] = useState<string[]>([]);
  const [seed, setSeed] = useState(newSeed);
  const [round, setRound] = useState(0);
  const [stage, setStage] = useState<'pass' | 'clue' | 'guess' | 'reveal'>('pass');
  const [guess, setGuess] = useState(50);
  const [clue, setClue] = useState('');
  const [pts, setPts] = useState<Record<string, number>>({});
  const l = useMemo(() => new Lots(seed + round), [seed, round]);
  const sp = useMemo(() => new Lots(seed).shuffle(SPECTRA), [seed])[round % SPECTRA.length];
  const target = useMemo(() => 5 + l.int(91), [l]);
  const help = <p>One player secretly sees where the target sits between two poles, and gives a clue ("A Saturday tidying for guests"). Everyone else moves the needle together. Closer = more points, for the clue-giver and the room.</p>;
  if (!players.length) return <GameFrame title="Martha or Mary" gam="GAM-053" onExit={onExit} help={help}><Players min={2} onStart={setPlayers} /></GameFrame>;
  const giver = players[round % players.length];
  if (round >= players.length * 2) return <GameFrame title="Martha or Mary" gam="GAM-053" onExit={onExit}><Podium game="martha-mary" title="Martha or Mary" scores={asScores(players, pts)} onRematch={() => { setRound(0); setPts({}); setSeed(newSeed()); setStage('pass'); }} onRevenge={(f) => { setPlayers(startingWith(players, f)); setRound(0); setPts({}); setSeed(newSeed()); setStage('pass'); }} /></GameFrame>;
  const Spectrum = ({ show }: { show: boolean }) => <div className="spectrum" aria-hidden="true"><span>{sp[1]}</span><div className="sp-bar">{show && <i className="sp-target" style={{ left: `${target}%` }} />}<i className="sp-needle" style={{ left: `${guess}%` }} /></div><span>{sp[2]}</span></div>;
  return <GameFrame title="Martha or Mary" gam="GAM-053" onExit={onExit} help={help}>
    <ScoreStrip scores={asScores(players, pts)} turn={giver} />
    <p className="kicker">{sp[0]}</p><h2 className="quiz-title">{sp[1]} ↔ {sp[2]}</h2>
    {stage === 'pass' && <Pass to={giver} note="You'll see the target. Keep a straight face." onReady={() => setStage('clue')} />}
    {stage === 'clue' && <section className="quiz-q"><p className="res-note left">The target is at {target} out of 100 (0 = {sp[1]}, 100 = {sp[2]}).</p><Spectrum show />
      <label className="kicker" htmlFor="clue">Your clue (say it, or type it)</label><input id="clue" className="lobby-in" maxLength={60} value={clue} onChange={(e) => setClue(e.target.value)} />
      <button className="btn-sunset lobby-btn" onClick={() => { setGuess(50); setStage('guess'); }}>Hide it and hand over</button></section>}
    {stage === 'guess' && <section className="quiz-q">{clue && <p className="narr">Clue: {clue}</p>}<Spectrum show={false} />
      <label className="sr-only" htmlFor="needle">Needle position</label><input id="needle" type="range" min={0} max={100} value={guess} aria-valuetext={`${guess} out of 100, toward ${guess < 50 ? sp[1] : sp[2]}`} onChange={(e) => setGuess(+e.target.value)} />
      <div className="row3"><button className="btn-ghost" onClick={() => setGuess(Math.max(0, guess - 5))}>◀ {sp[1].split(' ')[0]}</button><span className="center">{guess}</span><button className="btn-ghost" onClick={() => setGuess(Math.min(100, guess + 5))}>{sp[2].split(' ')[0]} ▶</button></div>
      <button className="btn-sunset lobby-btn" onClick={() => { const p = spectrumPoints(target, guess); setPts(award(pts, players, p)); play(p >= 3 ? 'achievement' : 'success'); setStage('reveal'); }}>Lock the needle</button></section>}
    {stage === 'reveal' && <section className="podium" aria-live="polite"><Spectrum show /><p className="narr">Target {target}, needle {guess}: {spectrumPoints(target, guess)} points to everyone.</p>
      <button className="btn-sunset lobby-btn" onClick={() => { setRound(round + 1); setClue(''); setStage('pass'); }}>Next clue-giver</button></section>}
  </GameFrame>;
}

// ---------- Stranger in the Camp (GAM-054) ----------
export function Stranger({ onExit }: P) {
  const [players, setPlayers] = useState<string[]>([]);
  const [seed, setSeed] = useState(newSeed);
  const [stage, setStage] = useState<'roles' | 'talk' | 'place' | 'vote' | 'reveal'>('roles');
  const [end, setEnd] = useState<CampEnd>('away');
  const [pts, setPts] = useState<Record<string, number>>({});
  const [games, setGames] = useState(0);
  const s = useMemo(() => (players.length ? stranger(players, seed) : null), [players, seed]);
  const help = <p>Everyone but one sees the same Bible place. The stranger sees nothing and has to bluff. Take turns asking each other questions; then vote out the stranger. The stranger can also step forward before the vote and name the place: right wins the round, wrong loses it.</p>;
  if (!players.length) return <GameFrame title="Stranger in the Camp" gam="GAM-054" onExit={onExit} help={help}><Players min={3} onStart={setPlayers} /></GameFrame>;
  if (!s) return null;
  if (games >= 3) return <GameFrame title="Stranger in the Camp" gam="GAM-054" onExit={onExit}><Podium game="stranger" title="Stranger in the Camp" scores={asScores(players, pts)} onRematch={() => { setGames(0); setPts({}); setSeed(newSeed()); setStage('roles'); }} /></GameFrame>;
  const settle = (e: CampEnd) => { setEnd(e); setPts(campPoints(e, s.stranger, players, pts)); play('success'); setStage('reveal'); };
  return <GameFrame title="Stranger in the Camp" gam="GAM-054" onExit={onExit} help={help}>
    <ScoreStrip scores={asScores(players, pts)} />
    {stage === 'roles' && <Secret<boolean> players={players} note="See your role, then pass it on." ask={(who, give) => <section className="glass story">{who === s.stranger ? <><p className="kicker">{who}</p><h2 className="big-prompt">You're the stranger.</h2><p className="res-body">Blend in. Listen for clues. Guess the place if you dare.</p></>
      : <><p className="kicker">{who}, the place is</p><h2 className="big-prompt">{s.place.name}</h2><p className="res-note">Don't say it. Don't make it obvious.</p></>}<button className="btn-sunset lobby-btn" onClick={() => give(true)}>Got it, hide</button></section>} onDone={() => setStage('talk')} />}
    {stage === 'talk' && <section className="quiz-q"><h2 className="quiz-title">{s.first} asks the first question.</h2><p className="res-note left">Ask anyone a question about "this place". Answer, then ask someone else.</p>
      <Countdown seconds={240} onEnd={() => setStage('vote')} label="Questioning" />
      <button className="btn-sunset lobby-btn" onClick={() => setStage('vote')}>Time to vote</button>
      <button className="btn-ghost lobby-btn" onClick={() => setStage('place')}>I'm the stranger, and I know the place</button></section>}
    {stage === 'place' && <section className="quiz-q"><p className="kicker">Stranger, one guess</p><h2 className="quiz-title">Where is the camp?</h2>
      <div className="answers">{PLACES.map((p) => <button key={p.name} className="answer" onClick={() => { tap(); settle(p.name === s.place.name ? 'guessed' : 'missed'); }}>{p.name}</button>)}</div>
      <button className="btn-ghost lobby-btn" onClick={() => setStage('talk')}>Back to the questions</button></section>}
    {stage === 'vote' && <Secret<string> players={players} ask={(who, give) => <section className="quiz-q"><p className="kicker">{who}: who's the stranger?</p><div className="answers">{players.filter((x) => x !== who).map((x) => <button key={x} className="answer" onClick={() => give(x)}>{x}</button>)}</div></section>}
      onDone={(all) => settle(tally(Object.values(all))[0]?.[0] === s.stranger ? 'caught' : 'away')} />}
    {stage === 'reveal' && <section className="podium" aria-live="polite"><p className="kicker">The stranger was</p><h2 className="res-name sm">{s.stranger}</h2>
      <p className="narr">{end === 'caught' ? 'Caught! The camp is safe. +1 to everyone else.' : end === 'away' ? `${s.stranger} got away with it. +2.` : end === 'guessed' ? `${s.stranger} named the place. +2.` : `Not the place. ${s.stranger} gave the game away. +1 to everyone else.`}</p>
      <Reveal refText={label(s.place.ref)} quote={s.place.quote}><b>{s.place.name}</b></Reveal>
      <button className="btn-sunset lobby-btn" onClick={() => { setGames(games + 1); setSeed(newSeed()); setStage('roles'); }}>Next round</button></section>}
  </GameFrame>;
}

// ---------- Hot Seat Blessing (GAM-058) ----------
export function HotSeat({ onExit }: P) {
  const [players, setPlayers] = useState<string[]>([]);
  const [seat, setSeat] = useState<string | null>(null);
  const [notes, setNotes] = useState<string[] | null>(null);
  const [shown, setShown] = useState(0);
  const [draft, setDraft] = useState('');
  const help = <p>One person takes the hot seat. Everyone else secretly writes something encouraging about them. Then the cards are read one at a time, anonymously. Kindness only.</p>;
  if (!players.length) return <GameFrame title="Hot Seat Blessing" gam="GAM-058" onExit={onExit} help={help}><Players min={3} onStart={setPlayers} /></GameFrame>;
  if (!seat) return <GameFrame title="Hot Seat Blessing" gam="GAM-058" onExit={onExit} help={help}><h2 className="quiz-title"><Flame size={22} aria-hidden="true" /> Who's in the hot seat?</h2>
    <div className="answers">{players.map((p) => <button key={p} className="answer" onClick={() => { setSeat(p); setNotes(null); setShown(0); }}>{p}</button>)}</div></GameFrame>;
  const writers = players.filter((p) => p !== seat);
  const order = notes ? new Lots(notes.length * 31 + seat.length).shuffle(notes) : [];
  return <GameFrame title="Hot Seat Blessing" gam="GAM-058" onExit={onExit} help={help}>
    {!notes && <Secret<string> players={writers} note={`Write something kind about ${seat}. ${seat}, look away.`} ask={(who, give) => <form className="quiz-q" onSubmit={(e) => { e.preventDefault(); if (draft.trim()) { give(draft.trim()); setDraft(''); } }}>
      <label className="kicker" htmlFor="bless">{who}: for {seat}</label><p className="res-note left">Stuck? {BLESSING_STARTERS[writers.indexOf(who) % BLESSING_STARTERS.length]}</p>
      <textarea id="bless" className="lobby-in said" maxLength={200} value={draft} onChange={(e) => setDraft(e.target.value)} /><button className="btn-sunset lobby-btn" type="submit" disabled={!draft.trim()}>Fold it up</button></form>}
      onDone={(all) => setNotes(Object.values(all))} />}
    {notes && <section className="podium" aria-live="polite"><p className="kicker"><Heart size={14} aria-hidden="true" /> For {seat}</p>
      {order.slice(0, shown).map((n, i) => <p key={i} className="narr">{n}</p>)}
      {shown < order.length ? <button className="btn-sunset lobby-btn" onClick={() => { tap(12); play('success'); setShown(shown + 1); }}>Read the next card</button>
        : <><p className="res-note">{seat}, receive it. No deflecting. 1 Thessalonians 5:11.</p><button className="btn-sunset lobby-btn" onClick={() => setSeat(null)}>Next hot seat</button></>}</section>}
  </GameFrame>;
}

// ---------- Connection Cards (GAM-059, A.12) ----------
export function Connection({ onExit }: P) {
  const adults = useAdults();
  const [ed, setEd] = useState('');
  const [players, setPlayers] = useState<string[]>([]);
  const [seed] = useState(newSeed);
  const [i, setI] = useState(0);
  const levels = (['light', 'real', ...(adults ? ['deep'] as const : [])] as const);
  const cards = useMemo(() => levels.flatMap((lv) => new Lots(seed).pick(CONNECT[lv], 3).map((c) => [lv, c] as const)), [seed, adults]);
  const help = <p>Light, then real{adults ? ', then deep' : ''}. Take turns answering the card. Free pass on every card, no questions asked. It ends with an encouragement round.</p>;
  if (!ed) return <GameFrame title="Connection Cards" gam="GAM-059" onExit={onExit} help={help}><h2 className="quiz-title"><Users size={22} aria-hidden="true" /> Pick an edition</h2>
    <div className="answers">{EDITIONS.map((e) => <button key={e} className="answer" onClick={() => setEd(e)}>{e}</button>)}</div>
    {!adults && <p className="res-note left">Deep cards are for adults: switch on "Everyone here is 18+" in settings.</p>}</GameFrame>;
  if (!players.length) return <GameFrame title="Connection Cards" gam="GAM-059" onExit={onExit} help={help}><Players min={2} onStart={setPlayers} /></GameFrame>;
  const done = i >= cards.length;
  const who = players[i % players.length];
  return <GameFrame title="Connection Cards" gam="GAM-059" onExit={onExit} help={help}>
    {!done ? <section className="glass story"><p className="kicker">{ed} · {cards[i][0]} · {who}</p><h2 className="big-prompt">{cards[i][1]}</h2>
      <div className="row2"><button className="btn-ghost lobby-btn" onClick={() => { tap(); setI(i + 1); }}>Free pass</button><button className="btn-sunset lobby-btn" onClick={() => { tap(); play('tap'); setI(i + 1); }}><MessageCircle size={18} aria-hidden="true" /> Answered</button></div></section>
      : <section className="glass story"><p className="kicker">Encouragement round</p><h2 className="big-prompt">Each person: name something you appreciate about the person on your left.</h2>
        <p className="res-note">{players.map((p, j) => `${p} → ${players[(j + 1) % players.length]}`).join(' · ')}</p><button className="btn-sunset lobby-btn" onClick={onExit}>Close the deck</button></section>}
  </GameFrame>;
}

