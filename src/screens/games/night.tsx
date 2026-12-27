// Game Night (GAM-004): a lineup for one group of people, scores that carry, then an MVP, an award each and a recap card.
// It is saved on this phone as it goes, so a refresh or a flat battery doesn't lose the evening.
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, RefreshCw, Share2, SkipForward, Swords, Trophy, Users, X } from 'lucide-react';
import { GAMES, GameHost } from './index';
import { GameArt } from './art';
import { GameFrame, Kicker, NightContext, Players } from './kit';
import { SLOTS } from '../../lib/games/content/night';
import { NIGHT_KEY, SIDES, awards, buildNight, choices, drop, each, finish, isScored, mvps, pickSides, readNight, record, sideScores, standings, swap, upNext, type Night } from '../../lib/games/night';
import { newSeed } from '../../lib/games/lots';
import { usePersist } from '../../lib/store';
import { kept } from '../../lib/pending';
import { shareCard } from '../../lib/connect/card';
import { APP_NAME } from '../../lib/brand';
import { play } from '../../lib/sound';
import { Row, tap } from '../../ui/kit';

const game = (id: string) => GAMES.find((g) => g.id === id)!;
const slotName = (id: string) => SLOTS.find((s) => s.id === id)!.name;
const and = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs[0] ?? '');

export default function GameNight({ onExit }: { onExit: () => void }) {
  const [saved, setSaved] = usePersist<unknown>(NIGHT_KEY, null);
  const night = readNight(saved);
  const [who, setWho] = useState<string[]>([]); // kept only while changing who's playing
  // Another tab may have moved on. A tap only changes the night it was looking at, and the lineup only before it begins.
  const set = (f: (n: Night) => Night) => setSaved((v: unknown) => { const n = readNight(v); return n && n.seed === night?.seed ? f(n) : v; });
  const plan = (f: (n: Night) => Night) => set((n) => (n.begun ? n : f(n)));
  const clear = () => setSaved((v: unknown) => { const n = readNight(v); return n && n.seed !== night?.seed ? v : null; });
  useEffect(() => { const on = (e: StorageEvent) => { if (e.key === null || e.key === 'verse:' + NIGHT_KEY) window.dispatchEvent(new CustomEvent('verse-store', { detail: NIGHT_KEY })); }; window.addEventListener('storage', on); return () => window.removeEventListener('storage', on); }, []);
  const [playing, setPlaying] = useState(-1); // which stop is open; a refresh comes back to the lineup
  const [tried, setTried] = useState(-1); // a stop someone opened and left before its scores were in
  const [length, setLength] = useState<3 | 5>(3);
  const head = useRef<HTMLHeadingElement>(null);
  const now = night ? upNext(night) : -1, stage = !night ? 'names' : !night.begun ? 'lineup' : now < 0 ? 'end' : 'hub';
  useEffect(() => { if (playing < 0) { window.scrollTo(0, 0); head.current?.focus(); } if (stage === 'end') { play('achievement'); tap([10, 40, 20]); } }, [stage, playing, now]);

  if (night && playing >= 0) {
    const back = () => { setTried(playing); setPlaying(-1); };
    return <NightContext.Provider value={{ names: night.names, onScores: (scores, end) => set((n) => record(n, playing, scores, end)), onNext: back, onDone: () => { set((n) => finish(n, playing, 'played')); back(); } }}>
      <GameHost id={night.stops[playing].id} onExit={back} />
    </NightContext.Provider>;
  }
  const help = <p>One phone, one group, a few games in a row. Each game gives 5 points for first, 3 for second, 2 for third and 1 for everyone else, so one big score can't run away with the night. People who are level get the same.</p>;
  const frame = (body: React.ReactNode) => <GameFrame title="Game night" gam="GAM-004" onExit={onExit} help={help}>{night && !kept(NIGHT_KEY) && <p className="res-note left" role="status">Your phone is out of space, so tonight's scores only last until you close the app.</p>}{body}</GameFrame>;

  if (!night) return frame(<Players min={2} max={10} tonight={{ names: who }} onStart={(names) => setSaved(buildNight(names, length, newSeed()))} intro={<>
    <h2 ref={head} tabIndex={-1} className="quiz-title night-h">Who's in tonight?</h2>
    <div className="seg" role="group" aria-label="How long">{([[3, 'Three games'], [5, 'Five games']] as const).map(([v, l]) => <button key={v} aria-pressed={length === v} onClick={() => { tap(); setLength(v); }}>{l}</button>)}</div>
  </>} />);

  if (!night.begun) return frame(<section className="quiz-q">
    <h2 ref={head} tabIndex={-1} className="quiz-title night-h">Tonight's lineup</h2>
    <p className="res-note left">Picked to suit {night.names.length} of you. Swap anything you don't fancy.</p>
    <ol className="night-list">{night.stops.map((s, i) => { const g = game(s.id); return <li key={s.slot}>
      <span className="night-art"><GameArt id={g.id} icon={g.icon} /></span>
      <span className="night-what"><small>{slotName(s.slot)}</small><b>{g.title}</b><span>{g.blurb}</span></span>
      {choices(s.slot, night.names.length).length > 1 && <button className="ibtn" aria-label={`Swap ${g.title}`} onClick={() => { tap(); plan((n) => swap(n, i)); }}><RefreshCw size={18} /></button>}
      {night.stops.length > 1 && <button className="ibtn" aria-label={`Leave out ${g.title}`} onClick={() => { tap(); plan((n) => drop(n, i)); }}><X size={18} /></button>}
    </li>; })}</ol>
    {night.names.length > 3 && <div className="night-extras"><Row icon={Swords} label="Play as two sides" sw={{ on: !!night.sides, set: (on) => plan((n) => pickSides(n, on)) }} /></div>}
    {night.sides && <Sides night={night} />}
    <button className="btn-sunset lobby-btn" onClick={() => { tap(12); play('success'); set((n) => ({ ...n, begun: true })); }}>Let's go</button>
    <button className="btn-ghost lobby-btn" onClick={() => { tap(); setWho(night.names); clear(); }}><Users size={18} aria-hidden="true" />Change who's playing</button>
  </section>);

  if (now >= 0) {
    const s = night.stops[now], g = game(s.id), left = tried === now, any = night.stops.some((x) => x.points);
    return frame(<section className="quiz-q">
      <Kicker>{slotName(s.slot)} · {now + 1} of {night.stops.length}</Kicker>
      <h2 ref={head} tabIndex={-1} className="quiz-title night-h">{g.title}</h2>
      <p className="res-body">{left ? (isScored(s.id) ? "You left before the scores were in, so nobody's points moved." : 'Take as long as you like with this one. There are no points in it.') : g.blurb + '.'}</p>
      <button className="btn-sunset lobby-btn" onClick={() => { tap(12); setPlaying(now); }}>{left ? 'Play it again' : `Play ${g.title}`}</button>
      <button className="btn-ghost lobby-btn" onClick={() => { tap(); const done = left && !isScored(s.id); set((n) => finish(n, now, done ? 'played' : 'skipped')); }}>
        {left && !isScored(s.id) ? <><Check size={18} aria-hidden="true" />We've done this one</> : <><SkipForward size={18} aria-hidden="true" />Skip it</>}</button>
      {any && <Table night={night} title="So far" />}
      <ol className="night-line" aria-label="The lineup">{night.stops.map((x, i) => <li key={x.slot} aria-current={i === now ? 'step' : undefined} data-done={!!x.done}>
        <span>{game(x.id).title}</span><small>{x.done === 'skipped' ? 'Skipped' : x.top?.length ? `${and(x.top)} won` : x.done ? 'Done' : i === now ? 'Up next' : slotName(x.slot)}</small></li>)}</ol>
      {any && <button className="btn-ghost lobby-btn" onClick={() => { tap(); set((n) => ({ ...n, over: true })); }}>End the night here</button>}
    </section>);
  }

  const best = mvps(night), given = awards(night), won = night.stops.filter((s) => s.top);
  const sides = night.sides ? sideScores(night) : null;
  const card = [best.length ? `MVP: ${and(best)}.` : '', ...given.filter(([, t]) => t !== 'MVP').map(([p, t]) => `${p}: ${t}.`)].filter(Boolean).join(' ');
  return frame(<section className="quiz-q">
    <Kicker><Trophy size={14} aria-hidden="true" /> That's the night</Kicker>
    <h2 ref={head} tabIndex={-1} className="res-name sm night-h">{best.length ? `${and(best)} ${best.length > 1 ? 'share' : 'takes'} MVP` : 'No scores to settle'}</h2>
    <p className="res-body">{best.length ? 'Humble in victory, please. Everyone else, your awards are in.' : 'Good company, no points. Some nights are like that.'}</p>
    <ul className="night-awards" aria-label="Awards">{given.map(([p, t]) => <li key={p}><b>{t}</b><span>{p}</span></li>)}</ul>
    {best.length > 0 && <Table night={night} title={sides ? (sides[0][1] === sides[1][1] ? 'The sides are level' : `${sides[0][1] > sides[1][1] ? sides[0][0] : sides[1][0]} wins it`) : 'Final scores'} />}
    {won.length > 0 && <p className="res-note left">{won.map((s) => `${game(s.id).title}: ${and(s.top!)}`).join('. ')}.</p>}
    <div className="res-acts">
      <button className="btn-ghost" onClick={() => { tap(); setTried(-1); set((n) => pickSides(buildNight(n.names, n.stops.length > 3 ? 5 : 3, newSeed()), !!n.sides)); }}><ArrowRight size={18} aria-hidden="true" />Go again</button>
      <button className="btn-sunset" onClick={() => shareCard('Game night', card, `${night.names.length} players on ${APP_NAME}`)}><Share2 size={18} aria-hidden="true" />Share</button>
    </div>
    <button className="btn-ghost lobby-btn" onClick={() => { tap(); clear(); onExit(); }}>Say goodnight</button>
    <p className="res-note">Names and scores stay on this phone. Goodnight clears them.</p>
  </section>);
}

function Sides({ night }: { night: Night }) {
  return <dl className="night-sides">{SIDES.map((s, i) => <div key={s}><dt>{s}</dt><dd>{night.names.filter((p) => night.sides?.[p] === i).join(', ')}</dd></div>)}</dl>;
}
function Table({ night, title }: { night: Night; title: string }) {
  const best = mvps(night);
  return <div className="podium"><h3 className="kicker">{title}</h3>
    {night.sides && <><ul className="score-list">{sideScores(night).map(([s, p]) => <li key={s}><span>{s}</span><b>{each(p)} each</b></li>)}</ul><Sides night={night} /></>}
    <ol className="score-list">{standings(night).map(([p, v]) => <li key={p} className={best.includes(p) ? 'top' : ''}><span>{p}</span><b>{v} {v === 1 ? 'pt' : 'pts'}</b></li>)}</ol></div>;
}
