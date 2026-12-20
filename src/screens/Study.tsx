import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BookOpen, CalendarCheck, Check, ChevronLeft, ChevronRight, Globe2, ListChecks, Network, Search, Users } from 'lucide-react';
import { Icon } from '../components/Icons';
import { getChapter, parseRef, type Verse } from '../lib/bible';
import { usePersist } from '../lib/store';
import { play } from '../lib/sound';
import { notesFor, WRITTEN, type Perspective, type Custom } from '../lib/study/passages';
import { meanwhileFor, pct, tickStep, yr, WORLD_SOURCES, type Meanwhile } from '../lib/study/world';
import { familyOf, halfSibling, label, peopleIn, person, PEOPLE_SOURCES, type Person } from '../lib/study/people';
import { daysOf, firstUnread, fmtMin, isRead, markRead, minutes, newUserPlan, toDay } from '../lib/study/plans';
import { usePlans } from '../lib/study/usePlans';
import { Clamp, Fold, Sheet, notify, tap } from '../ui/kit';
import { ConnectionsLens, VerseNotes, WordsLens } from './StudyLenses';

// Study session for ANY chapter (STU-010, STU-030–033, STU-040–044). Automatic lenses work everywhere:
// Meanwhile in the world (History) and Family. Hand-written notes (history points, culture and customs, language,
// imagined perspectives, places) appear where they've been written; elsewhere the lens says so honestly.
// Review states (PIPE-001): draft → auto_checked → expert_reviewed → live. Drafts carry a visible badge.

const LENS_KEYS = ['HISTORY', 'LANGUAGE', 'CONNECTIONS', 'HUMAN', 'FAMILY', 'PLACES'] as const;
type LensKey = (typeof LENS_KEYS)[number];
const ERAS = [['Patriarchs', 'Genesis 12'], ['Exodus', 'Exodus 3'], ['Kings', '1 Samuel 16'], ['Exile', 'Daniel 1'], ['Jesus', 'Luke 2'], ['Early Church', 'Acts 2']] as const;
const ERA_X = [8, 24.5, 41, 57.5, 74, 90];
const STEPS = ['BEFORE', 'THROUGH', 'AFTER'] as const;
const GOSPELS = ['Matthew', 'Mark', 'Luke', 'John'];

function eraOf(book: string, m: Meanwhile | { none: string }): number {
  if (GOSPELS.includes(book)) return 4;
  if ('none' in m) return 0;
  const y = m.here[0];
  return y < -1500 ? 0 : y < -1100 ? 1 : y < -586 ? 2 : y < 0 ? 3 : 5;
}

// Jerusalem to Jericho, drawn west to east as on a map: about +750 m down to about −250 m.
const Climb = () => (
  <svg className="climb" viewBox="0 0 320 142" role="img" aria-label="Elevation from Jerusalem, about 750 metres above sea level, down to Jericho, about 250 metres below sea level, over about 25 kilometres">
    <defs><linearGradient id="climb-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#F3C39E" stopOpacity=".32" /><stop offset="1" stopColor="#F3C39E" stopOpacity="0" /></linearGradient></defs>
    <line x1="8" x2="312" y1="94" y2="94" className="sea" />
    <text x="312" y="89" textAnchor="end" className="lbl dim">sea level</text>
    <path d="M24 26 C70 24 92 40 120 58 S180 92 214 104 S270 116 296 117 L296 124 L24 124 Z" fill="url(#climb-fill)" />
    <path d="M24 26 C70 24 92 40 120 58 S180 92 214 104 S270 116 296 117" className="ridge" />
    <circle cx="24" cy="26" r="4.5" className="pin" /><circle cx="296" cy="117" r="4.5" className="pin" />
    <text x="24" y="14" className="lbl">Jerusalem  +750 m</text>
    <text x="296" y="140" textAnchor="end" className="lbl">Jericho  −250 m</text>
    <text x="24" y="140" className="lbl dim">about 25 km east</text>
  </svg>
);

/** Who ruled and what else was happening. Rows are labelled directly; tap a bar for its note. */
function MeanwhileView({ m }: { m: Meanwhile }) {
  const [pick, setPick] = useState<string | null>(null);
  const sel = m.lanes.flatMap((l) => l.bands).find((b) => b.label === pick);
  const step = tickStep(m.window);
  const ticks: number[] = [];
  for (let t = Math.ceil(m.window[0] / step) * step; t <= m.window[1]; t += step) ticks.push(t);
  const x0 = pct(m.here[0], m.window), x1 = pct(m.here[1], m.window);
  return <div className="mw">
    <h3 className="mw-h"><Globe2 size={18} aria-hidden="true" />Meanwhile in the world</h3>
    <div className="mw-chart">
      <div className="mw-here" style={{ left: `calc(64px + (100% - 64px) * ${x0 / 100})`, width: `calc((100% - 64px) * ${(x1 - x0) / 100})` }} aria-hidden="true"><span>this story</span></div>
      {m.lanes.map((l) => <div key={l.name} className="mw-lane"><span className="mw-name">{l.name}</span>
        <div className="mw-track">{l.bands.map((b) => <button key={b.label} className="mw-band" aria-pressed={pick === b.label}
          aria-label={`${b.label}, ${l.name}, ${yr(b.from)} to ${yr(b.to)}`}
          style={{ left: `${pct(b.from, m.window)}%`, width: `${pct(b.to, m.window) - pct(b.from, m.window)}%` }}
          onClick={() => { tap(); setPick(pick === b.label ? null : b.label); }}>{b.label}</button>)}</div></div>)}
      <div className="mw-ticks" aria-hidden="true">{ticks.map((t) => <span key={t} style={{ left: `${pct(t, m.window)}%` }}>{yr(t)}</span>)}</div>
    </div>
    <p className="mw-note" aria-live="polite">{sel ? <><b>{sel.label}</b> ({yr(sel.from)} to {yr(sel.to)}). {sel.note}</> : m.note}</p>
    {m.anchors.length > 0 && <Fold icon={Globe2} title="How far away is it?">
      <ul className="mw-anchors">{m.anchors.map((a) => <li key={a.text}><span className="mw-dist">{a.years < 0 ? `about ${-a.years} years earlier` : `about ${a.years} years later`}</span>{a.text}</li>)}</ul>
    </Fold>}
  </div>;
}

function Customs({ list }: { list: Custom[] }) {
  const go = useNavigate();
  return <Fold icon={ListChecks} title="Culture and customs" defaultOpen>
    <div className="cus">{list.map((c) => <article key={c.name} className="cus-item">
      <h4>{c.name}</h4><p>{c.what}</p><p className="cus-here"><b>Here:</b> {c.inPassage}</p>
      <button className="link" onClick={() => go(`/bible?ref=${encodeURIComponent(c.refs.split(/[;,]/)[0].replace(/:.*/, ''))}`)}>{c.refs}</button>
    </article>)}</div>
  </Fold>;
}

/** Imagined perspectives: the text first, then one way it might have felt, sometimes a second. */
function People({ list }: { list: Perspective[] }) {
  const go = useNavigate();
  const [who, setWho] = useState(0);
  const p = list[Math.min(who, list.length - 1)];
  return <div className="ppl">
    <p className="ppl-label"><Users size={16} aria-hidden="true" />Imagined, not recorded. One way it could have felt.</p>
    <div className="ppl-pick" role="tablist" aria-label="Whose eyes">{list.map((x, i) =>
      <button key={x.who} role="tab" aria-selected={x === p} onClick={() => setWho(i)}>{x.who}</button>)}</div>
    <article className="ppl-card" role="tabpanel" aria-label={p.who}>
      <p className="ppl-role">{p.role}</p>
      <div className="ppl-text"><span>In the text</span><p>{p.textSays}</p>
        <button className="link" onClick={() => go(`/bible?ref=${encodeURIComponent(p.refs.replace(/:.*/, ''))}`)}>Read {p.refs}</button></div>
      <div className="ppl-imagine"><span>Imagine</span>{p.imagine.map((t) => <p key={t.slice(0, 24)}>{t}</p>)}</div>
      {p.otherWay && <div className="ppl-other"><span>Another way to see it</span><Clamp text={p.otherWay} lines={3} /></div>}
    </article>
  </div>;
}

/** Family: everyone named in the chapter, then the chosen person's family, three generations deep. Tap anyone to move. */
function FamilyView({ named }: { named: Person[] }) {
  const [focus, setFocus] = useState<string | null>(null);
  const me = person(focus ?? named[0]?.id ?? '');
  if (!me) return <p className="lens-empty">No one in this chapter appears in the family tree yet. It grows as more families are added and checked.</p>;
  const f = familyOf(me.id);
  const Chip = ({ p, note }: { p: Person; note?: string }) => <button className="fam-chip" aria-current={p.id === me.id || undefined}
    onClick={() => { tap(); setFocus(p.id); }}>{label(p)}{note && <small>{note}</small>}</button>;
  const Row = ({ title, list }: { title: string; list: { p: Person; note?: string }[] }) => list.length ? <div className="fam-row"><span>{title}</span><div>{list.map((x) => <Chip key={x.p.id} {...x} />)}</div></div> : null;
  const none = !f.parents.length && !f.spouses.length && !f.siblings.length && !f.children.length && !f.kin.length;
  return <div className="fam">
    <p className="ppl-label"><Network size={16} aria-hidden="true" />Named in this chapter</p>
    <div className="ppl-pick">{named.map((p) => <button key={p.id} role="tab" aria-selected={p.id === me.id} onClick={() => setFocus(p.id)}>{label(p)}</button>)}</div>
    <div className="fam-tree" aria-live="polite">
      <Row title="Grandparents" list={f.grandparents.map((p) => ({ p }))} />
      <Row title="Parents" list={f.parents.map((p) => ({ p }))} />
      <div className="fam-row fam-me"><span>{me.name}</span><div><Chip p={me} note={me.ref} />{f.spouses.map((p) => <Chip key={p.id} p={p} note="married" />)}</div></div>
      <Row title="Brothers and sisters" list={f.siblings.map((p) => ({ p, note: halfSibling(me, p) ? 'half' : undefined }))} />
      <Row title="Children" list={f.children.map((p) => ({ p }))} />
      <Row title="Other family" list={f.kin.map(({ p, how }) => ({ p, note: how }))} />
      {none && <p className="lens-empty">The Bible doesn't name {me.name}'s family.</p>}
    </div>
  </div>;
}

export default function Study() {
  const go = useNavigate();
  const [params, setParams] = useSearchParams();
  const [last, setLast] = usePersist('study:last', 'Luke 19');
  const r = parseRef(params.get('ref') ?? last)[0] ?? { book: 'Luke', chapter: 19 };
  const { book, chapter } = r;
  const ref = `${book} ${chapter}`;
  const notes = notesFor(book, chapter);
  const { byId, mine, save, wpm } = usePlans();
  const plan = byId(params.get('plan'));
  const dayIx = Number(params.get('day') ?? -1);
  const [step, setStep] = useState<(typeof STEPS)[number]>('THROUGH');
  const [lens, setLens] = useState<LensKey>('HISTORY');
  const [verses, setVerses] = useState<Verse[] | null>(null);
  const [pickOpen, setPickOpen] = useState(false);
  const [q, setQ] = useState('');
  const [saved, setSaved] = usePersist(`bm:${ref}`, false);
  const [journal, setJournal] = usePersist(`journal:${ref}`, { text: '', share: 'private' });
  const world = useMemo(() => meanwhileFor(book, chapter), [book, chapter]);
  const named = useMemo(() => (verses ? peopleIn(book, chapter, verses.map((v) => v.text).join(' ')) : []), [verses, book, chapter]);

  useEffect(() => { setLast(ref); setVerses(null); getChapter(book, chapter).then(setVerses).catch(() => setVerses([])); }, [ref]);
  const focusNo = notes?.focus?.verse ?? 1;
  // Any verse can be studied (STU-014, STU-045): the lenses follow the verse on screen.
  const [vno, setVno] = useState(focusNo);
  useEffect(() => setVno(focusNo), [ref, focusNo]);
  const lastVerse = verses?.length ? verses[verses.length - 1].verse : 1;
  const focus = verses?.find((v) => v.verse === vno)?.text ?? null;
  const word = vno === focusNo ? notes?.focus?.word : undefined;
  const parts = focus ? (word ? focus.split(new RegExp(`(${word})`, 'i')) : [focus]) : [];
  const si = STEPS.indexOf(step);
  const era = eraOf(book, world);
  const open = (to: string, keep = true) => { tap(); const n = new URLSearchParams(keep ? params : undefined); n.set('ref', to); setParams(n); setPickOpen(false); setStep('THROUGH'); setLens('HISTORY'); window.scrollTo({ top: 0 }); };
  const up = plan ? mine[plan.id] : undefined;
  const planDays = plan ? daysOf(plan, up) : [];
  const day = plan && dayIx >= 0 ? planDays[dayIx] ?? null : null;
  const dayRead = !!day && isRead(day, up);
  const finishDay = () => {
    if (!plan || !day) return;
    const next = markRead(day, up ?? newUserPlan(toDay(new Date())));
    save(plan.id, next); play('achievement'); tap([10, 40, 20]);
    const n = firstUnread(planDays, next);
    if (n === null) { notify(`That's the whole plan. Well done, faithful reader.`); go(`/study/plans?plan=${plan.id}`); return; }
    notify(`Day ${dayIx + 1}, done. Day ${n + 1} is ready when you are.`);
    setParams({ ref: `${planDays[n][0].book} ${planDays[n][0].chapter}`, plan: plan.id, day: String(n) });
  };
  const hits = q.trim() ? parseRef(q).slice(0, 5) : [];

  const status = (s?: { status: string }) => (s?.status === 'live' ? <span className="badge-src">Checked</span> : <span className="badge-draft">Draft · awaiting expert review</span>);
  const empty = (what: string) => <p className="lens-empty">Nobody has written the {what} for {ref} yet. They'll show up here once they're written and checked. The world timeline and family tree work for every chapter.</p>;
  const panel = () => {
    if (lens === 'HISTORY') return <>
      <div className="head"><h2>{notes?.history?.title ?? 'History'}</h2>{status(notes?.history)}</div>
      {notes?.history && <ul>{notes.history.points.map(([b, t]) => <li key={b}><b>{b}:</b> {t}</li>)}</ul>}
      {notes?.history?.customs && <Customs list={notes.history.customs} />}
      {'none' in world ? <p className="lens-empty">{world.none}</p> : <MeanwhileView m={world} />}
      <p className="srcs">{notes?.history ? `${notes.history.sources} · ` : ''}{WORLD_SOURCES}</p>
    </>;
    if (lens === 'LANGUAGE') return <>
      {notes?.language && vno === focusNo && <>
        <div className="head"><h2>{notes.language.title}</h2>{status(notes.language)}</div>
        <ul>{notes.language.points.map(([b, t]) => <li key={b}><b>{b}:</b> {t}</li>)}</ul><p className="srcs">{notes.language.sources}</p>
      </>}
      <div className="head"><h2>Word by word</h2><span className="badge-src">Sourced</span></div>
      <WordsLens book={book} chapter={chapter} verse={vno} />
      <VerseNotes book={book} chapter={chapter} verse={vno} onVerse={setVno} />
    </>;
    if (lens === 'CONNECTIONS') return <>
      <div className="head"><h2>Connections</h2><span className="badge-src">Sourced</span></div>
      <ConnectionsLens book={book} chapter={chapter} verse={vno} />
    </>;
    if (lens === 'HUMAN') return notes?.human ? <>
      <div className="head"><h2>Inside the story</h2>{status(notes.human)}</div><People list={notes.human.people} /><p className="srcs">{notes.human.sources}</p>
    </> : <><div className="head"><h2>Inside the story</h2></div>{empty('imagined perspectives')}</>;
    if (lens === 'FAMILY') return <>
      <div className="head"><h2>Family</h2>{status({ status: 'draft' })}</div>
      {verses === null ? <p className="lens-empty">Reading the chapter…</p> : <FamilyView key={ref} named={named} />}<p className="srcs">{PEOPLE_SOURCES}</p>
    </>;
    return notes?.geography ? <>
      <div className="head"><h2>{notes.geography.title}</h2>{status(notes.geography)}</div>
      {notes.geography.climb && <Climb />}
      <ul>{notes.geography.points.map(([b, t]) => <li key={b}><b>{b}:</b> {t}</li>)}</ul><p className="srcs">{notes.geography.sources}</p>
    </> : <><div className="head"><h2>Places</h2></div>{empty('place notes')}</>;
  };

  return (
    <div className="page px frame study" style={{ minHeight: '100dvh' }}>
      <div className="art" aria-hidden="true" />
      <div className="page-inner">
        <nav className="btadots" aria-label="Session steps">
          <div className="labels">{STEPS.map((s, i) => <span key={s} style={{ display: 'contents' }}>{i > 0 && <span aria-hidden="true">—</span>}<button aria-current={s === step ? 'step' : undefined} data-sound="none" onClick={() => { if (s !== step) play(s === 'AFTER' ? 'achievement' : 'nav'); setStep(s); }}>{s}</button></span>)}</div>
          <div className="track" aria-hidden="true"><i style={{ width: `${si * 50}%` }} />{[0, 50, 100].map((p, i) => <b key={p} className={i === si ? 'on' : ''} style={{ left: `${p}%` }} />)}</div>
        </nav>
        <header className="passage-head">
          <button className="icon-btn" aria-label="Back" onClick={() => go(-1)}><Icon n="back" /></button>
          <button className="study-title" aria-label={`${ref}. Choose another chapter or plan`} onClick={() => setPickOpen(true)}><h1>{ref}</h1><p>{notes?.title ?? (plan ? plan.title : 'Tap to choose a chapter')}</p></button>
          <button className="icon-btn" aria-label={saved ? 'Remove bookmark' : 'Bookmark this chapter'} aria-pressed={saved} onClick={() => setSaved(!saved)} style={saved ? { color: '#F7C08a' } : undefined}><Icon n="bookmark" /></button>
        </header>

        {plan && day && <div className="plan-bar">
          <span className="plan-day">Day {dayIx + 1} of {planDays.length} · {fmtMin(minutes(day, wpm))}</span>
          <div className="plan-chaps">{day.map((c) => { const id = `${c.book} ${c.chapter}`; return <button key={id} aria-current={id === ref || undefined} onClick={() => open(id)}>{day.length > 1 && c.book === day[0].book ? c.chapter : id}</button>; })}</div>
          <button className="plan-done" onClick={finishDay}>{dayRead ? <><Check size={16} />Read</> : <><CalendarCheck size={16} />Mark day read</>}</button>
        </div>}

        <nav className="timeline" aria-label="Where am I? Bible timeline">
          <div className="line"><i style={{ width: `${ERA_X[era]}%` }} /></div>
          <ol>{ERAS.map(([e, to], i) => <li key={e} style={{ '--x': `${ERA_X[i]}%` } as React.CSSProperties}><button aria-current={i === era ? 'step' : undefined} aria-label={i === era ? `${e}: you are here` : `${e}: open ${to}`} onClick={() => i !== era && go(`/bible?ref=${encodeURIComponent(to)}`)}><span className="dot" />{e}</button></li>)}</ol>
        </nav>

        {step === 'BEFORE' && <section className="glass" style={{ padding: 24 }}>
          <h2 style={{ font: '600 24px var(--font-body)' }}>Before you read</h2>
          <p style={{ color: 'rgba(250,248,255,.75)', fontSize: 19, margin: '10px 0' }}>{'none' in world ? world.none : world.note} Have a look at the timeline under History, then read the chapter in full.</p>
          <div style={{ marginTop: 18, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button className="btn-sunset" style={{ height: 56, padding: '0 26px' }} onClick={() => setStep('THROUGH')}>Start studying</button>
            <button className="btn-ghost" style={{ height: 56, padding: '0 22px' }} onClick={() => go(`/bible?ref=${encodeURIComponent(ref)}`)}><BookOpen size={20} />Read {ref}</button>
          </div>
        </section>}

        {step === 'THROUGH' && <div className="study-grid">
          <div>
            <p className="focus-verse" lang="en">
              {verses === null ? `Loading ${ref}…` : !focus ? `${ref} didn't load. Check your connection; chapters you've opened before work offline.` : parts.map((p, i) => word && p.toLowerCase() === word
                ? <button key={i} className="word" onClick={() => setLens('LANGUAGE')} style={{ font: 'inherit' }}>{p}</button> : <span key={i}>{p}</span>)}
            </p>
            <div className="verse-step" role="group" aria-label="Which verse to study">
              <button className="icon-btn" aria-label="Previous verse" disabled={vno <= 1} onClick={() => { tap(); setVno(vno - 1); }}><ChevronLeft size={20} /></button>
              <span aria-live="polite">Verse {vno}{verses?.length ? ` of ${lastVerse}` : ''}</span>
              <button className="icon-btn" aria-label="Next verse" disabled={vno >= lastVerse} onClick={() => { tap(); setVno(vno + 1); }}><ChevronRight size={20} /></button>
            </div>
            <div className="focus-meta"><span>{ref}:{vno}</span><button className="link" onClick={() => go(`/bible?ref=${encodeURIComponent(ref)}`)}>Read the whole chapter</button></div>
          </div>
          <section className="lens" aria-label="Study lenses">
            <div role="tablist">{LENS_KEYS.map((k) => <button key={k} role="tab" id={`t-${k}`} aria-selected={lens === k} aria-controls="lens-panel" onClick={() => setLens(k)}>{k}</button>)}</div>
            <div id="lens-panel" role="tabpanel" aria-labelledby={`t-${lens}`}>{panel()}</div>
          </section>
        </div>}

        {step === 'AFTER' && <section className="glass" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <label htmlFor="j" style={{ font: '600 24px var(--font-body)' }}>What jumped off the page?</label>
          <textarea id="j" value={journal.text} onChange={(e) => setJournal({ ...journal, text: e.target.value })} rows={6}
            style={{ font: '400 19px var(--font-body)', color: 'inherit', background: 'rgba(250,248,255,.06)', border: '1.5px solid rgba(250,248,255,.2)', borderRadius: 18, padding: 16, resize: 'vertical' }} />
          <fieldset style={{ border: 0, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <legend style={{ marginBottom: 10, color: 'rgba(250,248,255,.7)' }}>Who sees this?</legend>
            {[['private', 'Keep private'], ['partner', 'My partner'], ['circle', 'My Circle'], ['anon', 'Post anonymously']].map(([v, l]) =>
              <button key={v} className="chip" data-sound="none" aria-pressed={journal.share === v} onClick={() => { if (journal.share !== v) play('send'); setJournal({ ...journal, share: v }); }}>{l}</button>)}
          </fieldset>
          <p style={{ color: 'rgba(250,248,255,.6)' }}>Saved on this device only.</p>
          {plan && day && !dayRead && <button className="btn-sunset" style={{ height: 56 }} onClick={finishDay}>Mark day {dayIx + 1} read</button>}
        </section>}
      </div>

      <Sheet open={pickOpen} onClose={() => setPickOpen(false)} title="Study something" icon={BookOpen} tall>
        <form onSubmit={(e) => { e.preventDefault(); if (hits[0]) open(`${hits[0].book} ${hits[0].chapter}`, false); }}>
          <label className="sr-only" htmlFor="sq">Any chapter</label>
          <div className="stack"><input id="sq" className="field2" autoComplete="off" placeholder="Any chapter: Ruth 1, Acts 9, Ps 23" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        </form>
        {hits.length > 0 && <div className="group">{hits.map((h) => <button key={h.book + h.chapter} className="row" onClick={() => open(`${h.book} ${h.chapter}`, false)}><span className="ic violet" aria-hidden="true"><Search size={18} /></span><span className="row-label">{h.book} {h.chapter}</span></button>)}</div>}
        <button className="btn block" onClick={() => go('/study/plans')}><CalendarCheck size={18} />Reading plans</button>
        <p className="field-label">Fully written so far</p>
        <div className="group">{WRITTEN.map((w) => <button key={w.book + w.chapter} className="row" onClick={() => open(`${w.book} ${w.chapter}`, false)}><span className="ic gold" aria-hidden="true"><BookOpen size={18} /></span><span className="row-label">{w.book} {w.chapter}<small className="row-sub">{w.title}</small></span></button>)}</div>
      </Sheet>
    </div>
  );
}

