import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AudioLines, Check, FileText, HelpCircle, Mic, Share2, Trash2 } from 'lucide-react';
import { loadTranslation } from '../../lib/offlineBible';
import { usePersist } from '../../lib/store';
import { docxText, findQuotes, findRefs, type Found, type Quote } from '../../lib/study/document';
import { newSermon, type Sermon } from '../../lib/study/sermons';
import { KIND_LABEL, forGroup, kindOf, newQ, sortQs, type Q } from '../../lib/study/questions';
import { versesIn, type Chapter, type PlanDef } from '../../lib/study/plans';
import { usePlans } from '../../lib/study/usePlans';
import { Head, Row, notify, tap } from '../../ui/kit';
import { Page, RefLink, shareText } from './bits';

/** The question log (STU-021). */
export function Questions() {
  const [last] = usePersist('study:last', 'Luke 19');
  const [qs, setQs] = usePersist<Q[]>('study:questions', []);
  const [t, setT] = useState('');
  const set = (id: string, p: Partial<Q>) => setQs((l) => l.map((q) => (q.id === id ? { ...q, ...p } : q)));
  return <Page title="Questions" hint="Don't stop to answer them. Just catch them. The whys float to the top, because those are the good ones.">
    <form className="stack" onSubmit={(e) => { e.preventDefault(); if (!t.trim()) return; setQs((l) => [...l, newQ(t, last, Date.now())]); setT(''); }}><label><span className="field-label">What are you wondering?</span><textarea className="field2 area" rows={2} value={t} onChange={(e) => setT(e.target.value)} /></label><button className="btn" disabled={!t.trim()}>Save it to {last}</button></form>
    {qs.length ? <ul className="q-list">{sortQs(qs).map((q) => <li key={q.id} className="card stack"><p className="q-kind" data-kind={kindOf(q.text)}>{KIND_LABEL[kindOf(q.text)]}</p><h2>{q.text}</h2><label><span className="field-label">What you've found so far</span><textarea className="field2 area" rows={2} value={q.answer ?? ''} onChange={(e) => set(q.id, { answer: e.target.value || undefined })} /></label>
      <div className="btn-row"><RefLink to={q.ref} /><button className="chip" onClick={() => { if (window.confirm('Delete this question?')) setQs((l) => l.filter((x) => x.id !== q.id)); }}><Trash2 size={14} aria-hidden="true" />Delete</button></div></li>)}</ul> : <div className="empty"><span className="ic violet" aria-hidden="true"><HelpCircle size={28} /></span><h2>No questions yet</h2><p>Give it a chapter.</p></div>}
    {qs.some((q) => !q.answer) && <button className="btn quiet block" onClick={() => void shareText('Questions', forGroup(qs))}><Share2 size={16} aria-hidden="true" />Take these to my group</button>}
  </Page>;
}

const NUDGES = ["What's the main point so far?", 'Any verse worth writing down?', 'What would you ask the preacher?', 'Has anything landed?'];
/** Sermon notes (STU-017): listen first, jot after. A quiet question every few minutes, never a sound. */
export function SermonNotes() {
  const [all, setAll] = usePersist<Sermon[]>('study:sermons', []);
  const go = useNavigate(), [params] = useSearchParams();
  const [open, setOpen] = useState<string | null>(() => params.get('open'));
  const [every, setEvery] = useState(5);
  const [started, setStarted] = useState(() => Date.now()), [now, setNow] = useState(() => Date.now());
  useEffect(() => { if (!open) return; const t = window.setInterval(() => setNow(Date.now()), 15_000); return () => clearInterval(t); }, [open]);
  const s = all.find((x) => x.id === open), set = (p: Partial<Sermon>) => setAll((l) => l.map((x) => (x.id === open ? { ...x, ...p } : x)));
  const n = Math.floor((now - started) / (every * 60_000)), refs = s ? findRefs(s.notes) : [];
  if (s) return <Page title="Sermon notes" back={() => setOpen(null)} hint="Eyes up. Listen first, jot after.">
    {every > 0 && n > 0 && <p className="note-card" role="status">{NUDGES[(n - 1) % NUDGES.length]}</p>}
    <label><span className="field-label">Title or preacher</span><input className="field2" value={s.title} onChange={(e) => set({ title: e.target.value })} /></label>
    <label><span className="field-label">Notes</span><textarea className="field2 area" rows={8} value={s.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="Type a verse like Romans 8:1 and it turns up below" /></label>
    {refs.length > 0 && <div className="story-list">{refs.map((r) => <RefLink key={r.at} to={label(r)} />)}</div>}
    <fieldset><legend className="field-label">Nudge me every</legend><div className="chip-row">{[0, 5, 10].map((m) => <button key={m} type="button" className="chip" aria-pressed={every === m} onClick={() => { tap(); setEvery(m); }}>{m ? `${m} minutes` : 'Never'}</button>)}</div></fieldset>
    <section className="stack"><h2 className="sec-h">Afterwards</h2>{([['point', 'The main point, in one line'], ['challenge', 'What challenged you?'], ['todo', "What's one thing you'll do?"]] as const).map(([k, l]) => <label key={k}><span className="field-label">{l}</span><textarea className="field2 area" rows={2} value={s[k]} onChange={(e) => set({ [k]: e.target.value })} /></label>)}</section>
    <button className="btn quiet block" onClick={() => { if (!window.confirm("Delete these notes? This can't be undone.")) return; setAll((l) => l.filter((x) => x.id !== s.id)); setOpen(null); }}><Trash2 size={16} aria-hidden="true" />Delete these notes</button>
  </Page>;
  return <Page title="Sermon notes" hint="Put the phone down for the good bits. We'll ask a small question now and then, silently.">
    <button className="btn-sunset block" onClick={() => { const at = Date.now(), n = newSermon(at); setAll((l) => [n, ...l]); setStarted(at); setNow(at); setOpen(n.id); }}><Mic size={18} aria-hidden="true" />Start new notes</button>
    <button className="btn quiet block" onClick={() => { tap(); go('/bible?listen=1'); }}><AudioLines size={18} aria-hidden="true" />Listen for the verses</button>
    {all.length > 0 && <div className="group">{all.map((x) => <button key={x.id} className="row" onClick={() => { tap(); setStarted(Date.now()); setNow(Date.now()); setOpen(x.id); }}><span className="row-label">{x.title || 'Untitled'}<small className="row-sub">{new Date(x.at).toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}{x.point ? ` · ${x.point}` : ''}</small></span></button>)}</div>}
  </Page>;
}

const label = (f: { book: string; chapter: number; verse?: number; verseEnd?: number }) => `${f.book} ${f.chapter}${f.verse ? `:${f.verse}${f.verseEnd ? `-${f.verseEnd}` : ''}` : ''}`;
/** Find the verses in a document (STU-019). Read on the phone, never uploaded, not kept. */
export function DocumentFinder() {
  const go = useNavigate();
  const { begin } = usePlans();
  const [text, setText] = useState(''), [name, setName] = useState('');
  const [refs, setRefs] = useState<Found[] | null>(null), [quotes, setQuotes] = useState<Quote[]>([]), [noText, setNoText] = useState(false), [busy, setBusy] = useState(false);
  const [deep, setDeep] = useState(true);
  const file = async (f: File | undefined) => {
    if (!f) return;
    try { if (f.size > 15_000_000) throw new Error('too-big'); const t = /\.docx$/i.test(f.name) ? await docxText(await f.arrayBuffer()) : /\.(txt|md|csv|html?)$/i.test(f.name) || f.type.startsWith('text/') ? await f.text() : null;
      if (t === null) { notify("We can read Word (.docx) and text files. For a PDF or a photo, copy the words and paste them here."); return; }
      setText(t); setName(f.name.replace(/\.[^.]+$/, '')); setRefs(null);
    } catch (e) { notify((e as Error).message === 'too-big' ? 'That file is too big for a phone. Paste the part you need.' : "That file wouldn't open. Try pasting the words instead."); }
  };
  const find = async () => {
    setBusy(true); setRefs(findRefs(text)); setQuotes([]); setNoText(false);
    if (deep) { const kjv = await loadTranslation('kjv').catch(() => null); if (kjv) { await new Promise((r) => setTimeout(r, 30)); setQuotes(findQuotes(text.slice(0, 200_000), kjv)); } else setNoText(true); }
    setBusy(false);
  };
  const uniq = refs ? [...new Map(refs.map((r) => [label(r), r])).values()] : [];
  const plan = () => {
    const items: Chapter[] = uniq.map((r) => r.verse ? { book: r.book, chapter: r.chapter, from: Math.max(1, r.verse - 3), to: Math.min(versesIn(r.book, r.chapter), (r.verseEnd ?? r.verse) + 3) } : { book: r.book, chapter: r.chapter }).filter((c) => !c.from || c.from <= c.to!);
    if (!items.length) return;
    const p: PlanDef = { id: `mine-${Date.now().toString(36)}`, kind: 'custom', title: (name || 'From my notes').slice(0, 40), blurb: '', items, days: items.length, fixed: items.map((c) => [c]), built: 'Made from the verses in a document of yours, with a little around each one.' };
    begin(p); go(`/study/plans?plan=${p.id}`);
  };
  return <Page title="Verses in a document" hint="Sermon notes, an article, that essay from 2019. Your phone does the reading, so nothing gets uploaded and nothing is kept.">
    <label className="file-pick btn quiet block"><FileText size={17} aria-hidden="true" />Choose a file<input type="file" className="sr-only" accept=".docx,.txt,.md,text/plain" onChange={(e) => { void file(e.target.files?.[0]); e.target.value = ''; }} /></label>
    <label><span className="field-label">Or paste the words</span><textarea className="field2 area" rows={7} value={text} onChange={(e) => { setText(e.target.value); setRefs(null); }} /></label>
    <div className="group"><Row icon={HelpCircle} label="Look for quotes too" sw={{ on: deep, set: setDeep }} /></div>
    <button className="btn-sunset block" disabled={!text.trim() || busy} onClick={() => void find()}>{busy ? 'Looking…' : 'Find the verses'}</button>
    {refs && <section className="stack" aria-live="polite"><Head icon={Check} title={uniq.length ? `${uniq.length} written out` : 'No references written out'} />
      {uniq.length > 0 && <><div className="story-list">{uniq.map((r) => <RefLink key={label(r)} to={label(r)} />)}</div><div className="btn-row"><button className="btn" onClick={plan}>Turn it into a reading plan</button>{uniq.length > 1 && <button className="btn quiet" onClick={() => go(`/study/compare?a=${encodeURIComponent(label(uniq[0]))}&b=${encodeURIComponent(label(uniq[1]))}`)}>Compare the first two</button>}<button className="btn quiet" onClick={() => void shareText(name || 'Verses', uniq.map(label).join('\n'))}>Share the list</button></div></>}</section>}
    {refs && deep && !busy && (noText ? <p className="note-card">To spot quotes without a reference, your phone needs its own copy of the KJV. Download it in the Bible, then come back.</p> : <section className="stack"><Head icon={FileText} title={quotes.length ? 'These sound like scripture' : 'No quotes spotted'} />
      {quotes.map((q) => <div key={q.at} className="card stack"><p>{q.snippet}</p><p className="hint">{q.how === 'quoted' ? 'Matches the KJV' : 'Close to the KJV'}{q.candidates.length > 1 ? '. It could be any of these.' : '.'}</p><div className="story-list">{q.candidates.map((c) => <RefLink key={label(c)} to={label(c)} />)}</div></div>)}</section>)}
  </Page>;
}
