import { Fragment, useEffect, useState } from 'react';
import { CareCard } from '../../components/CareNote';
import { useCare, type Care } from '../../lib/care/useCare';
import { Link, useSearchParams } from 'react-router-dom';
import { BookHeart, NotebookPen, PenLine, Trash2 } from 'lucide-react';
import { usePersist } from '../../lib/store';
import { HELP, JOURNALS, LIFE, SERIES, journal, type Journal } from '../../lib/study/journals';
import { Head, notify, tap } from '../../ui/kit';
import { journalDraft, sealed as isSealed, type Draft as ToShare } from '../../lib/study/together';
import ShareSheet from './ShareSheet';
import { Draft, Go, Page, Passage, useLog, useMinutes, usePassage, Waiting } from './bits';

export type Entry = { id: string; kind: string; ref: string; at: number; lines: { q: string; a: string }[]; openOn?: string };
const when = (n: number) => new Date(n).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });

/** Guided journals (STU-070 to STU-079, STU-032). Private by default; sharing is always one entry, by hand. */
export default function Journals() {
  const [params, setParams] = useSearchParams();
  const [last] = usePersist('study:last', 'Luke 19');
  const [entries, setEntries] = usePersist<Entry[]>('study:journals', []);
  const ref = params.get('ref') ?? last, j = journal(params.get('j')), series = SERIES.find((s) => s.id === params.get('s'));
  const old = entries.find((e) => e.id === params.get('e'));
  const today = new Date().toISOString().slice(0, 10);
  const [sharing, setSharing] = useState<ToShare | null>(null);
  const [words, setWords] = useState<string[]>([]), care = useCare(words, params.toString()); // of the page being written, held here so the card stays once it's kept or closed (SUP-009)
  const keep = (e: Entry) => { setEntries((l) => [e, ...l]); setParams({}); };
  if (old) { const sealed = isSealed(old, today);
    return <Page title={sealed ? 'Sealed letter' : journal(old.kind)?.title ?? SERIES.find((s) => s.id === old.kind)?.title ?? 'Journal'} hint={`${old.ref ? `${old.ref} · ` : ''}${when(old.at)}`} back={() => setParams({})}>
      <CareCard care={care} />
      {sealed ? <p className="note-card">You asked for this one to stay shut until {when(Date.parse(old.openOn!))}. No peeking.</p> : <dl className="facts">{old.lines.filter((l) => l.a.trim()).map((l) => <div key={l.q}><dt>{l.q}</dt><dd>{l.a}</dd></div>)}</dl>}
      <div className="btn-row">{!sealed && <button className="btn quiet" onClick={() => { tap(); setSharing(journalDraft(old)); }}>Share this one</button>}<button className="btn quiet" onClick={() => { if (window.confirm("Delete this entry? This can't be undone.")) { setEntries((l) => l.filter((e) => e.id !== old.id)); setParams({}); } }}><Trash2 size={16} aria-hidden="true" />Delete</button></div>
      <ShareSheet draft={sharing} wall onClose={() => setSharing(null)} /></Page>; }
  if (j) return <Write key={j.id} j={j} at={j.ref ?? ref} keep={keep} care={care} onWords={setWords} back={() => setParams({})} />;
  if (series) { const stop = series.stops[Number(params.get('n') ?? -1)];
    if (stop) return <Write key={stop.ref} j={{ id: 'series', title: stop.title, blurb: series.title, prompts: ['What does the text say? Just the facts.', stop.ask, 'What does this stir up in you?'] }} kind={series.id} at={stop.ref} keep={keep} care={care} onWords={setWords} back={() => setParams({ s: series.id })} />;
    return <Page title={series.title} hint={series.blurb} back={() => setParams({})}><CareCard care={care} /><div className="group">{series.stops.map((x, i) => <Go key={x.ref} icon={PenLine} label={x.title} sub={`${x.ref}${entries.some((e) => e.ref === x.ref && e.kind === series.id) ? ' · written' : ''}`} onClick={() => setParams({ s: series.id, n: String(i) })} />)}</div><Draft /></Page>; }
  return <Page title="Journals" hint="Private. They stay on this phone, and in your backup if you turned that on. You can share one page at a time, by hand.">
    <CareCard care={care} />
    <section className="stack"><Head icon={NotebookPen} title="Write" /><div className="group">{JOURNALS.map((x) => <Go key={x.id} icon={PenLine} label={x.title} sub={x.blurb} onClick={() => setParams({ j: x.id, ref })} />)}</div></section>
    <section className="stack"><Head icon={BookHeart} title="Series" /><div className="group">{SERIES.map((x) => <Go key={x.id} icon={BookHeart} tint="gold" label={x.title} sub={`${x.blurb} ${x.stops.length} pages`} onClick={() => setParams({ s: x.id })} />)}</div></section>
    {entries.length > 0 && <section className="stack"><Head icon={NotebookPen} title="Your pages" /><div className="group">{entries.map((e) => <button key={e.id} className="row" onClick={() => { tap(); setParams({ e: e.id }); }}><span className="row-label">{journal(e.kind)?.title ?? SERIES.find((s) => s.id === e.kind)?.title}<small className="row-sub">{e.ref ? `${e.ref} · ` : ''}{when(e.at)}{e.openOn && e.openOn > today ? ' · sealed' : ''}</small></span></button>)}</div></section>}
  </Page>;
}

function Write({ j, at, kind, keep, care, onWords, back }: { care: Care; onWords: (w: string[]) => void; j: Journal | (Omit<Journal, 'id'> & { id: 'series' }); at: string; kind?: string; keep: (e: Entry) => void; back: () => void }) {
  const { add } = useLog(); const mins = useMinutes();
  const slot = `study:draft:${kind ?? j.id}:${j.id === 'life' || j.id === 'gratitude' || j.id === 'letter' || j.id === 'guilt-grace' ? '' : at}`;
  const [a, setA] = usePersist<Record<string, string>>(slot, {});
  const [n, setN] = useState(0), [feel, setFeel] = useState<string | null>(null), [seal, setSeal] = useState(false);
  const life = LIFE.find((l) => l.feel === feel), none = j.id === 'letter' || j.id === 'guilt-grace' || j.id === 'sermon', ref = j.id === 'life' ? life?.ref ?? '' : none ? '' : at;
  const verses = usePassage(j.id === 'pray' ? at : 'Psalm 23:1');
  const lines = j.id === 'pray' && verses && verses !== 'err' ? verses.map((v) => `${v.verse}. ${v.text}`) : j.prompts;
  const save = () => {
    const d = new Date(); d.setFullYear(d.getFullYear() + 1);
    keep({ id: `j${Date.now().toString(36)}`, kind: kind ?? j.id, ref, at: Date.now(), lines: lines.map((q) => ({ q, a: a[q] ?? '' })), ...(seal ? { openOn: d.toISOString().slice(0, 10) } : {}) });
    if (ref) add({ kind: 'journal', ref, mins: mins() }); setA({}); notify(seal ? 'Sealed. See you in a year.' : 'Kept.');
  };
  const words = JSON.stringify(lines.map((q) => a[q] ?? ''));
  useEffect(() => onWords(JSON.parse(words) as string[]), [words, onWords]);
  const by = lines[Math.min(care.at, lines.length - 1)]; // the card goes right under the box it's about, or the one on screen
  const field = (q: string, scripture = false) => <Fragment key={q}><label className="stack"><span className={scripture ? 'passage' : 'field-label'} lang="en">{q}</span><textarea className="field2 area" rows={scripture ? 2 : 3} value={a[q] ?? ''} onChange={(e) => setA({ ...a, [q]: e.target.value })} /></label><CareCard care={care} here={!!j.pace || by === q} /></Fragment>;
  return <Page title={j.title} hint={j.blurb} back={back}>
    {j.id === 'life' && <fieldset className="stack"><legend className="field-label">Today feels…</legend><div className="story-list">{LIFE.map((l) => <button type="button" key={l.feel} className="chip" aria-pressed={feel === l.feel} onClick={() => { tap(); setFeel(l.feel); }}>{l.feel}</button>)}</div></fieldset>}
    {life && <div className="card stack"><h2 className="sec-h">You could sit with {life.who}</h2><p>{life.why}</p><Passage of={life.ref} listen /><Draft /></div>}
    {ref && j.id !== 'life' && j.id !== 'pray' && <Passage key={ref} of={ref} listen />}
    {j.id === 'guilt-grace' && <p className="note-card">Guilt says "I did something wrong", and there's usually something to put right. Shame says "I am something wrong", and that's where grace comes in. Read Romans 8:1 whenever you need it.</p>}
    {j.id === 'guilt-grace' && <Draft />}
    {j.id === 'pray' ? (!verses || verses === 'err' ? <><Waiting v={verses} /><CareCard care={care} /></> : lines.map((l) => field(l, true)))
      : j.pace ? <>{field(lines[n])}<div className="btn-row"><button className="btn quiet" disabled={n === 0} onClick={() => setN(n - 1)}>Back</button><span className="hint">Step {n + 1} of {lines.length}. Take as long as you like.</span>{n < lines.length - 1 && <button className="btn" onClick={() => setN(n + 1)}>When you're ready</button>}</div></>
      : lines.map((l) => field(l))}
    {j.id === 'letter' && <div className="group"><button className="row" aria-pressed={seal} onClick={() => { tap(); setSeal(!seal); }}><span className="row-label">Seal it for a year<small className="row-sub">For a letter to yourself</small></span></button></div>}
    <button className="btn-sunset block" disabled={!lines.some((l) => a[l]?.trim())} onClick={save}>Keep this page</button>
    {j.heavy && <p className="note-card">{HELP.text} <Link className="link" to={HELP.to}>{HELP.name}</Link></p>}
  </Page>;
}
