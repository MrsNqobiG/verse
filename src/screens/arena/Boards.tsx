// The boards (GAM-008): players, then nations. Points and pride only (LEG-031).
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { BookOpen, Crown, Globe, Trophy } from 'lucide-react';
import { Head, Seg } from '../../ui/kit';
import { GAMES } from '../games';
import { COUNTRY_CODES, countryName } from '../../lib/connect/countries';
import { duelTitle, keyOf } from '../../lib/arena/duel';
import { flag, handleName } from '../../lib/arena/names';
import { MIN_PLAYERS, cupGame, hours, places, ptsFor, rankLands, studyBoard, weekEnds, weekId, weekNo, type Land, type StudyLand } from '../../lib/arena/season';
import { myRow, studyLands, topLands, topPlayers, type Card, type Row } from '../../lib/arena/cloud';

type Loaded<T> = { v: T | null; failed: boolean; retry: () => void };
function useLoad<T>(load: () => Promise<T>, deps: unknown[]): Loaded<T> {
  const [v, setV] = useState<T | null>(null), [failed, setFailed] = useState(false), [n, setN] = useState(0);
  useEffect(() => {
    let live = true; setV(null); setFailed(false);
    load().then((x) => live && setV(x)).catch(() => live && setFailed(true));
    return () => { live = false; };
  }, [...deps, n]);
  return { v, failed, retry: () => setN(n + 1) };
}
function Show<T>({ l, empty, children }: { l: Loaded<T[]>; empty: ReactNode; children: (v: T[]) => ReactNode }) {
  if (l.failed) return <div className="glass ar-card" role="alert"><p>The board didn't load. Check your signal.</p><button className="btn-ghost block" onClick={l.retry}>Try again</button></div>;
  if (!l.v) return <div className="ar-skel" role="status"><span className="sr-only">Loading the board…</span><i /><i /><i /><i /></div>;
  return l.v.length ? <>{children(l.v)}</> : <p className="empty">{empty}</p>;
}
const BOARDS = [{ id: 'all', title: 'All games' }, ...GAMES.map((g) => ({ id: keyOf(g.id), title: g.title }))];
const Pick = ({ value, onChange }: { value: string; onChange: (v: string) => void }) => <label className="ar-pick"><span className="sr-only">Which game</span>
  <select className="field2" value={value} onChange={(e) => onChange(e.target.value)}>{BOARDS.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}</select></label>;
const num = (n: number) => n.toLocaleString('en-GB');

type Item = { id: string; place: number; mark: string; name: string; sub?: string; value: string; share: number; me?: boolean };
/** First three as worlds hanging over the board, the rest as a list. One ordered list for screen readers. */
function Ranks({ items, label }: { items: Item[]; label: string }) {
  return <ol className="ar-ranks" aria-label={label}>{items.map((x, i) => <li key={x.id} className={`${i < 3 ? `orb o${i + 1}` : 'line'}${x.me ? ' me' : ''}`} style={{ ['--share' as string]: x.share, ['--d' as string]: `${Math.min(i, 12) * 40}ms` }}>
    <span className="pl"><span className="sr-only">Place </span>{x.place}</span>
    <span className="globe" aria-hidden="true">{x.mark}</span>
    <span className="nm"><b>{x.name}</b>{x.me ? <small>You</small> : x.sub ? <small>{x.sub}</small> : null}</span>
    <b className="vl">{x.value}</b>
  </li>)}</ol>;
}

export function Players({ card }: { card: Card }) {
  const [when, setWhen] = useState<'week' | 'all'>('week');
  const [where, setWhere] = useState<'world' | 'home'>('world');
  const [board, setBoard] = useState('all');
  const season = when === 'all' ? 'all' : weekId(), cc = where === 'home' ? card.cc : '';
  const rows = useLoad<Row[]>(() => topPlayers(season, board, cc), [season, board, cc, card.board, card.n]);
  const me = useLoad(() => myRow(season, card.pid, board), [season, board, card.board, card.n]);
  const items = useMemo(() => {
    const list = rows.v ?? [], vals = list.map((r) => ptsFor(r.pts, board)), pl = places(vals);
    return list.map((r, i): Item => ({ id: r.pid, place: pl[i], mark: flag(r.cc), name: handleName(r.h), sub: countryName(r.cc), value: num(vals[i]), share: vals[i] / vals[0], me: r.pid === card.pid }));
  }, [rows.v]);
  const listed = items.some((x) => x.me);
  return <>
    <Seg label="Season" value={when} onChange={setWhen} options={[{ id: 'week', label: 'This week' }, { id: 'all', label: 'All time' }]} />
    <div className="ar-filters"><Pick value={board} onChange={setBoard} />
      {card.cc && <button className="chip" aria-pressed={where === 'home'} onClick={() => setWhere(where === 'home' ? 'world' : 'home')}>{flag(card.cc)} {countryName(card.cc)} only</button>}</div>
    <Show l={rows} empty="Nobody's on this board yet. One finished game and it's yours.">{() => <Ranks items={items} label="Players" />}</Show>
    {rows.v && !listed && (me.v ? <p className="ar-mine"><b>{num(me.v.place)}</b><span>{flag(card.cc)} {handleName(card)}<small>You, in the world</small></span><b>{num(ptsFor(me.v.row.pts, board))}</b></p>
      : <p className="hint">{card.board ? 'Finish any game to get on this board. A won duel is worth five.' : "You've kept yourself off the leaderboard. You can still watch."}</p>)}
  </>;
}

const left = (t: number) => { const h = Math.max(1, Math.ceil((t - Date.now()) / 36e5)); return h > 48 ? `${Math.ceil(h / 24)} days left` : `${h} ${h === 1 ? 'hour' : 'hours'} left`; };
const land = (v: { cc: string; value: number; n: number }[], home: string, unit: (x: { value: number }) => string): Item[] => {
  const pl = places(v.map((x) => x.value));
  return v.map((x, i) => ({ id: x.cc, place: pl[i], mark: flag(x.cc), name: countryName(x.cc), sub: `${num(x.n)} ${x.n === 1 ? 'player' : 'players'}`, value: unit(x), share: x.value / v[0].value, me: false, ...(x.cc === home ? { sub: 'Your country' } : {}) }));
};

export function Nations({ card, onPlay }: { card: Card; onPlay: () => void }) {
  const wk = weekNo(), cup = cupGame(wk);
  const [when, setWhen] = useState<'week' | 'all'>('week');
  const [board, setBoard] = useState(keyOf(cup));
  const [by, setBy] = useState<'total' | 'each'>('total');
  const season = when === 'all' ? 'all' : weekId(wk);
  const lands = useLoad<Land[]>(() => topLands(season, board, by === 'each' ? 676 : 50), [season, board, by]); // per player, the leader may be far down the totals, so every possible two-letter code is asked for
  const champ = useLoad<Land[]>(() => topLands(weekId(wk - 1), cupGame(wk - 1), 1), []);
  const study = useLoad<StudyLand[]>(() => studyLands(weekId(wk)), []);
  const ranked = useMemo(() => rankLands((lands.v ?? []).filter((l) => COUNTRY_CODES.includes(l.cc)), board, by).slice(0, 50), [lands.v, by]);
  const books = useMemo(() => studyBoard(study.v ?? []), [study.v]);
  return <>
    <section className="ar-cup" aria-labelledby="cup">
      <p className="kicker"><Trophy size={14} aria-hidden="true" /> Nations Cup · {left(weekEnds(wk))}</p>
      <h2 id="cup" className="ar-big">{duelTitle(cup)}</h2>
      <p>One game a week, every country on the table. Every point you win in {duelTitle(cup)} goes to {card.cc ? countryName(card.cc) : 'your country, once you pick one'}.</p>
      {champ.v?.[0] && ptsFor(champ.v[0].pts, cupGame(wk - 1)) > 0 && <p className="ar-champ"><Crown size={16} aria-hidden="true" />Last week: {flag(champ.v[0].cc)} {countryName(champ.v[0].cc)} won {duelTitle(cupGame(wk - 1))}</p>}
      <button className="btn-sunset block" onClick={onPlay}>Play for {card.cc ? countryName(card.cc) : 'points'}</button>
    </section>
    <Head icon={Globe} title="Country standings" info={`Total adds up everyone's points. Per player divides them by how many people played, so a small country has a fair shot. Per player needs at least ${MIN_PLAYERS} players.`} />
    <Seg label="Season" value={when} onChange={setWhen} options={[{ id: 'week', label: 'This week' }, { id: 'all', label: 'All time' }]} />
    <div className="ar-filters"><Pick value={board} onChange={setBoard} /><button className="chip" aria-pressed={by === 'each'} onClick={() => setBy(by === 'each' ? 'total' : 'each')}>Per player</button></div>
    <Show l={{ ...lands, v: lands.v && ranked }} empty={by === 'each' ? `No country has ${MIN_PLAYERS} players here yet.` : 'No country has a point here yet. Be the first flag up.'}>{(v) => <Ranks label="Countries" items={land(v, card.cc, (x) => num(x.value))} />}</Show>
    <Head icon={BookOpen} title="Time in the Word" info={`Focus session minutes this week, added up by country. Nobody's own minutes are ever shown, and a country appears once ${MIN_PLAYERS} people have studied.`} />
    <Show l={{ ...study, v: study.v && books }} empty="Countries show up here once a few people have finished a focus session this week.">{(v) => <Ranks label="Study time by country" items={land(v.map((x) => ({ cc: x.cc, n: x.n, value: x.min })), card.cc, (x) => hours(x.value))} />}</Show>
  </>;
}
