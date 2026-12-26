// Pilgrim's Road (GAM-027): a life journey for 2 to 6 on one phone, or one person and the computer. Two lots a turn and you
// choose which to walk. Everyone gets Home; fruit is what you picked on the way. The board is a picture with a spoken
// description, and every move is a button that says where it leads.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Compass, Footprints, Gift, HandHelping, HeartHandshake, House, Landmark, MessageCircle, Moon, Share2, Signpost, Sun, type LucideIcon } from 'lucide-react';
import { GameFrame, Kicker, Players, Podium, Reveal, reduced, share, useAnnounce } from './kit';
import { BOT_MS, COLOURS, SHAPES, Seat, Token, seats } from './seats';
import { tap } from '../../ui/kit';
import { play } from '../../lib/sound';
import { newSeed } from '../../lib/games/lots';
import { startingWith } from '../../lib/games/party';
import * as P from '../../lib/games/pilgrim';
import { BRINGS, CALLINGS, FEET, LANDMARKS, ROADS, ROAD_CITES, type Fruit, type Way } from '../../lib/games/content/pilgrim';
import '../../styles/pilgrim.css';

const ICON: Record<P.Kind, LucideIcon> = { start: Footprints, life: Sun, help: HandHelping, forgive: HeartHandshake, give: Gift, rest: Moon, real: MessageCircle, calling: Compass, road: Signpost, mark: Landmark, home: House };
const COLS = 6, W = 340, GAP = 51, R = 17;
/** The road winds up the page: left to right, then back again, with Home at the top. */
function spot(i: number, steps: number): readonly [number, number] {
  const rows = Math.floor(steps / COLS), row = Math.floor(i / COLS), c = i % COLS, col = row % 2 ? COLS - 1 - c : c;
  return [30 + col * ((W - 60) / (COLS - 1)), 34 + (rows - row) * GAP + Math.sin(col * 1.25 + row) * 7];
}
/** A smooth line through every step (Catmull-Rom as cubic curves). */
function trail(pts: (readonly [number, number])[]): string {
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[Math.max(i - 1, 0)], b = pts[i], c = pts[i + 1], e = pts[Math.min(i + 2, pts.length - 1)];
    d += `C${b[0] + (c[0] - a[0]) / 6} ${b[1] + (c[1] - a[1]) / 6} ${c[0] - (e[0] - b[0]) / 6} ${c[1] - (e[1] - b[1]) / 6} ${c[0]} ${c[1]}`;
  }
  return d;
}
function Board({ g, names, ahead }: { g: P.Road; names: string[]; ahead: number[] }) {
  const steps = g.road.length - 1, pts = g.road.map((_, i) => spot(i, steps)), h = 34 + Math.floor(steps / COLS) * GAP + 36;
  const says = names.map((n, i) => `${n} ${P.isHome(g, i) ? 'Home' : g.ps[i].pos ? `on step ${g.ps[i].pos}, ${P.KIND_NAME[g.road[g.ps[i].pos].kind]}` : 'setting out'}`).join('. ');
  return <svg className="pr-board" viewBox={`0 0 ${W} ${h}`} role="img" aria-label={`The road, ${steps} steps to Home. ${says}.`}>
    <path d={trail(pts)} className="pr-verge" /><path d={trail(pts)} className="pr-road" />
    {g.road.map((s, i) => { const I = ICON[s.kind], [x, y] = pts[i], r = s.kind === 'home' ? 23 : R, z = s.kind === 'home' ? 24 : 17;
      return <g key={i} className={`pr-step ${s.kind}${ahead.includes(i) ? ' ahead' : ''}`}>{ahead.includes(i) && <circle cx={x} cy={y} r={r + 5} className="pr-halo" />}<circle cx={x} cy={y} r={r} /><I x={x - z / 2} y={y - z / 2} width={z} height={z} strokeWidth={2} /></g>; })}
    {g.ps.map((p, i) => { const [x, y] = pts[p.pos], here = g.ps.flatMap((q, k) => (q.pos === p.pos ? [k] : [])), k = here.indexOf(i);
      return <g key={i} className="pr-tok" style={{ transform: `translate(${x + (k - (here.length - 1) / 2) * 13}px, ${y - (p.pos === steps ? 24 : 18)}px)` }}><circle r={9} style={{ stroke: COLOURS[i] }} /><text y={4} textAnchor="middle" style={{ fill: COLOURS[i] }}>{SHAPES[i]}</text></g>; })}
  </svg>;
}
const Got = ({ fruit, treasure }: { fruit: Fruit[]; treasure?: boolean }) => <ul className="pr-got" aria-label="You picked">{fruit.map((f, i) => <li key={i}>{f}</li>)}{treasure && <li className="gem">Treasure in heaven</li>}</ul>;

type Kit = { feet: string; brings: string };
const packFor = (i: number, seed: number): Kit => ({ feet: FEET[(seed + i) % FEET.length], brings: BRINGS[(Math.floor(seed / 7) + i * 5) % BRINGS.length] });
type Opts = { len: P.Length; marks: boolean; group: boolean };
const ASK = { help: 'Whose bag will you carry for a while?', give: 'Your lunch is far too big. Who gets half?', welcome: "You're Home with a day to spare. Who will you cheer on?" };
const CITE = { help: ROAD_CITES.help, give: ROAD_CITES.give, forgive: ROAD_CITES.forgive, welcome: ROAD_CITES.together };
const DID = { help: 'carried a bag for', give: 'shared lunch with', forgive: 'forgave', welcome: 'cheered on' };

export function PilgrimsRoad({ onExit }: { onExit: () => void }) {
  const [names, setNames] = useState<string[] | null>(null);
  const [opts, setOpts] = useState<Opts>({ len: 'short', marks: false, group: false });
  const [kits, setKits] = useState<Kit[]>([]);
  const [g, setG] = useState<P.Road | null>(null);
  const [lots, setLots] = useState<[number, number] | null>(null);
  const [landed, setLanded] = useState<P.Landed | null>(null);
  const [done, setDone] = useState<{ text: string; fruit: Fruit[]; treasure?: boolean; cite?: { ref: string; quote: string } } | null>(null);
  const [idea, setIdea] = useState<Way | null>(null); // what the group chose at a fork
  const [alone, setAlone] = useState(false); // the traveller said no, and chooses for themselves
  const [log, setLog] = useState<string[]>([]);
  const [say, region] = useAnnounce();
  const head = useRef<HTMLHeadingElement>(null);
  const players = names ? seats(names, 2) : [], solo = names?.length === 1;
  const top = () => scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' });
  const clear = () => { setLots(null); setLanded(null); setDone(null); setIdea(null); setAlone(false); };
  const lobby = (n: string[]) => { const s = newSeed(); setNames(n); setKits(seats(n, 2).map((_, i) => packFor(i, s % 10000))); setG(null); setLog([]); clear(); top(); };
  const go = (n = players.length) => { clear(); setLog([]); setG(P.setOut(n, newSeed(), opts)); top(); };
  const step = landed ? `${g?.day}-${g?.turn}-${done ? 2 : idea ? 1 : alone ? 3 : 0}` : '';
  // Move focus to what just happened, and bring the whole card clear of the tab bar (or its top, if it is taller than the screen).
  useEffect(() => {
    const h = head.current, card = h?.closest('.pr-event'); if (!step || !h || !card) return;
    h.focus({ preventScroll: true });
    card.scrollIntoView({ block: card.getBoundingClientRect().height > innerHeight - 220 ? 'start' : 'end', behavior: reduced() ? 'auto' : 'smooth' });
  }, [step]);

  const walks = useRef<HTMLDivElement>(null);
  useEffect(() => { if (lots) walks.current?.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' }); }, [lots]);

  // The computer takes its whole turn at once, and says what it did in a line.
  useEffect(() => {
    if (!g || !solo || g.over || g.turn === 0) return;
    const t = window.setTimeout(() => {
      const me = players[g.turn]; let n = g, line = '';
      if (P.isHome(g, g.turn)) n = P.welcome(g);
      else { const r = P.walk(g, P.botLot(g, P.drawTwo(g))); n = r.g; line = r.card ? `${me} ${r.card.story}.` : r.mark ? `${me} reached ${r.mark.name.replace(/^The /, 'the ')}.` : r.kind === 'rest' ? `${me} had a rest.` : r.kind === 'home' ? `${me} got Home.` : ''; if (r.company.length) line += ` ${me} is walking with ${r.company.map((i) => (i ? players[i] : 'you')).join(' and ')}. Love for everyone there.`; }
      const todo = n.todo;
      if (todo?.do === 'choose') { const o = P.botChoice(n); n = P.choose(n, o); line = `${line} ${me} ${DID[todo.why]} ${o ? players[o] : 'you'}${todo.prompt ? ` for ${todo.prompt}` : ''}.`; }
      else if (todo?.do === 'real') { n = P.real(n); line = `${line} ${me} had a good think.`; }
      else if (todo?.do === 'fork') { const ws: Way[] = todo.fork === 'calling' ? CALLINGS : ROADS, w = ws[(g.seed + g.turn) % ws.length]; n = P.takeWay(n, w.id); line = `${line} ${me} chose ${w.name.toLowerCase()}.`; }
      play('tap'); say(line.trim()); setLog((l) => [...l, line.trim()].slice(-2)); setG(P.pass(n));
    }, BOT_MS);
    return () => window.clearTimeout(t);
  });

  const help = <><p>Everyone gets the same number of days. Each day, draw two lots and choose which one to walk. The board shows where each one takes you.</p>
    <p>Every step grows fruit: the nine in Galatians 5:22–23. Help, forgive or give, and the other person gets one too. Catch someone up and everyone on that step gets a Love. All nine kinds make a full basket, worth three more.</p>
    <p>Everyone stops at the two forks to choose a calling and a road. No choice is worth more than another. When the last sun sets, everyone is Home, however far they walked. Most fruit is the most fruitful journey, and treasure in heaven settles a tie.</p>
    <p><b>Pilgrim mode</b> adds places from John Bunyan's <i>The Pilgrim's Progress</i>. In <b>Group decides</b>, everyone else chooses for you at the forks, and you can say no once.</p></>;
  const frame = (body: ReactNode) => <GameFrame title="Pilgrim's Road" gam="GAM-027" onExit={onExit} help={help}>{region}{body}</GameFrame>;

  if (!names) return frame(<Players min={2} max={6} solo="Play the computer" onStart={lobby} intro={<><Kicker>A whole life, one step at a time</Kicker><p className="res-note">Lost suitcases, surprise altos and year 14 of the building fund. It isn't a race. Everyone gets Home.</p>
    <div className="seg" role="group" aria-label="How long?">{([['short', 'Short, 8 days each'], ['long', 'Long, 12 days each']] as const).map(([v, l]) => <button key={v} aria-pressed={opts.len === v} onClick={() => setOpts({ ...opts, len: v })}>{l}</button>)}</div>
    <div className="settings-list"><label className="row-toggle"><input type="checkbox" checked={opts.marks} onChange={(e) => setOpts({ ...opts, marks: e.target.checked })} /> Pilgrim mode: Bunyan's landmarks</label>
      <label className="row-toggle"><input type="checkbox" checked={opts.group} onChange={(e) => setOpts({ ...opts, group: e.target.checked })} /> Group decides at the forks</label></div></>} />);

  if (!g) return frame(<section className="glass pr-pack"><h2 className="quiz-title">Pack your bag</h2><p className="res-note left">It makes no difference. It just matters.</p>
    {players.map((n, i) => (!solo || i === 0) && <fieldset key={n}><legend><Token p={i} small /> {n}</legend>
      <label>Wearing<select value={kits[i].feet} onChange={(e) => setKits(kits.map((k, j) => (j === i ? { ...k, feet: e.target.value } : k)))}>{FEET.map((x) => <option key={x}>{x}</option>)}</select></label>
      <label>Bringing<select value={kits[i].brings} onChange={(e) => setKits(kits.map((k, j) => (j === i ? { ...k, brings: e.target.value } : k)))}>{BRINGS.map((x) => <option key={x}>{x}</option>)}</select></label></fieldset>)}
    <button className="btn-sunset lobby-btn" onClick={() => { tap(); play('success'); go(); }}>Set out</button></section>);

  if (g.over) { const best = P.mostFruitful(g.ps).map((i) => players[i]);
    return frame(<Podium game="pilgrim" computer={solo} title="Pilgrim's Road" unit="fruit" scores={players.map((n, i) => [n, P.score(g.ps[i])])} winners={best} onRematch={() => go()} onRevenge={solo ? undefined : (f) => lobby(startingWith(names, f))}
      note={<><Reveal refText={ROAD_CITES.home.ref} quote={ROAD_CITES.home.quote}><p className="kicker">Everyone got Home</p><p className="res-note left">That part was a gift. The fruit is just what grew on the way.</p></Reveal>
        {players.map((n, i) => { if (solo && i) return null; const s = P.lifeStory(n, g.ps[i], kits[i]);
          return <article key={n} className="glass pr-life"><h3><Token p={i} small /> {n === 'You' ? 'Your life story' : `${n}'s life story`}</h3><p>{s}</p>{P.fullBasket(g.ps[i]) && <p className="res-note left">A full basket: all nine fruits, for three more.</p>}
            <button className="btn-ghost" aria-label={n === 'You' ? 'Share your life story' : `Share ${n}'s life story`} onClick={() => void share(s)}><Share2 size={18} aria-hidden="true" />Share</button></article>; })}</>} />); }

  const p = g.turn, me = players[p], you = me === 'You', mine = !solo || p === 0, atHome = P.isHome(g, p), todo = landed?.g.todo;
  const now = landed ? landed.g : g;
  const finish = (n: P.Road, text: string, fruit: Fruit[], cite?: { ref: string; quote: string }, treasure = true) => { play('success'); tap(8); setLanded({ ...landed!, g: n }); setDone({ text, fruit, cite, treasure }); say(`${text} ${fruit.join(', ')}.`); };
  const walk = (lot: number) => { const r = P.walk(g, lot); tap(6); play('tap'); setLots(null); setLog([]); setLanded(r); const what = r.card?.line ?? r.mark?.line; say(`Step ${r.at}. ${P.KIND_NAME[r.kind]}. ${what ?? ''} ${r.got.length ? `${r.got.join(', ')}.` : ''}`); };
  const cheer = () => { const n = P.welcome(g); setLog([]); setLanded({ g: n, at: n.ps[p].pos, kind: 'home', got: [], company: [] }); };
  const take = (w: Way) => finish(P.takeWay(landed!.g, w.id), `${w.name}. ${w.line}`, [w.fruit], w);
  const nextUp = () => { const n = P.pass(landed!.g); clear(); setG(n); top(); };
  const title = (t: string) => <h2 ref={head} tabIndex={-1} className="quiz-title">{t}</h2>;

  const event = () => {
    if (!landed) return null;
    const company = landed.company.length > 0 && <p className="res-note left">You've caught up with {landed.company.map((i) => players[i]).join(' and ')}. A Love for everyone on this step.</p>;
    const onward = <button className="btn-sunset lobby-btn" onClick={nextUp}>{solo ? 'Walk on' : g.day === P.LENGTHS[g.len].days && p === players.length - 1 ? 'The sun sets' : `Pass to ${players[(p + 1) % players.length]}`}</button>;
    if (done) return <>{title(done.text)}<Got fruit={done.fruit} treasure={done.treasure} />{done.cite && <Reveal refText={done.cite.ref} quote={done.cite.quote} />}{onward}</>;
    if (todo?.do === 'choose') return <><Kicker>{todo.why === 'welcome' ? 'Home' : P.KIND_NAME[todo.why]}</Kicker>{title(todo.why === 'forgive' ? `Forgive someone for ${todo.prompt}` : ASK[todo.why])}{company}
      <div className="answers">{players.map((n, i) => i !== p && <button key={n} className="answer pr-who" onClick={() => finish(P.choose(landed.g, i), `${me} ${DID[todo.why]} ${n}${todo.prompt ? ` for ${todo.prompt}` : ''}.`, [P.fruitFor(todo.why)], CITE[todo.why])}><Token p={i} />{n}</button>)}</div>
      <p className="res-note left">{P.fruitFor(todo.why)} for both of you, and treasure for {you ? 'you' : me}.</p></>;
    if (todo?.do === 'real') return <><Kicker>Real Life</Kicker>{title(todo.prompt)}{company}<p className="res-note left">Answer it, or don't. The fruit is the same.</p>
      <div className="res-acts">{(['Pass', 'Answered'] as const).map((l) => <button key={l} className={l === 'Pass' ? 'btn-ghost' : 'btn-sunset'} onClick={() => finish(P.real(landed.g), l === 'Pass' ? 'Kept that one. Fair enough.' : 'Thanks for telling us.', ['Faithfulness'], ROAD_CITES.real, false)}>{l}</button>)}</div></>;
    if (todo?.do === 'fork') { const ways: Way[] = todo.fork === 'calling' ? CALLINGS : ROADS, group = opts.group && !solo && !alone;
      if (idea) return <><Kicker>The group has decided</Kicker>{title(`${me}, it's ${idea.name.toLowerCase()}. Happy?`)}<p className="res-note left">{idea.line}</p><div className="res-acts"><button className="btn-ghost" onClick={() => { setLanded({ ...landed, g: P.sayNo(landed.g) }); setIdea(null); setAlone(true); }}>No (once a game)</button><button className="btn-sunset" onClick={() => take(idea)}>Go on then</button></div></>;
      return <><Kicker>{P.KIND_NAME[todo.fork]}</Kicker>{title(group ? `Everyone but ${me}: you choose` : todo.fork === 'calling' ? 'What are you good at?' : 'Which road will you take?')}{company}
        <div className="answers">{ways.map((w) => <button key={w.id} className="answer pr-way" onClick={() => { if (group && now.ps[p].veto) { tap(); setIdea(w); } else take(w); }}><b>{w.name}</b><span>{w.line}</span></button>)}</div>
        <p className="res-note left">No wrong answers. They're all worth the same.</p></>; }
    const c = landed.card ?? landed.mark, cite = c ?? (landed.kind === 'rest' ? ROAD_CITES.rest : ROAD_CITES.treasure);
    return <><Kicker>{landed.mark ? landed.mark.name : P.KIND_NAME[landed.kind]}</Kicker>{title(c?.line ?? (landed.kind === 'rest' ? 'You sat down. The road waited.' : `Home, with ${P.LENGTHS[g.len].days - g.day || 'no'} day${P.LENGTHS[g.len].days - g.day === 1 ? '' : 's'} to spare. Kettle's on.`))}
      <Got fruit={landed.got} treasure={landed.kind === 'rest'} />{company}<Reveal refText={cite.ref} quote={cite.quote} />{onward}</>;
  };

  return frame(<>
    <Seat names={players} turn={p} extra={(i) => `${P.score(now.ps[i])}`} />
    <p className="res-note">Day {g.day} of {P.LENGTHS[g.len].days}{mine && P.missing(now.ps[p]).length ? ` · ${you ? 'You still need' : `${me} still needs`} ${P.missing(now.ps[p]).length} of the nine` : ''}</p>
    <Board g={now} names={players} ahead={lots ? lots.map((l) => P.landing(g, p, l)) : []} />
    {log.length > 0 && !landed && <div className="ask-log">{log.map((l) => <p key={l}>{l}</p>)}</div>}
    {landed ? <section className="glass pr-event">{event()}</section>
      : !mine ? <p className="res-note">{me} is walking…</p>
      : atHome ? <button className="btn-sunset lobby-btn" onClick={cheer}>{you ? "You're Home. Cheer someone on" : `${me} is Home. Cheer someone on`}</button>
      : lots ? <div ref={walks} className="pr-walks" role="group" aria-label={`${me} drew ${lots[0]} and ${lots[1]}. Which will you walk?`}>{lots.map((l) => { const at = P.landing(g, p, l), k = g.road[at].kind, I = ICON[k], with_ = g.ps.flatMap((q, i) => (i !== p && q.pos === at && k !== 'home' ? [players[i]] : []));
          return <button key={l} className="answer pr-walk" onClick={() => walk(l)}><b><span className="sr-only">Walk </span>{l}</b><I size={22} aria-hidden="true" /><span>{g.road[at].mark !== undefined ? LANDMARKS[g.road[at].mark].name : P.KIND_NAME[k]}{with_.length > 0 && <small>with {with_.join(' and ')}</small>}</span></button>; })}</div>
      : <button className="btn-sunset lobby-btn" onClick={() => { const two = P.drawTwo(g); tap([6, 30, 6]); play('tap'); setLots(two); say(`${me} drew ${two[0]} and ${two[1]}. Choose one to walk.`); }}>{you ? 'Draw two lots' : `${me}: draw two lots`}</button>}
  </>);
}
