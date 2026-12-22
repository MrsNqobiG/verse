import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Layers, Plus, Trash2 } from 'lucide-react';
import { parseRef } from '../../lib/bible';
import { usePersist } from '../../lib/store';
import { WEEK_CAP, due, hide, join, newCard, review, suggestion, thisWeek, type Card } from '../../lib/study/cards';
import { CROSSREF_SOURCE, connections } from '../../lib/study/original';
import { toDay, versesIn } from '../../lib/study/plans';
import { play } from '../../lib/sound';
import { Head, notify, tap } from '../../ui/kit';
import { Page, RefLink, Waiting, useLoad, useLog, usePassage } from './bits';

const cite = (r: { book: string; chapter: number; verse?: number; verseEnd?: number }) => `${r.book} ${r.chapter}${r.verse ? `:${r.verse}${r.verseEnd ? `-${r.verseEnd}` : ''}` : ''}`;
/** Memory cards (STU-016). */
export default function Cards() {
  const [params] = useSearchParams();
  const today = toDay(new Date());
  const [cards, setCards] = usePersist<Card[]>('study:cards', []);
  const [log, setLog] = usePersist<Record<string, number>>('study:card-log', {});
  const [add, setAdd] = useState(params.get('add') ?? '');
  const [ask, setAsk] = useState<{ kind: 'join' | 'deeper'; card: Card } | null>(null);
  const { add: record } = useLog();
  const ready = due(cards, today), week = thisWeek(log, today), full = week >= WEEK_CAP;
  const [extra, setExtra] = useState(false);
  const r = parseRef(add)[0], good = r?.verse && r.verse <= versesIn(r.book, r.chapter);
  const mark = (c: Card, ok: boolean) => {
    const n = review(c, ok, today); play(ok ? 'success' : 'tap'); setCards((l) => l.map((x) => (x.id === c.id ? n : x)));
    setLog((l) => ({ ...Object.fromEntries(Object.entries(l).slice(-60)), [today]: (l[today] ?? 0) + 1 }));
    if (ready.length === 1) record({ kind: 'cards', ref: c.ref, mins: 0, cards: (log[today] ?? 0) + 1 });
    const s = suggestion(n); if (s) setAsk({ kind: s, card: n });
  };
  return <Page title="Memory cards" hint="A few a day beats a pile on Sunday.">
    {ask ? <Offer key={ask.card.id} {...ask} cards={cards} done={() => setAsk(null)} drop={() => { setCards((l) => l.filter((c) => c.id !== ask.card.id)); setAsk(null); notify('Let go. You can always add it back.'); }}
      merge={(other, q) => { setCards((l) => [...l.filter((c) => c.id !== ask.card.id && c.id !== other.id), join(ask.card, other, q, today)]); setAsk(null); notify('Two cards, one question. Nice.'); }} />
      : full && !extra && ready.length > 0 ? <div className="card stack"><p>That's {week} reviews this week. Your memory is grand. Understanding might be the better use of today.</p><div className="btn-row"><RefLink to={ready[0].ref.split(';')[0]}>Read one in its chapter</RefLink><button className="chip" onClick={() => setExtra(true)}>Keep going anyway</button></div></div>
      : ready.length ? <Face key={ready[0].id + ready[0].seen} c={ready[0]} left={ready.length} mark={mark} />
      : <div className="empty"><span className="ic gold" aria-hidden="true"><Layers size={28} /></span><h2>{cards.length ? 'Nothing due today' : 'No cards yet'}</h2><p>{cards.length ? `Next one on ${[...cards].sort((a, b) => (a.due < b.due ? -1 : 1))[0].due}.` : 'Add a verse you want to keep.'}</p></div>}
    <form className="stack" onSubmit={(e) => { e.preventDefault(); if (!good) return; const c = newCard(cite(r), today); if (cards.some((x) => x.id === c.id)) notify("You've already got that one."); else { setCards((l) => [...l, c]); notify('Added.'); } setAdd(''); }}>
      <label><span className="field-label">Add a verse</span><input className="field2" value={add} onChange={(e) => setAdd(e.target.value)} placeholder="Romans 8:1 or Psalm 23:1-3" /></label>
      {add.trim().length > 3 && !good && <p className="hint" role="status">Name the verse too, like John 3:16.</p>}
      <button className="btn" disabled={!good}><Plus size={16} aria-hidden="true" />Add it</button></form>
    {cards.length > 0 && <section className="stack"><Head icon={Layers} title={`Your cards (${cards.length})`} /><ul className="plain-list">{cards.map((c) => <li key={c.id}><span>{c.front || c.ref}{c.front && <small className="row-sub">{c.ref}</small>}</span><button className="ibtn" aria-label={`Delete the card for ${c.ref}`} onClick={() => { if (window.confirm(`Delete the card for ${c.ref}?`)) setCards((l) => l.filter((x) => x.id !== c.id)); }}><Trash2 size={17} /></button></li>)}</ul></section>}
  </Page>;
}
function Face({ c, left, mark }: { c: Card; left: number; mark: (c: Card, ok: boolean) => void }) {
  const [show, setShow] = useState(false);
  const refs = c.ref.split('; ');
  return <article className="card stack mem" aria-label={`Card for ${c.ref}`}><p className="field-label">{left} to go today</p><h2>{c.front || c.ref}</h2>
    {refs.map((r) => <Words key={r} of={r} level={show ? 0 : Math.min(3, 1 + c.right)} name={refs.length > 1 || !!c.front} />)}
    {show ? <div className="btn-row"><button className="btn quiet" onClick={() => mark(c, false)}>Not yet</button><button className="btn" onClick={() => mark(c, true)}>Got it</button></div> : <button className="btn block" onClick={() => { tap(); setShow(true); }}>Show me</button>}</article>;
}
function Words({ of, level, name }: { of: string; level: number; name: boolean }) {
  const v = usePassage(of);
  if (!v || v === 'err') return <Waiting v={v} />;
  return <p className="passage" lang="en">{name && <b>{of} </b>}{hide(v.map((x) => x.text).join(' '), level).map((w, i) => <span key={i}>{w.hidden ? <span className="gap-w"><span aria-hidden="true">{w.word[0]}{'_'.repeat(Math.max(2, Math.min(8, w.word.length - 1)))}</span><span className="sr-only">blank</span></span> : w.word} </span>)}</p>;
}
/** Three right: join it to a related card with a question of your own. Three misses: go deeper, or let it go. */
function Offer({ kind, card, cards, done, drop, merge }: { kind: 'join' | 'deeper'; card: Card; cards: Card[]; done: () => void; drop: () => void; merge: (other: Card, q: string) => void }) {
  const go = useNavigate();
  const r = parseRef(card.ref.split(';')[0])[0];
  const links = useLoad(async () => (await connections(r.book, r.chapter))[r.verse ?? 1] ?? [], [card.ref]);
  const others = cards.filter((c) => c.id !== card.id && !c.joined);
  const near = links && links !== 'err' ? others.filter((o) => { const x = parseRef(o.ref)[0]; return links.some((l) => l.book === x?.book && l.chapter === x.chapter && l.verse === x.verse); }) : [];
  const [pick, setPick] = useState(''), [q, setQ] = useState('');
  const list = [...near, ...others.filter((o) => !near.includes(o))], other = list.find((o) => o.id === pick) ?? list[0];
  if (kind === 'deeper') return <section className="card stack"><h2>{card.ref} isn't sticking</h2><p>That usually means it needs a home, not more tries. Read what's around it, or let it go.</p><div className="btn-row"><button className="btn" onClick={() => go(`/study?ref=${encodeURIComponent(card.ref)}&lens=connections`)}>Take a deeper look</button><button className="btn quiet" onClick={drop}>Let it go</button><button className="btn quiet" onClick={done}>Keep trying</button></div></section>;
  if (!other) return <section className="card stack"><h2>Three in a row</h2><p>{card.ref} is settling in. Add a verse that belongs with it, and next time you can join them.</p>{links && links !== 'err' && links.length > 0 && <div className="story-list">{links.slice(0, 3).map((l) => <RefLink key={`${l.book}${l.chapter}:${l.verse}`} to={`${l.book} ${l.chapter}:${l.verse}`} />)}</div>}<button className="btn" onClick={done}>Carry on</button>{links && links !== 'err' && links.length > 0 && <p className="srcs">{CROSSREF_SOURCE}</p>}</section>;
  return <section className="card stack"><h2>Three in a row</h2><p>Want to join {card.ref} to another card? You write the question that ties them together.</p>
    <label><span className="field-label">Join it with</span><select className="field2" value={other.id} onChange={(e) => setPick(e.target.value)}>{list.map((o) => <option key={o.id} value={o.id}>{o.ref}{near.includes(o) ? ' (readers link these)' : ''}</option>)}</select></label>
    <label><span className="field-label">Your question</span><input className="field2" value={q} maxLength={160} onChange={(e) => setQ(e.target.value)} placeholder="What do these two say about being afraid?" /></label>
    <div className="btn-row"><button className="btn" disabled={!q.trim()} onClick={() => merge(other, q)}>Join them</button><button className="btn quiet" onClick={done}>Not now</button></div>{near.length > 0 && <p className="srcs">{CROSSREF_SOURCE}</p>}</section>;
}
