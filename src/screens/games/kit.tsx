// The game kit every Verse game is built from (GAM-002, GAM-005 to GAM-006, GAM-011 to GAM-019).
// One phone, passed around the room, unless a game says otherwise. Every timer can be lengthened or switched off
// (ACC-007), nothing flashes (ACC-017), reduced motion turns animation off, and game events are announced (ACC-008).
import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { podiumOrder } from '../../lib/games/party';
import { BookOpen, Plus, RotateCcw, Settings2, Share2, Smile, Swords, Timer as TimerIcon, Trophy, Users, X } from 'lucide-react';
import { Sheet, notify, tap } from '../../ui/kit';
import { play } from '../../lib/sound';
import { speak } from '../../lib/a11y';
import { usePersist } from '../../lib/store';
import { Lots } from '../../lib/games/lots';
import { REACTIONS, STORY_TIME, APPRECIATE } from '../../lib/games/content/lines';
import { LEVELS, type Level } from '../../lib/games/content/facts';
import { BADGES, COSMETICS, addPoints, readRecords, recordGame, rivalry, setBack, unlocked } from '../../lib/games/records';
import { readHref } from '../../lib/games/cite';
import { APP_NAME } from '../../lib/brand';

export type GameSettings = { timer: 0 | 1 | 1.5 | 2; voice: boolean; level: Level; story: boolean };
const DEFAULTS: GameSettings = { timer: 1, voice: false, level: 2, story: true };

// "Everyone here is 18+" is about the people in the room now (GAM-006). It is never stored or backed up, and it ends
// with the game: GameHost clears it whenever a game opens or closes, so the next group is asked again.
let adultsHere = false;
const adultSubs = new Set<() => void>();
export const setAdults = (on: boolean) => { adultsHere = on; adultSubs.forEach((f) => f()); };
export const useAdults = () => useSyncExternalStore((f) => { adultSubs.add(f); return () => { adultSubs.delete(f); }; }, () => adultsHere);
export function useSettings() {
  const [s, set] = usePersist<GameSettings>('games:settings', DEFAULTS);
  return [{ ...DEFAULTS, ...s }, (p: Partial<GameSettings>) => set({ ...DEFAULTS, ...s, ...p })] as const;
}
export const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Announce a game event to screen readers (and speak it when the narrator voice is on). */
export function useAnnounce() {
  const [msg, setMsg] = useState('');
  const [s] = useSettings();
  const say = (m: string) => { setMsg(''); requestAnimationFrame(() => setMsg(m)); if (s.voice) speak(m); };
  const region = <p className="sr-only" role="status" aria-live="polite">{msg}</p>;
  return [say, region] as const;
}

/** The frame around every game: leave, title, reactions and settings. */
export function GameFrame({ title, gam, onExit, children, help }: { title: string; gam: string; onExit: () => void; children: ReactNode; help?: ReactNode }) {
  const [sheet, setSheet] = useState<'' | 'react' | 'settings' | 'help'>('');
  const [bubble, setBubble] = useState('');
  const [say, region] = useAnnounce();
  const react = (r: string) => { tap(10); play('send'); setBubble(r); say(`Reaction: ${r}`); setSheet(''); window.setTimeout(() => setBubble(''), 2200); };
  return <div className="page px bg-twilight quizpg gamepg" style={{ minHeight: '100dvh' }} data-gam={gam}>
    <div className="backdrop" aria-hidden="true" />
    <div className="page-inner">
      <header className="game-bar">
        <button className="ibtn" aria-label={`Leave ${title}`} onClick={onExit}><X size={22} /></button>
        <h1 className="game-name">{title}</h1>
        {help && <button className="ibtn" aria-label="How to play" onClick={() => setSheet('help')}><BookOpen size={20} /></button>}
        <button className="ibtn" aria-label="Reactions" onClick={() => setSheet('react')}><Smile size={20} /></button>
        <button className="ibtn" aria-label="Game settings" onClick={() => setSheet('settings')}><Settings2 size={20} /></button>
      </header>
      {region}
      {bubble && <div className="react-bubble" aria-hidden="true">{bubble}</div>}
      <main className="game-body">{children}</main>
    </div>
    <Sheet open={sheet === 'react'} onClose={() => setSheet('')} title="React" icon={Smile}>
      <div className="react-grid">{REACTIONS.map((r) => <button key={r} className="chip" onClick={() => react(r)}>{r}</button>)}</div>
    </Sheet>
    <Sheet open={sheet === 'settings'} onClose={() => setSheet('')} title="Game settings" icon={Settings2}><SettingsPanel /></Sheet>
    {help && <Sheet open={sheet === 'help'} onClose={() => setSheet('')} title="How to play" icon={BookOpen}><div className="help">{help}</div></Sheet>}
  </div>;
}

function SettingsPanel() {
  const [s, set] = useSettings();
  const adults = useAdults();
  const r = readRecords();
  const [back, setB] = useState(r.back);
  return <div className="settings-list">
    <fieldset className="seg-field"><legend><TimerIcon size={16} aria-hidden="true" /> Timers</legend>
      <div className="seg">{([[1, 'Normal'], [1.5, 'Longer'], [2, 'Double'], [0, 'Off']] as const).map(([v, l]) => <button key={l} aria-pressed={s.timer === v} onClick={() => set({ timer: v })}>{l}</button>)}</div>
    </fieldset>
    <fieldset className="seg-field"><legend>Difficulty</legend>
      <div className="seg">{LEVELS.map((l, i) => <button key={l} aria-pressed={s.level === i + 1} onClick={() => set({ level: (i + 1) as Level })}>{l}</button>)}</div>
    </fieldset>
    <label className="row-toggle"><input type="checkbox" checked={s.voice} onChange={(e) => set({ voice: e.target.checked })} /> Narrator reads out loud</label>
    <label className="row-toggle"><input type="checkbox" checked={s.story} onChange={(e) => set({ story: e.target.checked })} /> Story Time cards between rounds</label>
    <label className="row-toggle"><input type="checkbox" checked={adults} onChange={(e) => { if (e.target.checked && !confirm('Deep and connection decks are for adults. Is everyone playing 18 or older?')) return; setAdults(e.target.checked); }} /> Everyone here is 18+ (includes deep decks)</label>
    <fieldset className="seg-field"><legend>Card back</legend>
      <div className="backs">{COSMETICS.map((c) => { const open = unlocked(r).some((u) => u.id === c.id); return <button key={c.id} className="back-swatch" disabled={!open} aria-pressed={back === c.id} aria-label={`${c.name}${open ? '' : `, available after ${c.need} games`}`} style={{ background: c.css }} onClick={() => { setBack(c.id); setB(c.id); }} />; })}</div>
    </fieldset>
    <p className="res-note left">Points and badges only. Nothing to buy, ever.</p>
  </div>;
}

/** Set while a game is part of a Game Night (GAM-004): the players are already known, the final scores carry on to the
 *  next game, and the night decides what comes after. */
export type NightGame = { names: string[]; onScores: (scores: Score[], end: { winners?: string[]; lowWins?: boolean }) => void; onNext: () => void; /** Finished, with nothing to score. */ onDone: () => void };
export const NightContext = createContext<NightGame | null>(null);
export const useNight = () => useContext(NightContext);

/** Lobby: add the players' names. Remembers the last group. In a Game Night the group is already set. */
type LobbyProps = { min?: number; max?: number; onStart: (names: string[]) => void; intro?: ReactNode; solo?: string; /** For one evening only: these names are not kept for next time. */ tonight?: { names: string[] } };
export function Players(p: LobbyProps) {
  const night = useNight();
  if (!night) return <Lobby {...p} />;
  return <section className="quiz-q">
    {p.intro}
    <ul className="chips-row" aria-label="Players">{night.names.map((n) => <li key={n} className="chip">{n}</li>)}</ul>
    <button className="btn-sunset lobby-btn" onClick={() => { tap(); play('success'); p.onStart(night.names); }}>Start with {night.names.length}</button>
  </section>;
}
function Lobby({ min = 2, max = 10, onStart, intro, solo, tonight }: LobbyProps) {
  const [last, setLast] = usePersist<string[]>('games:names', []);
  const [names, setNames] = useState<string[]>((tonight?.names.length ? tonight.names : last).filter((n) => !(n in {})).slice(0, max));
  const [draft, setDraft] = useState('');
  const add = () => {
    const n = draft.trim().slice(0, 16); if (!n) return;
    if (n in {}) { notify("That one's taken by the computer. Try a nickname."); return; } // "constructor" and friends would break the score tables
    if (names.includes(n)) { notify(`There's already a ${n}. Add a surname, or a nickname.`); return; }
    if (names.length >= max) { notify(`${max} players max for this one.`); return; }
    tap(); setNames([...names, n]); setDraft('');
  };
  return <section className="quiz-q">
    {intro}
    {solo && <button className="btn-sunset lobby-btn" onClick={() => onStart([''])}>{solo}</button>}
    <div className="glass lobby">
      <h2 className="lobby-h"><Users size={20} aria-hidden="true" />Who's playing?</h2>
      <form className="lobby-add" onSubmit={(e) => { e.preventDefault(); add(); }}>
        <label className="sr-only" htmlFor="gname">Player name</label>
        <input id="gname" className="lobby-in" value={draft} maxLength={16} placeholder="Add a name" autoComplete="off" onChange={(e) => setDraft(e.target.value)} />
        <button className="round" type="submit" aria-label="Add player"><Plus size={22} /></button>
      </form>
      {names.length > 0 && <ul className="chips-row" aria-label="Players">{names.map((p) => <li key={p}><button className="chip" aria-label={`Remove ${p}`} onClick={() => setNames(names.filter((x) => x !== p))}>{p} <X size={14} aria-hidden="true" /></button></li>)}</ul>}
      <button className="btn-sunset lobby-btn" disabled={names.length < min} onClick={() => { tap(); play('success'); if (!tonight) setLast(names); onStart(names); }}>
        {names.length < min ? `Add at least ${min} players` : `Start with ${names.length}`}
      </button>
      <p className="res-note left">Names stay on this phone.</p>
    </div>
  </section>;
}

/** Hand the phone over. Hides whatever was on screen until the right person taps. */
export function Pass({ to, note = 'No peeking, everyone else.', onReady, label }: { to: string; note?: string; onReady: () => void; label?: string }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => { ref.current?.focus(); }, [to]);
  return <section className="glass pass" aria-live="polite">
    <p className="kicker">Pass the phone</p>
    <h2 className="quiz-title">{to}, it's you</h2>
    <p className="res-note">{note}</p>
    <button ref={ref} className="btn-sunset lobby-btn" onClick={() => { tap(); onReady(); }}>{label ?? `I'm ${to}, show me`}</button>
  </section>;
}

/** Draw a lot (GAM-002): a fan of straws, one pulled out, the value announced. Tap, keyboard, voice ("draw a lot") or dwell. */
export function LotDraw<T extends string | number>({ lots, values, onResult, who, label = 'Draw a lot', disabled, render }: { lots: Lots; values: readonly T[]; onResult: (v: T) => void; who?: string; label?: string; disabled?: boolean; render?: (v: T) => ReactNode }) {
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState<T | null>(null);
  const go = () => {
    if (busy || disabled) return;
    const v = lots.draw(values, who); tap([6, 30, 6]); play('tap');
    if (reduced()) { setShown(v); onResult(v); return; }
    setBusy(true); setShown(null);
    window.setTimeout(() => { setBusy(false); setShown(v); play('success'); onResult(v); }, 650);
  };
  return <div className="lots">
    <div className={`straws${busy ? ' drawing' : ''}`} aria-hidden="true">{[0, 1, 2, 3, 4].map((i) => <i key={i} style={{ ['--i' as string]: i }} />)}</div>
    <output className="lot-out" aria-live="polite">{shown !== null ? (render ? render(shown) : <><span className="sr-only">{who ? `${who} drew ` : 'Drew '}</span>{shown}</>) : <span className="lot-hint">{busy ? 'Drawing…' : ''}</span>}</output>
    <button className="btn-sunset lobby-btn" disabled={busy || disabled} onClick={go}>{label}</button>
    <p className="lot-tag">"The lot is cast into the lap; but the whole disposing thereof is of the LORD." Proverbs 16:33</p>
  </div>;
}

/** A countdown that honours the player's timer setting (ACC-007). Renders nothing when timers are off. */
export function Countdown({ seconds, onEnd, running = true, label = 'Time left' }: { seconds: number; onEnd: () => void; running?: boolean; label?: string }) {
  const [s] = useSettings();
  const total = Math.round(seconds * (s.timer || 1));
  const [left, setLeft] = useState(total);
  const end = useRef(onEnd); end.current = onEnd;
  useEffect(() => { setLeft(total); }, [total]);
  useEffect(() => {
    if (!s.timer || !running) return;
    if (left <= 0) { end.current(); return; }
    const t = window.setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(t);
  }, [left, running, s.timer]);
  if (!s.timer) return null;
  return <div className="countdown" role="timer" aria-label={`${label}: ${left} seconds`}>
    <TimerIcon size={16} aria-hidden="true" /><span aria-hidden="true">{left}s</span>
    <i style={{ width: `${(left / Math.max(total, 1)) * 100}%` }} aria-hidden="true" />
  </div>;
}

/** Verse reveal after an answer (GAM-007). */
export function Reveal({ refText, quote, children }: { refText: string; quote: string; children?: ReactNode }) {
  const go = useNavigate();
  return <div className="verse-reveal">
    {children}
    <blockquote>"{quote}"</blockquote>
    <button className="btn-ghost res-ref" onClick={() => go(readHref(refText))}><BookOpen size={18} aria-hidden="true" />Read {refText}</button>
  </div>;
}

/** Story Time (GAM-014): a 60-second prompt anyone can pass on. Sharing earns a small bragging-point reward. */
export function StoryTime({ onDone, seed = 0 }: { onDone: () => void; seed?: number }) {
  const prompt = STORY_TIME[seed % STORY_TIME.length];
  return <section className="glass story" aria-live="polite">
    <p className="kicker">Story Time</p>
    <h2 className="quiz-title">{prompt}</h2>
    <Countdown seconds={60} onEnd={() => {}} label="Story time" />
    <div className="res-acts">
      <button className="btn-ghost" onClick={() => { tap(); onDone(); }}>Pass</button>
      <button className="btn-sunset" onClick={() => { tap(12); notify(addPoints(5, 'storyteller') ? 'Thanks for sharing. +5 bragging points.' : "Thanks for sharing. This phone is out of space, so the points didn't stick."); onDone(); }}>Someone shared</button>
    </div>
  </section>;
}

export type Score = [name: string, points: number];
/** End of game: podium, narrator line, rivalry, badges, rematch and revenge (GAM-008, GAM-017, GAM-018). */
// `winners` is for games won by something other than points. `onRevenge` gets the name of whoever came last, and must
// start with them; games where everyone plays at once leave it out. `computer` means the computer held a seat: no board points.
export function Podium({ game, title, scores, onRematch, onRevenge, winners, note, unit = 'pts', lowWins, computer }: { game: string; title: string; scores: Score[]; onRematch: () => void; onRevenge?: (first: string) => void; winners?: string[]; note?: ReactNode; unit?: string; lowWins?: boolean; computer?: boolean }) {
  const night = useNight(), inNight = !!night && scores.length === night.names.length && scores.every(([n]) => night.names.includes(n));
  const { ranked, top, others, allTied } = podiumOrder(scores, { winners, lowWins });
  const [badges, setBadges] = useState<string[]>([]);
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return; done.current = true;
    play('achievement'); tap([10, 40, 20]);
    setBadges((night ? recordGame(game, []) : recordGame(game, top, others, undefined, computer)).newBadges); // a night's results live and end with the night
    if (inNight) night.onScores(scores, { winners, lowWins });
  }, []);
  const [a, b] = ranked;
  const riv = !night && a && b && a[0] && b[0] ? rivalry(game, title, a[0], b[0]) : null;
  const solo = ranked.length === 1;
  const recap = solo ? `${title} on ${APP_NAME}: ${ranked[0][1]} ${unit}.` : `${title} on ${APP_NAME}. ${ranked.map(([n, p], i) => `${i + 1}. ${n} (${p})`).join(', ')}.${riv ? ` ${riv}` : ''}`;
  return <section className="podium" aria-live="polite">
    <p className="kicker"><Trophy size={14} aria-hidden="true" /> {solo ? 'Done' : 'Final scores'}</p>
    {!solo && <h2 className="res-name sm">{top.length === 1 ? `${top[0]} wins` : `${top.slice(0, -1).join(', ')} and ${top[top.length - 1]} tie`}</h2>}
    <ol className="score-list">{ranked.map(([n, p], i) => <li key={n || i} className={top.includes(n) ? 'top' : ''}><span>{n || 'You'}</span><b>{p} {unit}</b></li>)}</ol>
    {riv && <p className="rival"><Swords size={16} aria-hidden="true" /> {riv}</p>}
    {badges.length > 0 && <p className="badge-new">New badge: {badges.map((x) => BADGES[x]).join(', ')}</p>}
    {note}
    {!solo && <p className="res-note">{APPRECIATE[ranked.length % APPRECIATE.length]}</p>}
    {inNight ? <button className="btn-sunset lobby-btn" onClick={() => { tap(); night.onNext(); }}>On with the night</button> : <div className="res-acts">
      <button className="btn-ghost" onClick={() => { tap(); onRematch(); }}><RotateCcw size={18} aria-hidden="true" />{solo ? 'Again' : 'Rematch'}</button>
      {!solo && !allTied && onRevenge && <button className="btn-ghost" onClick={() => { tap(); notify(`${ranked[ranked.length - 1][0]} wants revenge. Same players, loser goes first.`); onRevenge(ranked[ranked.length - 1][0]); }}><Swords size={18} aria-hidden="true" />Revenge</button>}
      <button className="btn-sunset" onClick={() => share(recap)}><Share2 size={18} aria-hidden="true" />Share</button>
    </div>}
  </section>;
}

export async function share(text: string) {
  try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); notify('Copied. Off to the group chat with you.'); } } catch { /* share sheet closed */ }
}

/** Scores strip during a game. */
export function ScoreStrip({ scores, turn }: { scores: Score[]; turn?: string }) {
  return <ul className="score-strip" aria-label="Scores">{scores.map(([n, p]) => <li key={n} aria-current={turn === n ? 'true' : undefined}><span>{n}</span><b>{p}</b></li>)}</ul>;
}

/** Spectator prediction (GAM-090): a quick bet of bragging points only, settled by the game. */
export function Predict({ question, options, onPick }: { question: string; options: string[]; onPick: (o: string) => void }) {
  const [picked, setPicked] = useState('');
  return <div className="predict" role="group" aria-label={`Spectator prediction: ${question}`}>
    <span className="kicker">Watching? Predict</span><span className="pq">{question}</span>
    <div className="seg">{options.map((o) => <button key={o} aria-pressed={picked === o} onClick={() => { tap(); setPicked(o); onPick(o); }}>{o}</button>)}</div>
  </div>;
}

/** Shuffle helper for components that need a fresh Lots per game. */
export const useLots = () => { const [l, setL] = useState(() => new Lots()); return [l, () => setL(new Lots())] as const; };

/** A small icon chip used by the Play shelf and lobbies. */
export const Kicker = ({ children }: { children: ReactNode }) => <p className="kicker">{children}</p>;
