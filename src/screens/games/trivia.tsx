// Make a Quiz (GAM-113): choose a book, a part or a theme, how hard and what sort of questions, and play it alone, with a
// room, or send it to someone. Questions come from the checked bank or straight off the KJV page (lib/games/trivia.ts).
// Questions you type yourself are marked as yours and never leave this phone, so nothing here needs a review queue (GAM-114).
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bookmark, Plus, Send, X } from 'lucide-react';
import { GameFrame, Kicker, Players, Podium, Reveal, ScoreStrip, share, useAnnounce, useSettings, type Score } from './kit';
import { Ask } from './biggames';
import { notify, tap } from '../../ui/kit';
import { getChapter } from '../../lib/bible';
import { loadThemes, readRefs } from '../../lib/scripture/themes';
import { usePersist } from '../../lib/store';
import { newSeed } from '../../lib/games/lots';
import { LEVELS, type Level } from '../../lib/games/content/facts';
import { SECTIONS } from '../../lib/games/content/text';
import * as T from '../../lib/games/trivia';
import '../../styles/trivia.css';

type Props = { onExit: () => void };
const WHERE = { all: 'Whole Bible', s: 'One part', b: 'One book', t: 'A theme' } as const;
type Where = keyof typeof WHERE;
const FIRST: Record<Where, string> = { all: 'all', s: 's:Gospels', b: 'b:Ruth', t: 't:joy' };
const places: Record<Exclude<Where, 'all'>, string[]> = { s: SECTIONS.map(([s]) => s), b: T.PICKABLE, t: Object.keys(T.THEMES) };
const PICK_LABEL = { s: 'Which part?', b: 'Which book?', t: 'Which theme?' };

/** The chapters the quiz needs. `missed` is how many would not load. */
async function read(s: T.Setup): Promise<{ pages: T.Page[]; missed: number }> {
  const needsText = s.kinds.some((k) => k !== 'fact' && k !== 'said');
  const refs = s.from[0] === 't' && needsText ? readRefs((await loadThemes())[1][T.THEMES[s.from.slice(2)]] ?? '') : [];
  const got = await Promise.allSettled(T.pagesFor(s, refs).map(async (p) => ({ ...p, verses: await getChapter(p.book, p.chapter, 'kjv') })));
  return { pages: got.flatMap((g) => (g.status === 'fulfilled' ? [g.value] : [])), missed: got.filter((g) => g.status === 'rejected').length };
}

export function MakeAQuiz({ onExit }: Props) {
  const [params] = useSearchParams();
  const sent = params.get('t'), arrived = useMemo(() => T.fromCode(sent), [sent]);
  const [{ level }] = useSettings();
  const [draft, setDraft] = useState<T.Setup>(() => arrived ?? { from: 'b:Ruth', level, count: 10, kinds: T.kindsFor('b:Ruth'), seed: newSeed() });
  const [own, setOwn] = useState<T.Own[]>([]);
  const [stored, setStored] = usePersist<T.Kept[]>(T.TRIVIA_KEY, []);
  const kept = useMemo(() => T.readKept(stored), [stored]);
  const [stage, setStage] = useState<'make' | 'load' | 'stuck' | 'ready' | 'names' | 'play' | 'done'>(arrived ? 'load' : 'make');
  const [quiz, setQuiz] = useState<T.Trivia[]>([]);
  const [missed, setMissed] = useState(0);
  const [names, setNames] = useState<string[]>([]);
  const [score, setScore] = useState<Record<string, number>>({});
  const [qi, setQi] = useState(0);
  const [right, setRight] = useState<string[]>([]);
  const [shown, setShown] = useState(false);
  const [name, setName] = useState('');
  const [say, region] = useAnnounce();
  const solo = names.length === 1;

  // Each new step takes the reader with it: the button that was tapped is gone.
  const top = useRef<HTMLDivElement>(null), first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } top.current?.focus({ preventScroll: true }); window.scrollTo(0, 0); }, [stage, qi]);

  const run = useRef(0);
  const make = async (s: T.Setup, mine: T.Own[]) => {
    const me = ++run.current; setDraft(s); setStage('load');
    const { pages, missed: gone } = await read(s).catch(() => ({ pages: [], missed: 1 }));
    if (me !== run.current) return;
    const made = T.makeQuiz(s, pages);
    setMissed(gone); setQuiz(T.withOwn(made, mine, s.seed)); setQi(0); setScore({}); setRight([]); setShown(false);
    setStage(made.length >= (gone ? s.count / 2 : 1) ? 'ready' : 'stuck'); // half a quiz because the signal went is not a quiz
  };
  useEffect(() => { if (arrived) void make(arrived, []); return () => { run.current++; }; }, []);

  const start = (who: string[]) => { setNames(who); setScore(Object.fromEntries(who.map((n) => [n, 0]))); setQi(0); setRight([]); setShown(false); setStage('play'); };
  const next = () => {
    const now = { ...score }; for (const n of right) now[n] = (now[n] ?? 0) + 1;
    setScore(now); setRight([]); setShown(false);
    if (qi + 1 < quiz.length) setQi(qi + 1); else setStage('done');
  };
  const scores: Score[] = names.map((n) => [n, score[n] ?? 0]);
  const theme = draft.from[0] === 't';
  const link = `${location.origin}/connect/play?game=trivia&t=${encodeURIComponent(T.toCode(draft))}`;
  const send = () => share(`I made you a Bible quiz: ${T.describe(draft)}. No peeking at the page. ${link}`);
  const keep = (e: FormEvent) => {
    e.preventDefault(); const n = name.trim(); if (!n) { notify('Give it a name first.'); return; }
    setStored([{ id: `${Date.now().toString(36)}${newSeed().toString(36)}`, name: n, setup: draft, own }, ...kept].slice(0, 30)); setName(''); tap(); notify(`${n} is kept on this phone.`);
  };
  const help = <><p>Pick where the questions come from, how hard, and what sort. Your quiz is made on the spot.</p>
    <p>Every question is either from our checked list or taken straight from the King James text, and shows you its verse afterwards. Nothing is written by AI.</p>
    <p>Playing together? One person reads out, everyone answers, then tap who got it.</p></>;

  const body = () => {
    if (stage === 'load') return <section className="glass pass" role="status"><p className="quiz-title tq-wait">Turning the pages…</p><p className="res-note">{T.describe(draft)}</p></section>;
    if (stage === 'stuck') return <section className="glass pass" role="alert"><h2 className="quiz-title">{missed ? "Couldn't fetch the text" : 'Nothing came out of that one'}</h2>
      <p className="res-note">{missed ? 'These questions are made from the Bible text, and it needs signal the first time. The ready-made questions work without it.' : 'There was too little there to make good questions from. Try more kinds of question, or a bigger book.'}</p>
      {missed > 0 && <button className="btn-sunset lobby-btn" onClick={() => void make(draft, own)}>Try again</button>}
      {missed > 0 && <button className="btn-ghost lobby-btn" onClick={() => void make({ ...draft, from: 'all', kinds: ['fact', 'said'] }, own)}>Use ready-made questions</button>}
      <button className="btn-ghost lobby-btn" onClick={() => setStage('make')}>Change the quiz</button></section>;
    if (stage === 'names') return <Players min={2} max={8} onStart={start} intro={<><Kicker>{T.placeName(draft.from)}</Kicker><p className="res-note">Players or teams, whichever causes fewer arguments.</p></>} />;
    if (stage === 'ready') return <>
      <section className="glass pass">
        <Kicker>{arrived && sent === T.toCode(draft) ? 'Someone made you a quiz' : 'Ready'}</Kicker>
        <h2 className="quiz-title">{T.placeName(draft.from)}</h2>
        <p className="res-note">{quiz.length} question{quiz.length === 1 ? '' : 's'}, {LEVELS[draft.level - 1]} level, King James Version.{!missed && quiz.length - own.length < draft.count && ' That is all the good ones we found, so we stopped there.'}</p>
        {missed > 0 && <p className="res-note">Some chapters wouldn't load, so this one is made from the rest.</p>}
        {own.length > 0 && <p className="res-note">{own.length} of them {own.length === 1 ? 'is' : 'are'} yours. We haven't checked {own.length === 1 ? 'it' : 'those'}.</p>}
        <button className="btn-sunset lobby-btn" onClick={() => start([''])}>Play on my own</button>
        <button className="btn-ghost lobby-btn" onClick={() => setStage('names')}>Play together</button>
        <button className="btn-ghost lobby-btn" onClick={() => void send()}><Send size={18} aria-hidden="true" />Send it to someone</button>
        {own.length > 0 && <p className="res-note">The link leaves your own questions out. They stay on this phone.</p>}
        <button className="btn-ghost lobby-btn" onClick={() => setStage('make')}>Change it</button>
      </section>
      <form className="glass lobby tq-keep" onSubmit={keep}>
        <label className="lobby-h" htmlFor="tq-name">Keep it for later</label>
        <div className="lobby-add"><input id="tq-name" className="lobby-in" value={name} maxLength={40} placeholder="Youth night, round one" autoComplete="off" onChange={(e) => setName(e.target.value)} />
          <button className="round" type="submit" aria-label="Keep this quiz"><Bookmark size={20} /></button></div>
      </form>
      {theme && <p className="res-note">Theme verses chosen by the readers of OpenBible.info (CC BY 4.0).</p>}
    </>;
    if (stage === 'play') { const q = quiz[qi];
      return <>
        {!solo && <ScoreStrip scores={scores} />}
        <p className="res-note">Question {qi + 1} of {quiz.length}{q.own ? ' · one of yours, not checked by us' : ` · ${T.KINDS[q.kind as T.Kind]}`}</p>
        {solo ? <Ask key={qi} q={q} onAnswer={(r) => { setRight(r ? names : []); setShown(true); say(r ? 'Right.' : `Not this time. It was: ${q.a}`); }}>
          <button className="btn-sunset lobby-btn" onClick={next}>{qi + 1 < quiz.length ? 'Next' : 'See my score'}</button></Ask>
        : <Ask key={qi} q={q} reveal={false}>
          {!shown ? <button className="btn-sunset lobby-btn" onClick={() => { setShown(true); say(`The answer: ${q.a}`); }}>Reveal the answer</button> : <>
            <p className="lobby-h">Answer: {q.a}</p>
            {q.ref && <Reveal refText={q.ref} quote={q.quote} />}
            <p className="kicker" id="tq-who">Who got it?</p>
            <div className="moves" role="group" aria-labelledby="tq-who">{names.map((n) => <button key={n} className="chip" aria-pressed={right.includes(n)} onClick={() => setRight(right.includes(n) ? right.filter((x) => x !== n) : [...right, n])}>{n}</button>)}</div>
            <button className="btn-sunset lobby-btn" onClick={next}>{qi + 1 < quiz.length ? 'Next' : 'Final scores'}</button></>}
        </Ask>}
      </>; }
    if (stage === 'done') return <Podium game="trivia" title={`${T.placeName(draft.from)} quiz`} scores={scores} onRematch={() => void make({ ...draft, seed: newSeed() }, own)}
      note={<><p className="res-note">Out of {quiz.length}. Again gives you fresh questions.</p><button className="btn-ghost lobby-btn" onClick={() => void send()}><Send size={18} aria-hidden="true" />Send this quiz to someone</button></>} />;
    return <Maker draft={draft} setDraft={setDraft} own={own} setOwn={setOwn} badLink={!!sent && !arrived} kept={kept}
      onKept={(k) => { setOwn(k.own); void make(k.setup, k.own); }} onForget={(k) => { setStored(kept.filter((x) => x.id !== k.id)); notify(`${k.name} is gone.`); }}
      onMake={() => void make({ ...draft, seed: newSeed() }, own)} />;
  };
  return <GameFrame title="Make a Quiz" gam="GAM-113" onExit={onExit} help={help}>{region}<div ref={top} tabIndex={-1} className="tq">{body()}</div></GameFrame>;
}

function Maker({ draft, setDraft, own, setOwn, badLink, kept, onKept, onForget, onMake }: { draft: T.Setup; setDraft: (s: T.Setup) => void; own: T.Own[]; setOwn: (o: T.Own[]) => void; badLink: boolean; kept: T.Kept[]; onKept: (k: T.Kept) => void; onForget: (k: T.Kept) => void; onMake: () => void }) {
  const where: Where = draft.from === 'all' ? 'all' : (draft.from[0] as Where), can = T.kindsFor(draft.from), on = draft.kinds.filter((k) => can.includes(k));
  // A new place starts with every kind it can offer.
  const go = (from: string) => setDraft({ ...draft, from, kinds: T.kindsFor(from) });
  const cap = (x: string) => x[0].toUpperCase() + x.slice(1);
  return <>
    {badLink && <section className="glass pass" role="alert"><p className="res-note">That quiz link is broken, or only half of it arrived. Ask for it again, or make your own below.</p></section>}
    <section className="quiz-q">
      <Kicker>Quizmaster, that's you</Kicker>
      <fieldset className="seg-field"><legend>What's it about?</legend>
        <div className="seg" role="radiogroup" aria-label="What it's about">{(Object.keys(WHERE) as Where[]).map((w) => <button key={w} type="button" role="radio" aria-checked={where === w} onClick={() => { tap(); if (w !== where) go(FIRST[w]); }}>{WHERE[w]}</button>)}</div></fieldset>
      {where !== 'all' && <label className="tq-pick">{PICK_LABEL[where]}
        <select className="field" value={draft.from} onChange={(e) => go(e.target.value)}>{places[where].map((p) => <option key={p} value={`${where}:${p}`}>{cap(p)}</option>)}</select></label>}
      <fieldset className="seg-field"><legend>How hard?</legend>
        <div className="seg" role="radiogroup" aria-label="How hard">{LEVELS.map((n, i) => <button key={n} type="button" role="radio" aria-checked={draft.level === i + 1} onClick={() => { tap(); setDraft({ ...draft, level: (i + 1) as Level }); }}>{n}</button>)}</div></fieldset>
      <fieldset className="seg-field"><legend>How many?</legend>
        <div className="seg" role="radiogroup" aria-label="How many questions">{T.COUNTS.map((n) => <button key={n} type="button" role="radio" aria-checked={draft.count === n} onClick={() => { tap(); setDraft({ ...draft, count: n }); }}>{n}</button>)}</div></fieldset>
      <fieldset className="seg-field"><legend>What sort of questions?</legend>
        <div className="moves">{can.map((k) => <button key={k} type="button" className="chip" aria-pressed={on.includes(k)} onClick={() => { tap(); setDraft({ ...draft, kinds: on.includes(k) ? on.filter((x) => x !== k) : can.filter((x) => x === k || on.includes(x)) }); }}>{T.KINDS[k]}</button>)}</div></fieldset>
      <OwnQuestions own={own} setOwn={setOwn} />
      <button className="btn-sunset lobby-btn" disabled={!on.length} onClick={onMake}>{on.length ? 'Make my quiz' : 'Pick at least one sort'}</button>
    </section>
    {kept.length > 0 && <section className="glass lobby" aria-labelledby="tq-kept"><h2 id="tq-kept" className="lobby-h">Kept on this phone</h2>
      <ul className="tq-kept">{kept.map((k) => <li key={k.id}><button className="tq-open" onClick={() => onKept(k)}><b>{k.name}</b><span>{T.describe(k.setup)}{k.own.length ? `, plus ${k.own.length} of yours` : ''}</span></button>
        <button className="ibtn" aria-label={`Delete ${k.name}`} onClick={() => onForget(k)}><X size={18} /></button></li>)}</ul></section>}
  </>;
}

const BLANK = { q: '', a: '', wrong: ['', '', ''] };
function OwnQuestions({ own, setOwn }: { own: T.Own[]; setOwn: (o: T.Own[]) => void }) {
  const [d, setD] = useState(BLANK), [problem, setProblem] = useState('');
  const box = useRef<HTMLInputElement>(null);
  const add = (e: FormEvent) => {
    e.preventDefault(); const p = T.ownProblem(d); setProblem(p ?? ''); if (p) return;
    setOwn([...own, { id: newSeed().toString(36), q: d.q.trim(), a: d.a.trim(), wrong: d.wrong.map((x) => x.trim()).filter(Boolean) }]); setD(BLANK); tap(); box.current?.focus();
  };
  return <details className="glass lobby tq-own"><summary>Add your own questions{own.length ? ` (${own.length})` : ''}</summary>
    <p className="res-note left">These stay on this phone, and players see that they came from you.</p>
    {own.length > 0 && <ul className="tq-kept">{own.map((o) => <li key={o.id}><span className="tq-open"><b>{o.q}</b><span>{o.a}</span></span><button className="ibtn" aria-label={`Remove: ${o.q}`} onClick={() => setOwn(own.filter((x) => x !== o))}><X size={18} /></button></li>)}</ul>}
    {own.length >= 10 ? <p className="res-note left">Ten is plenty. Leave some for Moses.</p> : <form onSubmit={add}>
      <label>Question<input ref={box} className="field" value={d.q} maxLength={140} autoComplete="off" onChange={(e) => setD({ ...d, q: e.target.value })} /></label>
      <label>Right answer<input className="field" value={d.a} maxLength={60} autoComplete="off" onChange={(e) => setD({ ...d, a: e.target.value })} /></label>
      {d.wrong.map((w, i) => <label key={i}>Wrong answer{i ? ' (optional)' : ''}<input className="field" value={w} maxLength={60} autoComplete="off" onChange={(e) => setD({ ...d, wrong: d.wrong.map((x, k) => (k === i ? e.target.value : x)) })} /></label>)}
      <p className="tq-problem" role="alert">{problem}</p>
      <button className="btn-ghost lobby-btn" type="submit"><Plus size={18} aria-hidden="true" />Add this question</button>
    </form>}
  </details>;
}
