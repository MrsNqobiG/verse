import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarRange, Network, Users } from 'lucide-react';
import { PEOPLE_DATA_SOURCE, compare, findCharacters, keyChapters, loadCharacters, shortName, spread, type Character } from '../../lib/study/characters';
import { STORIES } from '../../lib/study/empathy';
import { decodeRef } from '../../lib/study/original';
import { usePersist } from '../../lib/store';
import { Head, tap } from '../../ui/kit';
import { Go, Page, RefLink, Waiting, useLoad } from './bits';

const PAIRS = [['David', 'Saul'], ['Peter', 'Judas'], ['Jacob', 'Esau'], ['Martha', 'Mary'], ['Rachel', 'Leah'], ['Moses', 'Aaron']];

/** Character study (STU-013) and two people side by side (STU-020). */
export default function People() {
  const [params, setParams] = useSearchParams();
  const all = useLoad(loadCharacters, []);
  const [q, setQ] = useState('');
  const hits = useMemo(() => (all && all !== 'err' ? findCharacters(all, q).slice(0, 40) : []), [all, q]);
  if (!all || all === 'err') return <Page title="People"><Waiting v={all} what="Calling everyone in…" /></Page>;
  const by = (id: string | null) => all.find((p) => p.id === id), a = by(params.get('id')), b = by(params.get('with'));
  if (a && b) return <Compare a={a} b={b} back={() => setParams({ id: a.id })} />;
  const picking = a && params.get('with') === 'pick';
  if (a && !picking) return <One p={a} open={(id) => setParams({ id })} compareWith={() => { setQ(''); setParams({ id: a.id, with: 'pick' }); }} back={() => setParams({})} known={(id) => !!by(id)} />;
  return <Page title={picking ? `${shortName(a!)} and…` : 'People'} back={picking ? () => setParams({ id: a!.id }) : undefined} hint={`${all.length} people who turn up in six verses or more.`}>
    <label className="stack"><span className="field-label">Who?</span><input className="field2" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ruth, Peter, Jezebel" /></label>
    {!picking && !q && <section className="stack"><h2 className="sec-h">Worth comparing</h2><div className="story-list">{PAIRS.map(([x, y]) => { const m = findCharacters(all, x)[0], n = findCharacters(all, y)[0]; return m && n ? <button key={x + y} className="chip" onClick={() => { tap(); setParams({ id: m.id, with: n.id }); }}>{x} and {y}</button> : null; })}</div></section>}
    <div className="group">{hits.filter((p) => p !== a).map((p) => <Go key={p.id} icon={Users} label={p.n} sub={`${p.c} verses · ${spread(p).slice(0, 3).join(', ')}`} onClick={() => setParams(picking ? { id: a!.id, with: p.id } : { id: p.id })} />)}</div>
    {!hits.length && <p className="hint">Nobody by that name here. Try another spelling.</p>}
    <p className="srcs">{PEOPLE_DATA_SOURCE}</p>
  </Page>;
}
const where = (n: number) => { const r = decodeRef(n); return `${r.book === 'Psalms' ? 'Psalm' : r.book} ${r.chapter}:${r.verse}`; };
const Chapters = ({ p, max }: { p: Character; max?: number }) => <div className="story-list">{keyChapters(p, max).map((c) => <RefLink key={c.book + c.chapter} to={`${c.book} ${c.chapter}:${c.first}`}>{c.book} {c.chapter}</RefLink>)}</div>;
function One({ p, open, compareWith, back, known }: { p: Character; open: (id: string) => void; compareWith: () => void; back: () => void; known: (id: string) => boolean }) {
  const [note, setNote] = usePersist(`person:${p.id}`, '');
  const rel: [string, [string, string][]][] = [['Father', p.f], ['Mother', p.m], ['Brothers and sisters', p.s], [p.g === 'M' ? 'Wives' : 'Husbands', p.w], ['Children', p.k]];
  const stories = STORIES.filter((s) => s.people.some((x) => x.who === shortName(p)));
  return <Page title={p.n} hint={`${p.c} verses, from ${spread(p)[0]}${spread(p).length > 1 ? ` to ${spread(p).at(-1)}` : ''}.`} back={back}>
    <section className="stack"><Head icon={Users} title="Before you look" /><label className="stack"><span className="field-label">What do you already think of {shortName(p)}?</span><textarea className="field2 area" rows={3} value={note} onChange={(e) => setNote(e.target.value)} /></label></section>
    <section className="stack"><Head icon={Users} title="Where to read" /><p className="hint">The chapters that mention {shortName(p)} most.</p><Chapters p={p} /></section>
    {stories.length > 0 && <section className="stack"><Head icon={Users} title="Stand in their sandals" /><div className="group">{stories.map((s) => <Go key={s.book + s.chapter} icon={Users} label={s.title} sub={`${s.book} ${s.chapter}`} to={`/study?ref=${encodeURIComponent(`${s.book} ${s.chapter}`)}&lens=empathy`} />)}</div></section>}
    {p.e.length > 0 && <section className="stack"><Head icon={CalendarRange} title="Their story in order" /><ol className="life">{p.e.map(([t, f]) => <li key={t + f}><b>{t}</b><RefLink to={where(f)} /></li>)}</ol></section>}
    {rel.some(([, l]) => l.length > 0) && <section className="stack"><Head icon={Network} title="Family" />{rel.filter(([, l]) => l.length).map(([t, l]) => <div key={t}><p className="field-label">{t}</p><div className="story-list">{l.map(([id, n]) => known(id) ? <button key={id} className="chip" onClick={() => { tap(); open(id); }}>{n}</button> : <span key={id} className="chip flat">{n}</span>)}</div></div>)}</section>}
    <button className="btn block" onClick={compareWith}>Put someone next to {shortName(p)}</button>
    <p className="srcs">{PEOPLE_DATA_SOURCE}</p>
  </Page>;
}
function Compare({ a, b, back }: { a: Character; b: Character; back: () => void }) {
  const c = compare(a, b), [x, y] = [shortName(a), shortName(b)];
  const [n, setN] = usePersist(`pair:${[a.id, b.id].sort().join('+')}`, { same: '', diff: '' });
  return <Page title={`${x} and ${y}`} back={back} hint="You go first. Then see what the text puts side by side.">
    <label className="stack"><span className="field-label">What do they have in common?</span><textarea className="field2 area" rows={3} value={n.same} onChange={(e) => setN({ ...n, same: e.target.value })} /></label>
    <label className="stack"><span className="field-label">Where do they part ways?</span><textarea className="field2 area" rows={3} value={n.diff} onChange={(e) => setN({ ...n, diff: e.target.value })} /></label>
    <div className="two">{[a, b].map((p) => <section key={p.id} className="card"><h2 className="sec-h">{shortName(p)}</h2><p className="hint">{p.c} verses</p><Chapters p={p} max={5} /></section>)}</div>
    {c.family.map((f) => <p key={f} className="note-card">{f}</p>)}
    <section className="stack"><h2 className="sec-h">In the same chapter</h2>{c.together.length ? <div className="story-list">{c.together.slice(0, 24).map((t) => <RefLink key={t.book + t.chapter} to={`${t.book} ${t.chapter}`} />)}</div> : <p className="hint">Never in the same chapter{c.books.length ? `, though both are in ${c.books.join(', ')}` : ''}.</p>}</section>
    <p className="srcs">{PEOPLE_DATA_SOURCE}</p>
  </Page>;
}
