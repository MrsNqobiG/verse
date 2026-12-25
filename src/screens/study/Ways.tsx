import { useMemo } from 'react';
import { CHECKINS, WORDS, tidy, ymd } from '../../lib/checkin';
import { peek } from '../../lib/pending';
import { useSearchParams } from 'react-router-dom';
import { BarChart3, BookOpen, BookOpenText, CalendarCheck, Columns2, FileSearch, GraduationCap, HandHeart, HelpCircle, Layers, Lightbulb, Map as MapIcon, NotebookPen, Play, ShieldCheck, Smile, Sparkles, Mic, Tags, Users } from 'lucide-react';
import { usePersist } from '../../lib/store';
import { GENTLE } from '../../lib/study/journals';
import { LEVELS, type Level } from '../../lib/study/session';
import { lowDays, needsRest, rhythm } from '../../lib/study/growth';
import { toDay } from '../../lib/study/plans';
import { Head, Row, tap } from '../../ui/kit';
import { Go, Page, Passage, useLog } from './bits';

/** Everything Study can do, in one place, with the level (ONB-003, STU-110), heads-ups (STU-122) and hard day (STU-121). */
export default function Ways() {
  const [level, setLevel] = usePersist<Level>('study:level', 2);
  const [warn, setWarn] = usePersist('study:heads-ups', true);
  const [last] = usePersist('study:last', 'Luke 19');
  const { log } = useLog();
  const days = rhythm(log, toDay(new Date())).days;
  const tired = useMemo(() => { const now = new Date(), days = tidy(peek(CHECKINS, {})); return needsRest(log, lowDays((d) => WORDS.indexOf(days[ymd(new Date(d))]?.word ?? ''), now), toDay(now)); }, [log]);
  const on = `?ref=${encodeURIComponent(last)}`;
  return <Page title="Ways to study" hint={days > 1 ? `Welcome back. You've made time for this on ${days} days lately.` : 'Welcome. Pick whatever suits the day you are having.'}>
    {tired && <p className="note-card">That's a lot of hours this week, and a few heavy days with them. Resting is allowed. It was God's idea. If it's more than tired, talk to someone you trust.</p>}
    <section className="stack" aria-labelledby="w-now"><Head id="w-now" icon={Play} title="Today" /><div className="group">
      <Go icon={Play} tint="gold" label="Guided session" sub={`${last}, in 5, 15 or 30 minutes`} to={`/study/session${on}`} />
      <Go icon={CalendarCheck} label="Reading plans" sub="Bible, books, themes and challenges" to="/study/plans" />
      <Go icon={HandHeart} tint="gold" label="Hard day" sub="Something gentle instead" to="/study/gentle" />
      <Go icon={Users} label="Study together" sub="With your Partner or Circle, live or in your own time" to="/study/together" />
    </div></section>
    <section className="stack" aria-labelledby="w-explore"><Head id="w-explore" icon={Tags} title="Explore" /><div className="group">
      <Go icon={Tags} label="Themes and topics" sub="89 themes, and thousands of topics" to="/study/topics" />
      <Go icon={Users} label="People" sub="Follow one life, or put two side by side" to="/study/people" />
      <Go icon={BookOpenText} label="Books" sub="Who wrote it, when and why" to="/study/books" />
      <Go icon={Columns2} label="Compare passages" sub="Two readings next to each other" to="/study/compare" />
      <Go icon={Sparkles} label="But God" sub="The once it went differently" to="/study/beyond" />
    </div></section>
    <section className="stack" aria-labelledby="w-yours"><Head id="w-yours" icon={NotebookPen} title="Your notes" /><div className="group">
      <Go icon={NotebookPen} label="Journals" sub="Guided pages, prayers and letters" to="/study/journals" />
      <Go icon={MapIcon} label="Maps" sub="Group it, join it, find the backbone" to="/study/map" />
      <Go icon={HelpCircle} label="Questions" sub="Catch them while they're warm" to="/study/questions" />
      <Go icon={Layers} label="Memory cards" sub="A few a day" to="/study/cards" />
      <Go icon={Mic} label="Sermon notes" sub="Listen first, jot after" to="/study/sermon" />
      <Go icon={FileSearch} label="Verses in a document" sub="Find every verse in your notes" to="/study/document" />
    </div></section>
    <section className="stack" aria-labelledby="w-grow"><Head id="w-grow" icon={BarChart3} title="Grow" /><div className="group">
      <Go icon={GraduationCap} label="How to study the Bible" sub="Seven short lessons" to="/study/method" />
      <Go icon={BarChart3} label="What you've learned" sub="Your log, your skills, your year" to="/study/growth" />
      <Go icon={BookOpen} label="Leading a group" sub="Plan a session from the passage" to="/study/leaders" />
      <Go icon={Smile} tint="gold" label="With kids" sub="Stories to read together" to="/study/kids" />
    </div></section>
    <section className="stack" aria-labelledby="w-lvl"><Head id="w-lvl" icon={Lightbulb} title="Where are you starting?" />
      <p className="hint">This changes the questions, how deep the lenses go and how long a session is. Every level gets to think hard.</p>
      <div className="group" role="group" aria-label="Your level">{LEVELS.map((l) => <button key={l.id} className="row" aria-pressed={level === l.id} onClick={() => { tap(); setLevel(l.id); }}><span className="row-label">{l.name}<small className="row-sub">{l.blurb}</small></span></button>)}</div>
      <p className="hint">Heads-ups come from our own list. It's a draft, so it will miss some.</p>
      <div className="group"><Row icon={ShieldCheck} label="Heads-up before hard chapters" sw={{ on: warn, set: setWarn }} /></div>
    </section>
  </Page>;
}

/** Hard day mode (STU-121): today's plan steps aside. Nothing is marked missed. */
export function Gentle() {
  const [params, setParams] = useSearchParams();
  const { log, add } = useLog();
  const pick = GENTLE.find((g) => g.ref === params.get('ref'));
  const rested = log.some((a) => a.kind === 'rest' && a.day === toDay(new Date()));
  if (pick) return <Page title={pick.title} back={() => setParams({})}><Passage of={pick.ref} listen /><p className="hint">That's plenty for today.</p></Page>;
  return <Page title="Hard day" hint="Your plan can wait. It won't be cross. Pick one small thing, or nothing at all.">
    <div className="group">{GENTLE.map((g) => <Go key={g.ref} icon={g.listen ? BookOpen : HandHeart} label={g.title} sub={g.sub} onClick={() => setParams({ ref: g.ref })} />)}<Go icon={NotebookPen} label="Write it out" sub="Start from how today feels" to="/study/journals?j=life" /></div>
    <button className="btn block" disabled={rested} onClick={() => add({ kind: 'rest', ref: '', mins: 0 })}>{rested ? "Today is a rest day. Off you go." : 'Make today a rest day'}</button>
  </Page>;
}
