import { useEffect, useMemo, useState } from 'react';
import { CareCard } from '../../components/CareNote';
import { useCare } from '../../lib/care/useCare';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Map as MapIcon, Sparkles } from 'lucide-react';
import { getChapter, parseRef, type Verse } from '../../lib/bible';
import { usePersist } from '../../lib/store';
import { HEADINGS_SOURCE, loadHeadings } from '../../lib/study/data';
import { BEYOND, cardFor, showCard } from '../../lib/study/beyond';
import { headsUp } from '../../lib/study/headsup';
import { interlinear, isRtl, langTag, INTERLINEAR_SOURCE } from '../../lib/study/original';
import { newQ, type Q } from '../../lib/study/questions';
import { LENGTHS, LEVELS, buildSession, levelFor, resumeAt, sections, stage, type Length, type Level, type Saved, type Step } from '../../lib/study/session';
import { versesIn } from '../../lib/study/plans';
import { WORLD_SOURCES } from '../../lib/study/world';
import { eraOf, ERAS } from '../../lib/study/eras';
import { play } from '../../lib/sound';
import { notify, tap } from '../../ui/kit';
import { ConnectionsLens } from '../StudyLenses';
import { BookFactsCard, EmpathyLens, PlacesAuto, ReadersCard } from './lenses';
import { ButGod } from './Beyond';
import ShareSheet from './ShareSheet';
import { Draft, Listen, Page, Waiting, useLoad, useLog, useMinutes } from './bits';

const LENS_NAME: Record<string, string> = { EMPATHY: 'The people in it', HISTORY: 'The world around it', CONNECTIONS: 'What it links to', LANGUAGE: 'The original words' };

/** Guided session (STU-003, STU-010, STU-030 to STU-033): before, through, after. Every step can be skipped, and it opens
 *  where it was left. */
export default function Session() {
  const go = useNavigate();
  const [params] = useSearchParams();
  const [last] = usePersist('study:last', 'Luke 19');
  const r = parseRef(params.get('ref') ?? last)[0] ?? { book: 'Luke', chapter: 19 };
  const ref = `${r.book} ${r.chapter}`;
  const [base] = usePersist<Level>('study:level', 2);
  const [perBook, setPerBook] = usePersist<Record<string, Level>>('study:level-book', {});
  const level = levelFor(r.book, base, perBook);
  const [saved, setSaved] = usePersist<Saved | null>('study:session', null);
  const live = saved?.ref === ref ? saved : null;
  const [length, setLength] = useState<Length>(LEVELS[level - 1].length);
  const verses = useLoad(() => getChapter(r.book, r.chapter), [ref]);
  const heads = useLoad(loadHeadings, []);
  const secs = useMemo(() => sections(r.chapter, versesIn(r.book, r.chapter), heads && heads !== 'err' ? heads[r.book] : undefined), [ref, heads]);
  const steps = useMemo(() => buildSession({ length: live?.length ?? length, level, sections: secs }), [live?.length, length, level, secs]);
  const at = resumeAt(live, ref, steps.length);
  const { add } = useLog(); const mins = useMinutes();
  const [qs, setQs] = usePersist<Q[]>('study:questions', []);
  const [ask, setAsk] = useState('');
  useEffect(() => { window.scrollTo({ top: 0 }); }, [at]);
  const care = useStepCare(live ? steps[at].kind : undefined, r.book, r.chapter, live?.answers[at], at);

  if (!live) return <Page title={ref} hint="Before, through, after. Skip anything you like, and leave whenever you like: it'll open right where you stopped.">
    {headsUp(r.book, r.chapter) && <p className="note-card">{headsUp(r.book, r.chapter)}</p>}
    <fieldset className="stack"><legend className="field-label">How long have you got?</legend><div className="group">{LENGTHS.map((l) => <button key={l.id} type="button" className="row" aria-pressed={length === l.id} onClick={() => { tap(); setLength(l.id); }}><span className="row-label">{l.label}<small className="row-sub">{l.sub}</small></span></button>)}</div></fieldset>
    <label className="stack"><span className="field-label">Level for {r.book}</span><select className="field2" value={level} onChange={(e) => setPerBook({ ...perBook, [r.book]: Number(e.target.value) as Level })}>{LEVELS.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></label>
    <button className="btn-sunset block" disabled={heads === null} onClick={() => { play('nav'); setSaved({ ref, length, at: 0, answers: {}, started: Date.now() }); }}>Start</button>
  </Page>;

  const step = steps[at], end = at === steps.length - 1;
  const move = (d: number) => { tap(); setSaved({ ...live, at: Math.min(steps.length - 1, Math.max(0, at + d)) }); };
  const answer = (t: string) => setSaved({ ...live, answers: { ...live.answers, [at]: t } });
  const finish = () => {
    play('achievement'); const asked = qs.filter((q) => q.ref === ref && q.at >= live.started).length;
    add({ kind: 'session', ref, mins: mins(), questions: asked || undefined, skill: 'grouping' });
    setSaved(null); notify('Done. See you when you see you.'); go(`/study?ref=${encodeURIComponent(ref)}`);
  };
  return <div className="scr st"><div className="scr-in session">
    <header className="ses-top"><button className="ibtn" aria-label="Leave the session. It keeps your place" onClick={() => go(-1)}><ArrowLeft size={20} /></button>
      <div><h1>{ref}</h1><p aria-live="polite">{stage(step).charAt(0) + stage(step).slice(1).toLowerCase()} · step {at + 1} of {steps.length}</p></div></header>
    <div className="ses-dots" aria-hidden="true">{steps.map((_, i) => <i key={i} data-on={i <= at || undefined} />)}</div>
    <main className="ses-body"><StepView step={step} book={r.book} chapter={r.chapter} verses={verses === 'err' ? 'err' : verses} level={level} value={live.answers[at] ?? ''} set={answer} answers={steps.map((s, i) => (s.kind === 'digest' && live.answers[i]?.trim() ? [s.prompt, live.answers[i]] : null)).filter((x): x is string[] => !!x)} /><CareCard care={care} /></main>
    {!end && at > 0 && <form className="ask-row" onSubmit={(e) => { e.preventDefault(); if (!ask.trim()) return; setQs((l) => [...l, newQ(ask, ref, Date.now())]); setAsk(''); notify('Saved to your questions.'); }}>
      <label className="sr-only" htmlFor="ses-q">Got a question?</label><input id="ses-q" className="field2" value={ask} onChange={(e) => setAsk(e.target.value)} placeholder="Got a question? Park it here" /><button className="btn quiet" disabled={!ask.trim()}>Save</button></form>}
    <nav className="ses-nav" aria-label="Session steps"><button className="btn quiet" disabled={at === 0} onClick={() => move(-1)}><ArrowLeft size={16} aria-hidden="true" />Back</button>
      {end ? <button className="btn-sunset" onClick={finish}>Finish</button> : <button className="btn" onClick={() => move(1)}>{step.kind === 'digest' && !live.answers[at]?.trim() ? 'Skip' : 'Next'}<ArrowRight size={16} aria-hidden="true" /></button>}</nav>
  </div></div>;
}

type StepProps = { step: Step; book: string; chapter: number; verses: Verse[] | null | 'err'; level: Level; value: string; set: (v: string) => void; answers: string[][] };
/** What they write in a step, watched by the screen the steps are on: so the next step, or another tab, doesn't take the card away (SUP-009).
 *  `at` is which step it is: the last words on one are judged on the way to the next. */
export function useStepCare(kind: Step['kind'] | undefined, book: string, chapter: number, value = '', at = 0) {
  const [after] = usePersist(`journal:${book} ${chapter}`, { text: '', share: 'private' });
  return useCare([kind === 'digest' ? value : '', kind === 'after' ? after.text : ''], `${book} ${chapter} ${at}`);
}
export function StepView({ step, book, chapter, verses, level, value, set, answers }: StepProps) {
  const go = useNavigate(), ref = `${book} ${chapter}`;
  const [last, setLast] = usePersist('beyond:last', 0);
  const [now] = useState(() => Date.now());
  const [journal, setJournal] = usePersist(`journal:${ref}`, { text: '', share: 'private' });
  const [sharing, setSharing] = useState(false);
  if (step.kind === 'before') { const e = eraOf(book, chapter);
    const where = e === null ? 'Nobody can put a date on this part.' : `You're in: ${ERAS[e].name}. ${ERAS[e].about}`, look = "First, skim it for shape. Who's there, where are they, and what's different by the end?";
    return <><h2>Before you read</h2><p>{where}</p><p>{look}</p><div className="btn-row"><Listen texts={[where, look]} /></div><Draft /><p className="srcs">{WORLD_SOURCES}</p><BookFactsCard book={book} /></>; }
  if (step.kind === 'read') {
    if (!verses || verses === 'err') return <Waiting v={verses} what={`Opening ${ref}…`} />;
    const list = verses.filter((v) => v.verse >= step.section.from && v.verse <= step.section.to), card = cardFor(book, chapter);
    const here = card && Number(/:(\d+)/.exec(card.ref)![1]) >= step.section.from && Number(/:(\d+)/.exec(card.ref)![1]) <= step.section.to;
    return <>{step.section.heading && <h2>{step.section.heading}</h2>}
      <blockquote className="passage big" lang="en">{list.map((v) => <span key={v.verse}><sup aria-hidden="true">{v.verse}</sup>{v.text} </span>)}</blockquote>
      <div className="btn-row"><Listen key={step.section.from} texts={list.map((v) => v.text)} /><button className="chip" onClick={() => go(`/study?ref=${encodeURIComponent(`${ref}:${step.section.from}`)}&lens=language`)}>Look closer at a word</button></div>
      {step.section.heading && <p className="srcs">{HEADINGS_SOURCE}</p>}
      {card && here && (showCard(last, now) ? <><p className="hint"><Sparkles size={14} aria-hidden="true" /> There's a card for this one.</p><ButGod c={BEYOND.find((b) => b.id === card.id)!} onFlip={() => setLast(now)} /></> : null)}
    </>;
  }
  if (step.kind === 'digest') return <><h2><label htmlFor="digest">{step.prompt}</label></h2><p className="hint">Look away from the text and answer from memory. Messy is fine. The questions in a session are ours, and still a draft.</p><textarea id="digest" className="field2 area" rows={6} value={value} onChange={(e) => set(e.target.value)} /></>;
  if (step.kind === 'lens') return <><h2>{LENS_NAME[step.lens]}</h2><div className="study inline-lens"><div className="lens">
    {step.lens === 'EMPATHY' ? <EmpathyLens book={book} chapter={chapter} /> : step.lens === 'CONNECTIONS' ? <><p className="hint">What does verse 1 remind you of? Have a guess, then look.</p><ConnectionsLens book={book} chapter={chapter} verse={1} /></> : step.lens === 'LANGUAGE' ? <Originals book={book} chapter={chapter} /> : <><BookFactsCard book={book} /><PlacesAuto book={book} chapter={chapter} verse={1} />{level >= 4 && <ReadersCard book={book} chapter={chapter} verse={1} />}</>}</div></div></>;
  if (step.kind === 'map') return <><h2>Put it on one page</h2><p>Drop in the people, places and turning points. Join the ones that belong together, and mark the verse that holds it all up.</p><button className="btn block" onClick={() => go(`/study/map?ref=${encodeURIComponent(ref)}`)}><MapIcon size={18} aria-hidden="true" />Open a map for {ref}</button><p className="hint">Come back when you're done. This will still be here.</p></>;
  if (step.kind === 'review') return <><h2>Now without looking</h2><p>Tell the whole chapter in five sentences, out loud or to yourself. Then check what you said along the way.</p>{answers.length ? <dl className="facts">{answers.map(([q, a]) => <div key={q + a}><dt>{q}</dt><dd>{a}</dd></div>)}</dl> : <p className="hint">You didn't write anything down, which is allowed.</p>}</>;
  return <><h2><label htmlFor="after">What jumped off the page?</label></h2><textarea id="after" className="field2 area" rows={6} value={journal.text} onChange={(e) => setJournal({ ...journal, text: e.target.value })} /><p className="hint">Private. It's saved with your notes on {ref}.</p>
    <div className="btn-row"><button className="chip" onClick={() => go(`/study/journals?ref=${encodeURIComponent(ref)}`)}>Try a guided journal</button><button className="chip" onClick={() => go(`/study/cards?add=${encodeURIComponent(ref)}`)}>Remember a verse</button>
      {journal.text.trim() && <button className="chip" onClick={() => { tap(); setSharing(true); }}>Share this thought</button>}</div>
    <ShareSheet draft={sharing ? { what: 'insight', ref, text: journal.text } : null} wall onClose={() => setSharing(false)} /></>;
}
function Originals({ book, chapter }: { book: string; chapter: number }) {
  const go = useNavigate();
  const w = useLoad(() => interlinear(book, chapter), [book, chapter]);
  if (!w || w === 'err') return <Waiting v={w} />;
  const list = w[1] ?? [];
  return <><ul className="story-list" dir={list[0] && isRtl(list[0].language) ? 'rtl' : 'ltr'}>{list.map((x) => <li key={x.pos}><span lang={langTag(x.language)}>{x.text}</span> <small dir="ltr">{x.gloss}</small></li>)}</ul>
    <button className="btn quiet" onClick={() => go(`/study?ref=${encodeURIComponent(`${book} ${chapter}`)}&lens=language`)}>Open every verse, word by word</button><p className="srcs">{INTERLINEAR_SOURCE}</p></>;
}
