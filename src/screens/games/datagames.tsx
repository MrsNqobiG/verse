// The data games: Connect the Verses (GAM-065), Where in the Bible? (GAM-055), Word Detective (GAM-066) and
// Sword Drill (GAM-049, one phone; live 1v1 waits on online rooms). All content comes from openly licensed data
// (scripts/data-games.mjs) and each game shows its sources line. The map answers by tap, by arrow keys, or from a list.
import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { BookOpen } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { GameFrame, Players, Podium, Kicker, Pass, ScoreStrip, useAnnounce, type Score } from './kit';
import { tap } from '../../ui/kit';
import { play } from '../../lib/sound';
import { newSeed } from '../../lib/games/lots';
import { readHref } from '../../lib/games/cite';
import { BOOKS } from '../../lib/bible';
import { startingWith } from '../../lib/games/party';
import * as D from '../../lib/games/datagames';
import { SWORD } from '../../lib/games/content/cards';

type Props = { onExit: () => void };
const Sources = ({ text }: { text: string }) => <p className="data-src">{text}</p>;
function ReadLink({ refText }: { refText: string }) {
  const go = useNavigate();
  return <button className="btn-ghost res-ref" onClick={() => go(readHref(refText))}><BookOpen size={18} aria-hidden="true" />Read {refText}</button>;
}

// ------------------------------------------------------------------ Connect the Verses ----------
export function ConnectVerses({ onExit }: Props) {
  const [seed, setSeed] = useState(newSeed);
  const round = useMemo(() => D.connectRound(seed, 6), [seed]);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<string[]>([]);
  const [checked, setChecked] = useState(false);
  const [total, setTotal] = useState(0);
  const [say, region] = useAnnounce();
  const q = round[i];
  const restart = () => { setSeed(newSeed()); setI(0); setPicked([]); setChecked(false); setTotal(0); };
  const help = <><p>Here is a verse. Three of the six verses below are its cross references: the links Bible readers make most often between them. Pick the three.</p>
    <p>Two points for each real link, minus one for a wrong one.</p><p>{D.CONNECT_DATA.source}</p></>;
  if (i >= round.length) return <GameFrame title="Connect the Verses" gam="GAM-065" onExit={onExit} help={help}>
    <Podium game="connect" title="Connect the Verses" scores={[['', total]]} onRematch={restart} note={<Sources text={D.CONNECT_DATA.source} />} /></GameFrame>;
  const res = D.connectScore(q, picked);
  const isLink = (r: string) => q.card.links.some((l) => l.ref === r);
  const check = () => { setChecked(true); setTotal(total + res.points); play(res.good === 3 && !res.bad ? 'achievement' : res.good ? 'success' : 'error'); say(`${res.good} of 3 links found${res.bad ? `, ${res.bad} wrong` : ''}. ${res.points} points.`); };
  return <GameFrame title="Connect the Verses" gam="GAM-065" onExit={onExit} help={help}>
    {region}
    <p className="res-note">Verse {i + 1} of {round.length} · {total} points</p>
    <section className="glass cv-anchor"><Kicker>{q.card.ref}</Kicker><blockquote>“{q.card.text}”</blockquote></section>
    <p className="lobby-h">Which three verses link to it?</p>
    <ul className="cv-opts">{q.options.map((o) => {
      const on = picked.includes(o.ref);
      const state = checked ? (isLink(o.ref) ? 'cv-yes' : on ? 'cv-no' : '') : '';
      return <li key={o.ref}><button className={`cv-opt ${state}`} aria-pressed={on} disabled={checked || (!on && picked.length >= 3)}
        aria-label={`${o.ref}: ${o.text}${checked ? (isLink(o.ref) ? '. A link.' : on ? '. Not a link.' : '') : ''}`} onClick={() => { tap(4); setPicked((p) => (p.includes(o.ref) ? p.filter((r) => r !== o.ref) : p.length < 3 ? [...p, o.ref] : p)); }}>
        <b>{o.ref}</b><span>{o.text}</span>{state && <em className="cv-tag" aria-hidden="true">{isLink(o.ref) ? 'A link' : 'Not a link'}</em>}</button></li>;
    })}</ul>
    {!checked ? <button className="btn-sunset lobby-btn" disabled={picked.length !== 3} onClick={check}>{picked.length === 3 ? 'Check my links' : `Pick ${3 - picked.length} more`}</button>
      : <div className="res-acts"><ReadLink refText={q.card.ref} /><button className="btn-sunset" onClick={() => { setI(i + 1); setPicked([]); setChecked(false); }}>Next verse</button></div>}
    <Sources text={D.CONNECT_DATA.source} />
  </GameFrame>;
}

// ------------------------------------------------------------------ Where in the Bible? ----------
/** The Holy Land close up, in the same map units. */
const ZA = D.toXY({ lat: 33.9, lon: 33.6 }), ZB = D.toXY({ lat: 29.4, lon: 37.4 });
const ZOOM = `${ZA.x} ${ZA.y} ${ZB.x - ZA.x} ${ZB.y - ZA.y}`;
const ZK = (ZB.x - ZA.x) / D.PLACE_DATA.width;
const WIDE = { x0: 0, y0: 0, x1: D.PLACE_DATA.width, y1: D.PLACE_DATA.height }, CLOSE = { x0: ZA.x, y0: ZA.y, x1: ZB.x, y1: ZB.y };
function BibleMap({ pin, answer, onPin, label, zoom }: { pin: { x: number; y: number } | null; answer?: D.Place; onPin?: (x: number, y: number) => void; label: string; zoom?: boolean }) {
  const ref = useRef<SVGSVGElement>(null);
  const k = zoom ? ZK : 1;
  // The marker never leaves the part of the map on screen, and comes back into view when the view changes.
  const view = zoom ? CLOSE : WIDE;
  const inView = (p: { x: number; y: number }) => ({ x: Math.min(view.x1, Math.max(view.x0, p.x)), y: Math.min(view.y1, Math.max(view.y0, p.y)) });
  const [spot, setCur] = useState({ x: D.PLACE_DATA.width * 0.58, y: D.PLACE_DATA.height * 0.62 });
  const cur = useMemo(() => inView(spot), [spot, zoom]);
  const down = (e: PointerEvent<SVGSVGElement>) => {
    if (!onPin || !ref.current) return;
    const m = ref.current.getScreenCTM(); if (!m) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    setCur({ x: p.x, y: p.y }); onPin(p.x, p.y);
  };
  const key = (e: KeyboardEvent<SVGSVGElement>) => {
    if (!onPin) return;
    const step = (e.shiftKey ? 16 : 4) * k, moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (moves[e.key]) { e.preventDefault(); setCur(inView({ x: cur.x + moves[e.key][0], y: cur.y + moves[e.key][1] })); }
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPin(cur.x, cur.y); }
  };
  const a = answer ? D.toXY(answer) : null;
  const near = useMemo(() => { const g = D.fromXY(cur.x, cur.y); return D.PLACE_DATA.places.map((p) => [p, D.km(p, g)] as const).sort((x, y) => x[1] - y[1])[0]; }, [cur]);
  return <svg ref={ref} className="bmap" viewBox={zoom ? ZOOM : `0 0 ${D.PLACE_DATA.width} ${D.PLACE_DATA.height}`} onPointerDown={down} onKeyDown={key}
    tabIndex={onPin ? 0 : undefined} role={onPin ? 'application' : 'img'}
    aria-label={onPin ? `${label}. Arrow keys move the marker, Shift moves it further, Enter drops the pin. Marker is near ${near[0].name}, about ${Math.round(near[1])} km away.` : label}>
    <rect width="100%" height="100%" className="bmap-sea" />
    <path d={D.PLACE_DATA.land} className="bmap-land" />
    <path d={D.PLACE_DATA.lakes} className="bmap-sea" />
    {onPin && !pin && <g className="bmap-cur" aria-hidden="true"><circle cx={cur.x} cy={cur.y} r={5 * k} /><path d={`M${cur.x - 9 * k} ${cur.y}H${cur.x + 9 * k}M${cur.x} ${cur.y - 9 * k}V${cur.y + 9 * k}`} /></g>}
    {pin && a && <line x1={pin.x} y1={pin.y} x2={a.x} y2={a.y} className="bmap-line" />}
    {pin && <circle cx={pin.x} cy={pin.y} r={4.5 * k} className="bmap-pin" />}
    {a && <g><circle cx={a.x} cy={a.y} r={5 * k} className="bmap-ans" /><text x={a.x + 7 * k} y={a.y - 5 * k} className="bmap-t" style={{ fontSize: 9 * k }}>{answer!.name}</text></g>}
  </svg>;
}
export function WhereInBible({ onExit }: Props) {
  const [seed, setSeed] = useState(newSeed);
  const round = useMemo(() => D.placesRound(seed, 6), [seed]);
  const [i, setI] = useState(0);
  const [pin, setPin] = useState<{ x: number; y: number } | null>(null);
  const [list, setList] = useState(false);
  const [zoom, setZoom] = useState(false);
  const [total, setTotal] = useState(0);
  const [last, setLast] = useState<{ d: number; pts: number } | null>(null);
  const [say, region] = useAnnounce();
  const q = round[i];
  const restart = () => { setSeed(newSeed()); setI(0); setPin(null); setTotal(0); setLast(null); };
  const answer = (x: number, y: number) => {
    const d = D.km(D.fromXY(x, y), q.place), pts = D.placePoints(d);
    setPin({ x, y }); setZoom(false); setLast({ d, pts }); setTotal(total + pts); tap(8); play(pts > 600 ? 'achievement' : pts > 150 ? 'success' : 'tap');
    say(`${Math.round(d)} km from ${q.place.name}. ${pts} points.`);
  };
  const help = <><p>Read the verse, then drop a pin where it happened. The closer you are, the more you score: 1,000 for a direct hit.</p>
    <p>Tap the map, or focus it and use the arrow keys and Enter. Prefer words? Choose a distance and direction from a list instead.</p><p>{D.PLACE_DATA.source}</p></>;
  if (i >= round.length) return <GameFrame title="Where in the Bible?" gam="GAM-055" onExit={onExit} help={help}>
    <Podium game="where" title="Where in the Bible?" scores={[['', total]]} onRematch={restart} note={<Sources text={D.PLACE_DATA.source} />} /></GameFrame>;
  return <GameFrame title="Where in the Bible?" gam="GAM-055" onExit={onExit} help={help}>
    {region}
    <p className="res-note">Place {i + 1} of {round.length} · {total.toLocaleString('en-GB')} points</p>
    <section className="glass cv-anchor"><Kicker>Where is {q.place.name}?</Kicker><blockquote>“{q.place.text}”</blockquote><p className="res-note">{q.place.ref}</p></section>
    <div className="seg" role="radiogroup" aria-label="Map view"><button role="radio" aria-checked={!zoom} onClick={() => setZoom(false)}>Bible lands</button><button role="radio" aria-checked={zoom} onClick={() => setZoom(true)}>Holy Land close up</button></div>
    <BibleMap zoom={zoom} pin={pin} answer={pin ? q.place : undefined} onPin={pin || list ? undefined : answer} label={`Map of the Bible lands. Where is ${q.place.name}?`} />
    {!pin && <button className="btn-ghost lobby-btn" aria-pressed={list} onClick={() => setList(!list)}>{list ? 'Use the map' : 'Choose from a list instead'}</button>}
    {!pin && list && <div className="moves">{D.placeHints(q).map(({ place: c, text }) => <button key={text} className="chip pearl" onClick={() => answer(D.toXY(c).x, D.toXY(c).y)}>{text}</button>)}</div>}
    {pin && last && <div className="res-acts" aria-live="polite">
      <p className="res-note">{last.d < 5 ? 'Bang on.' : `${Math.round(last.d)} km away.`} {last.pts} points.</p>
      <button className="btn-sunset" onClick={() => { setI(i + 1); setPin(null); setLast(null); }}>Next place</button></div>}
    <Sources text={D.PLACE_DATA.source} />
  </GameFrame>;
}

// ------------------------------------------------------------------ Word Detective ----------
export function WordDetective({ onExit }: Props) {
  const [seed, setSeed] = useState(newSeed);
  const words = useMemo(() => D.wordRound(seed, 3), [seed]);
  const [wi, setWi] = useState(0);
  const [ci, setCi] = useState(0);
  const [got, setGot] = useState<number | null>(null);
  const [total, setTotal] = useState(0);
  const [tries, setTries] = useState<number[]>([]);
  const [say, region] = useAnnounce();
  const help = <><p>Follow one Hebrew or Greek word through the Bible. Each verse is in the Berean Standard Bible. Tap the English word or phrase that translates it.</p>
    <p>Watch how the same word comes out differently: kindness, mercy, loyalty. That is the case you are cracking.</p><p>{D.WORD_DATA.source}</p></>;
  if (wi >= words.length) return <GameFrame title="Word Detective" gam="GAM-066" onExit={onExit} help={help}>
    <Podium game="words" title="Word Detective" scores={[['', total]]} onRematch={() => { setSeed(newSeed()); setWi(0); setCi(0); setTotal(0); setGot(null); setTries([]); }} note={<Sources text={D.WORD_DATA.source} />} /></GameFrame>;
  const w = words[wi], cases = w.cases.slice(0, 4), c = cases[ci], win = D.windowOf(c);
  const pick = (k: number) => {
    if (got !== null) return;
    const r = D.tryWord(win.hits, k, tries.length);
    if (r.right) { setGot(k); setTotal(total + r.points); play('success'); tap(8); say(`Yes: ${win.words[k]}. ${r.points} points.`); }
    else { setTries([...tries, k]); play('error'); say(`Not "${win.words[k]}".`); if (r.over) { setGot(win.at); say(`It was "${c.gloss}".`); } }
  };
  const next = () => { setGot(null); setTries([]); if (ci + 1 < cases.length) setCi(ci + 1); else { setCi(0); setWi(wi + 1); } };
  return <GameFrame title="Word Detective" gam="GAM-066" onExit={onExit} help={help}>
    {region}
    <p className="res-note">Word {wi + 1} of {words.length} · clue {ci + 1} of {cases.length} · {total} points</p>
    <section className="glass wd-word">
      <Kicker>{w.language === 'hebrew' ? 'Hebrew' : 'Greek'} · {w.id}</Kicker>
      <p className="wd-lemma" lang={w.language === 'hebrew' ? 'he' : 'el'} dir={w.language === 'hebrew' ? 'rtl' : 'ltr'}>{w.lemma}</p>
      <p className="wd-tr">{w.translit} · “{w.meaning}”</p>
      <p className="res-note">Found in {w.total} verses in the chapters we searched.</p>
    </section>
    <p className="lobby-h">Which words translate <i>{w.translit}</i> in {c.ref}?</p>
    <p className="wd-verse">{win.cutStart && '… '}{win.words.map((x, k) => {
      const state = got !== null && win.hits.includes(k) ? 'hit' : tries.includes(k) ? 'miss' : '';
      return <button key={k} className={`wd-w ${state}`} disabled={got !== null || tries.includes(k)} onClick={() => pick(k)}>{x}</button>;
    })}{win.cutEnd && ' …'}</p>
    {got !== null && <div className="res-acts" aria-live="polite">
      <p className="res-note">Here, {w.translit} is “{c.gloss}”.{ci + 1 === cases.length ? ` So far: ${[...new Set(cases.map((x) => x.gloss.toLowerCase()))].join(', ')}.` : ''}</p>
      <ReadLink refText={c.ref} />
      <button className="btn-sunset" onClick={next}>{ci + 1 < cases.length ? 'Next clue' : wi + 1 < words.length ? 'Next word' : 'Finish'}</button>
    </div>}
    <Sources text={D.WORD_DATA.source} />
  </GameFrame>;
}

// ------------------------------------------------------------------ Sword Drill ----------
const OT = 39;
export function SwordDrill({ onExit }: Props) {
  const [names, setNames] = useState<string[] | null>(null);
  const [seed, setSeed] = useState(newSeed);
  const refs = useMemo(() => D.drillRound(seed, 5), [seed]);
  const [ri, setRi] = useState(0);
  const [pi, setPi] = useState(0);
  const [ready, setReady] = useState(false);
  const [book, setBook] = useState<string | null>(null);
  const [nt, setNt] = useState(false);
  const [slips, setSlips] = useState(0);
  const [found, setFound] = useState<{ secs: number; pts: number } | null>(null);
  const [scores, setScores] = useState<Record<string, number>>({});
  const started = useRef(0);
  const [say, region] = useAnnounce();
  const players = names ?? [];
  const solo = players.length === 1;
  const who = players[pi] || 'You';
  const target = refs[ri] ? D.splitRef(refs[ri].ref) : null;
  const go = () => { setReady(true); setBook(null); setSlips(0); setFound(null); setNt(false); started.current = performance.now(); };
  const help = <><p>Swords drawn. A reference appears: find it as fast as you can. Tap the book, then the chapter.</p>
    <p>A wrong book or chapter costs you. With friends, everyone hunts the same verse in turn and the quickest scores most.</p>
    <p>“…{SWORD.quote}.” {SWORD.ref}</p></>;
  const zero = (n: string[]) => Object.fromEntries(n.map((p) => [p, 0]));
  const again = (n: string[]) => { setNames(n); setSeed(newSeed()); setRi(0); setPi(0); setScores(zero(n)); setReady(false); };
  if (!names) return <GameFrame title="Sword Drill" gam="GAM-049" onExit={onExit} help={help}>
    <Players min={2} max={6} solo="Drill on my own" onStart={(n) => { setNames(n); setRi(0); setPi(0); setScores(zero(n)); setReady(false); }} intro={<><Kicker>Swords drawn</Kicker><p className="res-note">The church sword drill, minus the paper cuts. Find the verse first.</p></>} />
  </GameFrame>;
  if (!target) return <GameFrame title="Sword Drill" gam="GAM-049" onExit={onExit} help={help}>
    <Podium game="sword" title="Sword Drill" scores={players.map((p) => [p, scores[p] ?? 0] as Score)} onRematch={() => again(players)} onRevenge={names.length > 1 ? (f) => again(startingWith(names, f)) : undefined} /></GameFrame>;
  if (!ready) return <GameFrame title="Sword Drill" gam="GAM-049" onExit={onExit} help={help}>{region}
    {!solo && <ScoreStrip scores={players.map((p) => [p, scores[p] ?? 0] as Score)} turn={who} />}
    {solo ? <section className="glass pass"><Kicker>Reference {ri + 1} of {refs.length}</Kicker><h2 className="quiz-title">Swords up</h2><button className="btn-sunset lobby-btn" onClick={go}>Draw your sword</button></section>
      : <Pass to={who} note="The clock starts when you tap." onReady={go} label={`I'm ${who}. Swords up`} />}
  </GameFrame>;
  const chapters = book ? BOOKS.find(([b]) => b === book)![1] : 0;
  const pickBook = (b: string) => { tap(4); if (b === target.book) { setBook(b); play('tap'); } else { setSlips(slips + 1); play('error'); say(`Not ${b}.`); } };
  const pickChapter = (c: number) => {
    if (c !== target.chapter) { setSlips(slips + 1); play('error'); say(`Not chapter ${c}.`); return; }
    const secs = (performance.now() - started.current) / 1000, pts = D.drillPoints(secs, slips);
    setFound({ secs, pts }); setScores({ ...scores, [players[pi]]: (scores[players[pi]] ?? 0) + pts }); play('success'); tap([10, 30, 10]);
    say(`Found in ${secs.toFixed(1)} seconds. ${pts} points.`);
  };
  const next = () => { setReady(false); if (!solo && pi + 1 < players.length) setPi(pi + 1); else { setPi(0); setRi(ri + 1); } };
  const books = BOOKS.slice(nt ? OT : 0, nt ? 66 : OT);
  return <GameFrame title="Sword Drill" gam="GAM-049" onExit={onExit} help={help}>
    {region}
    <section className="glass cv-anchor sd-ref"><Kicker>{solo ? `Reference ${ri + 1} of ${refs.length}` : `${who}, find`}</Kicker><h2 className="quiz-title">{refs[ri].ref}</h2>{slips > 0 && <p className="res-note">{slips} slip{slips > 1 ? 's' : ''}</p>}</section>
    {found ? <div aria-live="polite"><blockquote className="sd-text">“{refs[ri].text}”</blockquote>
      <p className="res-note">{found.secs.toFixed(1)} seconds · {found.pts} points</p>
      <div className="res-acts"><ReadLink refText={refs[ri].ref} /><button className="btn-sunset" onClick={next}>Next</button></div></div>
    : !book ? <>
      <div className="seg" role="radiogroup" aria-label="Testament"><button role="radio" aria-checked={!nt} onClick={() => setNt(false)}>Old Testament</button><button role="radio" aria-checked={nt} onClick={() => setNt(true)}>New Testament</button></div>
      <ul className="sd-grid">{books.map(([b]) => <li key={b}><button className="sd-b" aria-label={b} onClick={() => pickBook(b)}>{b.replace('Song of Solomon', 'Song').replace(/^(\d) /, '$1')}</button></li>)}</ul>
    </> : <>
      <p className="lobby-h">{book}: which chapter?</p>
      <ul className="sd-grid ch">{Array.from({ length: chapters }, (_, k) => k + 1).map((c) => <li key={c}><button className="sd-b" onClick={() => pickChapter(c)}>{c}</button></li>)}</ul>
    </>}
  </GameFrame>;
}
