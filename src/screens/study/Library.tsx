import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BookOpenText, ListTree } from 'lucide-react';
import { BOOKS, parseRef } from '../../lib/bible';
import { BOOKS_SOURCE, HEADINGS_SOURCE, loadBooks, loadHeadings } from '../../lib/study/data';
import { chaptersOf, fmtMin, minutes, versesIn } from '../../lib/study/plans';
import { usePlans } from '../../lib/study/usePlans';
import { usePersist } from '../../lib/store';
import { Head, tap } from '../../ui/kit';
import { Page, Passage, RefLink, Waiting, useLoad } from './bits';

/** Book overviews (STU-015): the facts from Tyndale Open Study Notes, the layout from the BSB's own headings. */
export function Books() {
  const [params, setParams] = useSearchParams();
  const facts = useLoad(loadBooks, []), heads = useLoad(loadHeadings, []);
  const { wpm } = usePlans();
  const b = BOOKS.find(([n]) => n === params.get('book'));
  if (!b) return <Page title="Books" hint="Meet a book before you move in.">{[['Old Testament', BOOKS.slice(0, 39)], ['New Testament', BOOKS.slice(39)]].map(([t, l]) => <section key={t as string} className="stack"><h2 className="sec-h">{t as string}</h2><div className="story-list">{(l as typeof BOOKS).map(([n]) => <button key={n} className="chip" onClick={() => { tap(); setParams({ book: n }); }}>{n}</button>)}</div></section>)}</Page>;
  const [name, n] = b, f = facts && facts !== 'err' ? facts[name] : null, h = heads && heads !== 'err' ? heads[name] : null;
  const rows: [string, string | undefined][] = [['Why it was written', f?.purpose], ['Who wrote it', f?.author], ['When', f?.date], ['The setting', f?.setting]];
  return <Page title={name} back={() => setParams({})} hint={`${n} ${n === 1 ? 'chapter' : 'chapters'}, about ${fmtMin(minutes(chaptersOf(name), wpm))} to read right through.`}>
    <section className="stack"><Head icon={BookOpenText} title="At a glance" />{f ? <dl className="facts">{rows.filter((r) => r[1]).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl> : <Waiting v={facts === 'err' ? 'err' : null} />}<p className="srcs">{BOOKS_SOURCE}</p></section>
    <section className="stack"><Head icon={ListTree} title="How it's laid out" /><p className="hint">Where would you split it into three or four big parts? Decide, then see if your friends agree.</p>
      {h ? <ol className="outline">{Object.entries(h).map(([c, list]) => <li key={c}><RefLink to={`${name} ${c}`}>{name === 'Psalms' ? 'Psalm' : 'Chapter'} {c}</RefLink><ul>{list.map(([v, t]) => <li key={v + t}>{t}</li>)}</ul></li>)}</ol> : <Waiting v={heads === 'err' ? 'err' : null} />}<p className="srcs">{HEADINGS_SOURCE}</p></section>
  </Page>;
}

const SETS: [string, string, string][] = [['Two creations', 'Genesis 1:1-5', 'John 1:1-5'], ['Two gardens', 'Genesis 3:8-13', 'Luke 22:39-46'], ['Two songs', '1 Samuel 2:1-10', 'Luke 1:46-55'], ['Two lost things', 'Luke 15:3-7', 'Luke 15:8-10'], ['One prayer, twice', 'Matthew 6:9-13', 'Luke 11:2-4']];
/** Two passages side by side (STU-020). The person says what they see; the app adds nothing. */
export function ComparePassages() {
  const [params, setParams] = useSearchParams();
  const [a, setA] = useState(params.get('a') ?? 'Genesis 1:1-5'), [b, setB] = useState(params.get('b') ?? 'John 1:1-5');
  const ok = (s: string) => { const r = parseRef(s)[0]; return !!r && (!r.verse || r.verse <= versesIn(r.book, r.chapter)); };
  const [x, y] = [params.get('a') ?? 'Genesis 1:1-5', params.get('b') ?? 'John 1:1-5'];
  const [n, setN] = usePersist(`compare:${x}+${y}`, { same: '', diff: '' });
  return <Page title="Compare passages" hint="Put two readings next to each other. What does each one help you see in the other?">
    <form className="stack" onSubmit={(e) => { e.preventDefault(); if (ok(a) && ok(b)) setParams({ a, b }); }}>
      <div className="two"><label><span className="field-label">First</span><input className="field2" value={a} aria-invalid={!ok(a)} onChange={(e) => setA(e.target.value)} /></label><label><span className="field-label">Second</span><input className="field2" value={b} aria-invalid={!ok(b)} onChange={(e) => setB(e.target.value)} /></label></div>
      {(!ok(a) || !ok(b)) && <p className="hint" role="status">Try something like Luke 15:3-7.</p>}
      <button className="btn" disabled={!ok(a) || !ok(b)}>Put them side by side</button></form>
    <div className="story-list">{SETS.map(([t, p, q]) => <button key={t} className="chip" onClick={() => { tap(); setA(p); setB(q); setParams({ a: p, b: q }); }}>{t}</button>)}</div>
    <div className="two pass-two">{[x, y].map((r, i) => <section key={i} className="card" aria-label={r}><Passage of={r} /></section>)}</div>
    <label className="stack"><span className="field-label">What's the same?</span><textarea className="field2 area" rows={3} value={n.same} onChange={(e) => setN({ ...n, same: e.target.value })} /></label>
    <label className="stack"><span className="field-label">What's different, and why might that be?</span><textarea className="field2 area" rows={3} value={n.diff} onChange={(e) => setN({ ...n, diff: e.target.value })} /></label>
  </Page>;
}
