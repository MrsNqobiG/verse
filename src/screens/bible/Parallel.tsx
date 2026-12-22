// Parallel Accounts (BIB-025): the same event as each book tells it, next to each other or one after another.
import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, Columns3 } from 'lucide-react';
import { getChapter, type Ref, type Verse, type VersionId } from '../../lib/bible';
import { hasBook, info, langTag, short } from '../../lib/scripture/catalog';
import { toStandard } from '../../lib/scripture/numbering';
import { chaptersBeside } from '../../lib/scripture/align';
import { EVENTS, chaptersIn, eventsIn, findEvents, PARALLEL_SOURCE, passageLabel, within, type Event, type Passage } from '../../lib/scripture/parallels';
import { Seg, Sheet, tap } from '../../ui/kit';

/** A passage in the version being read. Passages are listed in standard numbering, so each verse is checked against that. */
function Account({ p, version, onGo }: { p: Passage; version: VersionId; onGo: (r: Ref) => void }) {
  const [vs, setVs] = useState<(Verse & { chapter: number })[] | 'err' | null>(null);
  useEffect(() => {
    let live = true; setVs(null); if (!hasBook(version, p.book)) return;
    const need = [...new Set(chaptersIn(p).flatMap((c) => chaptersBeside('kjv', version, p.book, c, Array.from({ length: 80 }, (_, i) => i + 1))))].sort((a, b) => a - b);
    Promise.all(need.map((c) => getChapter(p.book, c, version).then((l) => l.map((x) => ({ ...x, chapter: c })), () => []))).then((l) => { if (live) { const all = l.flat().filter((x) => { const s = toStandard(version, { book: p.book, chapter: x.chapter, verse: x.verse })[0]; return within(p, s.chapter, s.verse); }); setVs(all.length ? all : 'err'); } });
    return () => { live = false; };
  }, [p, version]);
  return <article className="account"><h4><button onClick={() => onGo({ book: p.book, chapter: p.chapter, verse: p.verse })}>{passageLabel(p)}</button></h4>
    {!hasBook(version, p.book) ? <p className="gap">{short(version)} doesn’t include {p.book}.</p> : vs === null ? <p aria-busy="true">Loading…</p> : vs === 'err' ? <p className="gap">This passage didn’t load. Check your connection.</p>
      : <div lang={langTag(version)} dir={info(version).dir}>{vs.map((v) => <p key={`${v.chapter}:${v.verse}`}><sup>{v.verse}</sup>{v.text}</p>)}</div>}</article>;
}

export function ParallelSheet({ open, onClose, version, book, chapter, onGo }: { open: boolean; onClose: () => void; version: VersionId; book: string; chapter: number; onGo: (r: Ref) => void }) {
  const [ev, setEv] = useState<Event | null>(null), [q, setQ] = useState(''), [group, setGroup] = useState<Event['group']>('gospels'), [view, setView] = useState<'cols' | 'stack'>('cols');
  const here = useMemo(() => eventsIn(book, chapter), [book, chapter]);
  useEffect(() => { if (open) { setEv(null); setQ(''); if (here[0]) setGroup(here[0].group); } }, [open]);
  const list = q ? findEvents(q) : EVENTS.filter((e) => e.group === group);
  const row = (e: Event) => <li key={e.id}><button onClick={() => { tap(); setEv(e); }}><b>{e.title}</b><span>{e.passages.map(passageLabel).join(' · ')}</span></button></li>;
  return <Sheet open={open} onClose={onClose} title={ev ? ev.title : 'Same event, different books'} icon={Columns3} tall><div className="parallel">
    {ev ? <><button className="pace" onClick={() => setEv(null)}><ChevronLeft size={16} aria-hidden="true" /> All events</button>
      <Seg label="Layout" value={view} onChange={setView} options={[{ id: 'cols', label: 'Next to each other' }, { id: 'stack', label: 'One after another' }]} />
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- keyboard users must reach it to scroll sideways */}
      <div className={`accounts ${view}`} role="region" tabIndex={0} aria-label={`${ev.title} in ${ev.passages.length} places`}>{ev.passages.map((p) => <Account key={passageLabel(p)} p={p} version={version} onGo={onGo} />)}</div></>
      : <>{here.length > 0 && !q && <><h3>In this chapter</h3><ul className="saved-list">{here.map(row)}</ul></>}
        <label className="sr-only" htmlFor="pq">Find an event</label><input id="pq" className="field2" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find an event, like baptism" autoComplete="off" />
        {!q && <Seg label="Books" value={group} onChange={setGroup} options={[{ id: 'gospels', label: 'The Gospels' }, { id: 'kings', label: 'Kings and Chronicles' }]} />}
        {list.length ? <ul className="saved-list">{list.map(row)}</ul> : <p className="saved-empty">No shared event with those words. Try one word, like “storm”.</p>}</>}
    <p className="set-hint">{PARALLEL_SOURCE}</p>
  </div></Sheet>;
}
