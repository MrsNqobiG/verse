import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpenText, HeartHandshake, Landmark, MapPin, Users } from 'lucide-react';
import type { Status } from '../../lib/study/passages';
import { EMPATHY_SOURCES, STORIES, storyFor, type Soul, type Told } from '../../lib/study/empathy';
import { BOOKS_SOURCE, loadBooks } from '../../lib/study/data';
import { PLACES_SOURCE, km, placesIn, sketch } from '../../lib/study/places';
import { READERS, READERS_NOTE, READERS_SOURCE, reading, type ReaderId } from '../../lib/study/readers';
import { firstChapter } from '../../lib/study/refs';
import { BOOKS } from '../../lib/bible';
import { usePersist } from '../../lib/store';
import { Fold, tap } from '../../ui/kit';
import { inChapter, loadThemes, verseList } from '../../lib/study/themes';
import { Waiting, useLoad } from './bits';

const Badge = ({ s }: { s: Status }) => (s === 'live' ? <span className="badge-src">Checked</span> : <span className="badge-draft">Draft · awaiting expert review</span>);

/** Opens the first chapter a list of references names. */
function Refs({ refs }: { refs: string }) {
  const go = useNavigate();
  return <button className="link" onClick={() => go(`/bible?ref=${encodeURIComponent(firstChapter(refs))}`)}>{refs}</button>;
}
const Facts = ({ title, list }: { title: string; list: Told[] }) => list.length ? <div className="ppl-text"><h4>{title}</h4>{list.map((t) => <div key={t.text} className="told"><p>{t.text}</p><Refs refs={t.refs} /></div>)}</div> : null;

/** Empathy (STU-043, STU-070): what the text says and what we imagine sit in two clearly separate zones. */
export function EmpathyLens({ book, chapter }: { book: string; chapter: number }) {
  const go = useNavigate();
  const s = storyFor(book, chapter);
  const [who, setWho] = useState(0);
  const [mine, setMine] = usePersist(`empathy:${book} ${chapter}`, '');
  const [open, setOpen] = useState(!s?.headsUp);
  if (!s) return <>
    <div className="head"><h2>Empathy</h2></div>
    <p className="lens-empty">Nobody has written this one yet, so it's over to you. Pick someone in {book} {chapter}. What does the text say happened to them? What had they already been through? What do you imagine it felt like?</p>
    <Mine value={mine} set={setMine} />
    <h3 className="lens-h">Written so far</h3>
    <div className="story-list">{STORIES.map((x) => <button key={x.book + x.chapter} className="chip" onClick={() => { tap(); go(`/study?ref=${encodeURIComponent(`${x.book} ${x.chapter}`)}&lens=empathy`); }}>{x.title}</button>)}</div>
  </>;
  if (!open) return <>
    <div className="head"><h2>{s.title}</h2><Badge s={s.status} /></div>
    <p className="note-card">{s.headsUp}</p>
    <button className="btn block" onClick={() => { tap(); setOpen(true); }}>I'm okay to read it</button>
  </>;
  const p: Soul = s.people[Math.min(who, s.people.length - 1)];
  return <>
    <div className="head"><h2>{s.title}</h2><Badge s={s.status} /></div>
    <p className="ppl-label"><HeartHandshake size={16} aria-hidden="true" />Real people. Stand next to each of them for a minute.</p>
    <div className="ppl">
      <div className="ppl-pick" role="group" aria-label="Whose story">{s.people.map((x, i) => <button key={x.who} aria-pressed={x === p} onClick={() => { tap(); setWho(i); }}>{x.who}</button>)}</div>
      <article className="ppl-card" aria-label={p.who}>
        <h3 className="ppl-name">{p.who}<small>{p.role}</small></h3>
        <div className="ppl-text"><h4>What the text says</h4><p>{p.textSays}</p><Refs refs={p.refs} /></div>
        <Facts title="What had already happened to them" list={p.shaped} />
        <div className="ppl-imagine"><h4>How it might have felt <em>Imagined, not recorded</em></h4>{p.imagine.map((t) => <p key={t.slice(0, 32)}>{t}</p>)}</div>
        {p.otherWay && <div className="ppl-other"><h4>Another way to see it</h4><p>{p.otherWay}</p></div>}
        <Facts title="What came of it" list={p.cost} />
      </article>
    </div>
    {s.chain && <section className="chain"><h3 className="lens-h">{s.chain.title}</h3><ol>{s.chain.links.map((l) => <li key={l.text}><p>{l.text}</p><Refs refs={l.refs} /></li>)}</ol></section>}
    <p className="ask">{s.ask}</p>
    <Mine value={mine} set={setMine} />
    <p className="srcs">{EMPATHY_SOURCES}</p>
  </>;
}
function Mine({ value, set }: { value: string; set: (v: string) => void }) {
  return <label className="mine"><span>What I imagine</span><textarea rows={4} value={value} onChange={(e) => set(e.target.value)} placeholder="Yours, and only yours" /></label>;
}

/** Where it happened, for any chapter: filled from the places tagged in it (STU-041). */
export function PlacesAuto({ book, chapter, verse }: { book: string; chapter: number; verse: number }) {
  const list = useLoad(() => placesIn(book, chapter), [book, chapter]);
  if (!list || list === 'err') return <Waiting v={list} what="Finding the places…" />;
  if (!list.length) return <p className="lens-empty">No mapped places are named in {book} {chapter}.</p>;
  const W = 320, H = 220, { spots, bar } = sketch(list, W, H);
  const far = list.length === 2 ? Math.round(km(list[0], list[1])) : 0;
  return <>
    <h3 className="lens-h"><MapPin size={16} aria-hidden="true" />Places in this chapter</h3>
    {list.length > 1 && <svg className="sketch" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Sketch map of ${list.length} places, north at the top. The list below names each one.`}>
      {spots.map((s, i) => <g key={s.p.id} className={s.p.verses.includes(verse) ? 'on' : undefined}><circle cx={s.x} cy={s.y} r="9" /><text x={s.x} y={s.y + 3.8} textAnchor="middle">{i + 1}</text></g>)}
      <path d={`M10 ${H - 10} h${bar.px}`} className="bar" /><text x="10" y={H - 16} className="lbl">{bar.km} km</text><text x={W - 10} y="16" textAnchor="end" className="lbl">N ↑</text>
    </svg>}
    <ol className="place-list">{list.map((p) => <li key={p.id} data-on={p.verses.includes(verse) || undefined}><b>{p.name}</b> {p.kind.toLowerCase()}, verse{p.verses.length > 1 ? 's' : ''} {p.verses.join(', ')}
      <a className="link" href={`https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lon}#map=10/${p.lat}/${p.lon}`} target="_blank" rel="noreferrer">On today's map<span className="sr-only">: {p.name}, opens OpenStreetMap</span></a></li>)}</ol>
    {far > 0 && <p className="hint">About {far} km apart, as the crow flies.</p>}
    <p className="srcs">{PLACES_SOURCE}</p>
  </>;
}

/** Who wrote the book, when, to whom and why (STU-015, STU-030, STU-041). */
export function BookFactsCard({ book }: { book: string }) {
  const go = useNavigate();
  const all = useLoad(loadBooks, []);
  if (!all || all === 'err') return <Waiting v={all} />;
  const f = all[book]; if (!f) return null;
  const rows: [string, string | undefined][] = [['Why it was written', f.purpose], ['Who wrote it', f.author], ['When', f.date], ['The setting', f.setting]];
  return <Fold icon={BookOpenText} title={`About ${book}`}><dl className="facts">{rows.filter((r) => r[1]).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    <button className="link" onClick={() => go(`/study/books?book=${encodeURIComponent(book)}`)}>How the book is laid out</button><p className="srcs">{BOOKS_SOURCE}</p></Fold>;
}

/** How this verse has been read (STU-041, STU-047): each reader named, dated and in their own words. */
export function ReadersCard({ book, chapter, verse }: { book: string; chapter: number; verse: number }) {
  const [who, setWho] = useState<ReaderId | null>(null);
  const ot = BOOKS.findIndex(([b]) => b === book) < 39;
  return <Fold icon={Landmark} title="How it has been read">
    <p className="hint">{READERS_NOTE}</p>
    <div className="story-list" role="group" aria-label="Choose a reader">{READERS.filter((r) => ot || !r.ot).map((r) => <button key={r.id} className="chip" aria-pressed={who === r.id} onClick={() => { tap(); setWho(who === r.id ? null : r.id); }}>{r.name}</button>)}</div>
    {who && <Reader key={`${who}${book}${chapter}:${verse}`} id={who} book={book} chapter={chapter} verse={verse} />}
    <p className="srcs">{READERS_SOURCE}</p>
  </Fold>;
}
function Reader({ id, book, chapter, verse }: { id: ReaderId; book: string; chapter: number; verse: number }) {
  const d = useLoad(() => reading(id, book, chapter, verse), [id, book, chapter, verse]);
  const [all, setAll] = useState(false);
  const r = READERS.find((x) => x.id === id)!;
  if (d === 'err') return <p className="hint">{r.name} didn't load. They may not have written on {book} {chapter}, or you may be offline.</p>;
  if (!d) return d === null ? <p className="hint" role="status">Opening {r.name}…</p> : null;
  const long = d.text.length > 3, show = all ? d.text : d.text.slice(0, 3);
  return <article className="reader" aria-label={`${r.name} on ${book} ${chapter}:${d.from}`}><h4><Users size={15} aria-hidden="true" />{r.name}, {r.when}. On verse {d.from}{d.from < verse ? ' onwards' : ''}</h4>
    {show.map((t, i) => <p key={i}>{t}</p>)}{long && <button className="link" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Show less' : 'Read the rest'}</button>}</article>;
}

/** Theme lens over any plan (STU-061): where the theme someone is following turns up in this chapter. */
export function ThemeNote({ book, chapter }: { book: string; chapter: number }) {
  const [id, setId] = usePersist<string | null>('study:theme-lens', null);
  const all = useLoad(() => (id ? loadThemes() : Promise.resolve([])), [id]);
  const t = all && all !== 'err' ? all.find((x) => x.id === id) : undefined, v = t ? inChapter(t, book, chapter) : [];
  if (!t || !v.length) return null;
  return <p className="note-card heads"><b>{t.title}</b> shows up here, in {v.length === 1 ? 'verse' : 'verses'} {verseList(v)}. What does it add? <button className="link" onClick={() => setId(null)}>Stop watching for it</button></p>;
}
