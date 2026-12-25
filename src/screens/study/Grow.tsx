import { Fragment, useMemo, useState } from 'react';
import CareNote from '../../components/CareNote';
import { noticed } from '../../lib/care/notice';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BarChart3, Bed, BookOpen, Check, GraduationCap, HelpCircle, ListChecks, NotebookPen, Share2, Sparkles } from 'lucide-react';
import { parseRef } from '../../lib/bible';
import { usePersist } from '../../lib/store';
import { SAFE_EXPERIMENT } from '../../lib/study/beyond';
import type { Card } from '../../lib/study/cards';
import { HEADINGS_SOURCE, loadHeadings } from '../../lib/study/data';
import { REFLECT, SKILLS, learned, logLine, openSkills, refresher, rhythm, weekOf, yearRecap, type Activity } from '../../lib/study/growth';
import { headsUp } from '../../lib/study/headsup';
import type { StudyMap } from '../../lib/study/mapping';
import { KINDS, LESSONS } from '../../lib/study/method';
import { sortQs, type Q } from '../../lib/study/questions';
import { QUESTIONS, sections, type Level } from '../../lib/study/session';
import { toDay, versesIn } from '../../lib/study/plans';
import { usePlans } from '../../lib/study/usePlans';
import { Fold, Head, notify, tap } from '../../ui/kit';
import ShareSheet from './ShareSheet';
import { Draft, Go, Page, Passage, Waiting, shareText, useLoad, useLog } from './bits';

/** How to study the Bible (STU-006), with what to do with each kind of material (STU-004). */
export function Method() {
  const [params, setParams] = useSearchParams(), go = useNavigate();
  const [done, setDone] = usePersist<string[]>('study:lessons', []);
  const i = LESSONS.findIndex((l) => l.id === params.get('l')), l = LESSONS[i];
  if (l) return <Page title={l.title} hint={`Lesson ${i + 1} of ${LESSONS.length}, about ${l.mins} minutes`} back={() => setParams({})}>{l.say.map((t) => <p key={t} className="read-p">{t}</p>)}<div className="card stack"><h2 className="sec-h">Have a go</h2><p>{l.tryIt}</p>{l.go && <button className="btn quiet" onClick={() => go(l.go!.to)}>{l.go.label}</button>}</div>
    {l.research && <p className="srcs">{l.research}</p>}<button className="btn block" onClick={() => { tap(); setDone([...new Set([...done, l.id])]); setParams(LESSONS[i + 1] ? { l: LESSONS[i + 1].id } : {}); }}><Check size={16} aria-hidden="true" />{LESSONS[i + 1] ? 'Next lesson' : 'Finish'}</button></Page>;
  return <Page title="How to study the Bible" hint="The way everything in Study works, out in the open.">
    <div className="group">{LESSONS.map((x, n) => <Go key={x.id} icon={done.includes(x.id) ? Check : GraduationCap} label={`${n + 1}. ${x.title}`} sub={`${x.mins} minutes${done.includes(x.id) ? ' · done' : ''}`} onClick={() => setParams({ l: x.id })} />)}</div>
    <Fold icon={ListChecks} title="What to do with what">{<div className="group">{KINDS.map(([a, b, to]) => <Go key={a} icon={BookOpen} label={a} sub={b} to={to} />)}</div>}</Fold>
    <Draft /><p className="srcs">Built on learning methods taught by Dr Justin Sung, who isn't involved in the app and hasn't endorsed it.</p>
  </Page>;
}

/** What you've learned (STU-101, STU-105, STU-110 to STU-114, STU-120, STU-124) and Your Year in the Word (STU-103). */
export function Growth() {
  const { log, add } = useLog(), today = toDay(new Date());
  const [cards] = usePersist<Card[]>('study:cards', []), [maps] = usePersist<StudyMap[]>('study:maps', []);
  const [refl, setRefl] = usePersist<Record<string, string[]>>('study:reflect', {});
  const [sharing, setSharing] = useState<Activity | null>(null);
  const { mine } = usePlans(); const [year] = useState(today.slice(0, 4));
  const read = Object.values(mine).flatMap((u) => u.read ?? []) as string[];
  const got = learned(log, { cardsKnown: cards.filter((c) => c.every >= 7).length, maps: maps.length, connections: maps.reduce((n, m) => n + m.edges.length, 0), chaptersRead: read });
  const r = rhythm(log, today), y = yearRecap(log, year), open = openSkills(log), rusty = refresher(log, today), w = weekOf(today), ans = refl[w] ?? ['', ''];
  const facts: [number, string][] = [[got.cardsKnown, 'verses you know well'], [got.connections, 'connections made'], [got.maps, 'maps drawn'], [got.books, 'books read from'], [got.sessions, 'sessions']];
  const text = `My ${year} in the Word: ${y.days} days, ${y.books} books${y.topBook ? `, and I kept going back to ${y.topBook}` : ''}.`;
  return <Page title="What you've learned" hint={r.days ? `You've made time on ${r.days} ${r.days === 1 ? 'day' : 'days'} lately. Rest days count, and a quiet day here and there changes nothing.` : 'Welcome back. Whatever you do next goes here.'}>
    <ul className="learned">{facts.map(([n, t]) => <li key={t}><b>{n}</b>{t}</li>)}</ul>
    <button className="btn quiet block" disabled={r.resting} onClick={() => add({ kind: 'rest', ref: '', mins: 0 })}><Bed size={17} aria-hidden="true" />{r.resting ? "Today's a rest day" : 'Make today a rest day'}</button>
    <section className="stack"><Head icon={GraduationCap} title="Skills" />{rusty && <p className="note-card">It's been a while since you did any {rusty}. Fancy a quick round?</p>}
      <div className="group">{SKILLS.map((s, i) => <Go key={s.id} icon={open.includes(s.id) ? Check : GraduationCap} label={s.name} sub={open.includes(s.id) ? s.how : `${s.how} Best after a few goes at ${SKILLS[i - 1].name.toLowerCase()}, but help yourself.`} to={s.id === 'grouping' ? '/study/session' : '/study/map'} />)}</div></section>
    <section className="stack"><Head icon={NotebookPen} title="This week" />{REFLECT.map((q, i) => <Fragment key={q}><label className="stack"><span className="field-label">{q}</span><textarea className="field2 area" rows={2} value={ans[i]} onChange={(e) => setRefl({ ...refl, [w]: ans.map((x, k) => (k === i ? e.target.value : x)) })} /></label>{ans.findIndex((x) => noticed(x)) === i && <CareNote text={ans[i]} />}</Fragment>)}</section>
    <section className="stack"><Head icon={Sparkles} title={`Your ${year} in the Word`} />{y.days ? <><p>{y.days} {y.days === 1 ? 'day' : 'days'}, {y.books} {y.books === 1 ? 'book' : 'books'}{y.topBook && <>, and most of all {y.topBook}</>}.{y.rest > 0 && ` You also rested ${y.rest} ${y.rest === 1 ? 'time' : 'times'}, which is the bit people skip.`}</p><button className="btn quiet" onClick={() => void shareText('My year', text)}><Share2 size={16} aria-hidden="true" />Share it</button></> : <p className="hint">Nothing to look back on yet. Give it a week.</p>}</section>
    {log.length > 0 && <section className="stack"><Head icon={BarChart3} title="Your log" /><ul className="log">{[...log].reverse().slice(0, 40).map((a) => <li key={a.at}><time dateTime={a.day}>{new Date(a.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</time><span>{logLine(a)}</span>{a.kind !== 'rest' && <button className="ibtn" aria-label={`Share: ${logLine(a)}`} onClick={() => { tap(); setSharing(a); }}><Share2 size={16} /></button>}</li>)}</ul></section>}
    <ShareSheet draft={sharing ? { what: 'study', ref: sharing.ref, text: logLine(sharing) } : null} onClose={() => setSharing(null)} />
    <p className="srcs">Only you can see this. There's no leaderboard. If you share a line, only that line goes.</p>
  </Page>;
}

/** Leading a group (STU-116): the passage in parts, questions at each one, and your own log. Nothing here gives answers. */
export function Leaders() {
  const [last] = usePersist('study:last', 'Luke 19'), [ref, setRef] = useState(last), [mins, setMins] = useState(45), [level] = usePersist<Level>('study:level', 2);
  const [qs] = usePersist<Q[]>('study:questions', []), [picked, setPicked] = usePersist<string[]>(`lead:${ref}`, []);
  const heads = useLoad(loadHeadings, []), r = parseRef(ref)[0];
  const secs = useMemo(() => (r && heads && heads !== 'err' ? sections(r.chapter, versesIn(r.book, r.chapter), heads[r.book]) : []), [ref, heads]);
  const mineQs = r ? sortQs(qs.filter((q) => q.ref === `${r.book} ${r.chapter}` && !q.answer)) : [], n = Math.max(1, secs.length);
  const all = secs.flatMap((s, i) => [0, 1].map((k) => ({ s, q: QUESTIONS[Math.min(5, Math.max(1, level + k)) as Level][(i + k) % 4] })));
  const sheet = r ? [`${r.book} ${r.chapter}, about ${mins} minutes`, '', 'Welcome and read it aloud (10 minutes)', '', ...secs.flatMap((s, i) => [`Verses ${s.from}–${s.to}${s.heading ? `: ${s.heading}` : ''} (${Math.max(3, Math.round((mins - 20) / n))} minutes)`, ...all.filter((a, k) => Math.floor(k / 2) === i && picked.includes(`${s.from}${a.q}`)).map((a) => `  • ${a.q}`)]), ...(mineQs.length ? ['', 'Our own questions', ...mineQs.map((q) => `  • ${q.text}`)] : []), '', 'What will we carry home? Pray (10 minutes)', '', HEADINGS_SOURCE].join('\n') : '';
  return <Page title="Leading a group" hint="Pick the questions, share the plan. You don't need all the answers. Please don't pretend to.">
    <label><span className="field-label">Chapter</span><input className="field2" value={ref} onChange={(e) => setRef(e.target.value)} aria-invalid={!r} /></label>
    <fieldset><legend className="field-label">Minutes</legend><div className="chip-row">{[30, 45, 60, 90].map((m) => <button key={m} type="button" className="chip" aria-pressed={mins === m} onClick={() => { tap(); setMins(m); }}>{m}</button>)}</div></fieldset>
    {r && headsUp(r.book, r.chapter) && <p className="note-card">{headsUp(r.book, r.chapter)} Someone in the room may have lived it, so tell people before you start.</p>}
    <Waiting v={heads} />
    {secs.map((s, i) => <section key={s.from} className="card stack"><h2 className="sec-h">Verses {s.from}–{s.to}{s.heading ? `: ${s.heading}` : ''}</h2><div className="group">{all.filter((_, k) => Math.floor(k / 2) === i).map((a) => { const id = `${s.from}${a.q}`; return <button key={id} className="row" aria-pressed={picked.includes(id)} onClick={() => { tap(); setPicked(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]); }}><span className="row-label">{a.q}</span>{picked.includes(id) && <Check size={17} aria-hidden="true" />}</button>; })}</div></section>)}
    {mineQs.length > 0 && <section className="stack"><Head icon={HelpCircle} title="From your question log" /><ul>{mineQs.map((q) => <li key={q.id}>{q.text}</li>)}</ul></section>}
    {r && secs.length > 0 && <button className="btn-sunset block" onClick={() => void shareText(`${r.book} ${r.chapter}`, sheet)}><Share2 size={17} aria-hidden="true" />Share the plan</button>}
    <p className="srcs">{HEADINGS_SOURCE} The questions are ours.</p><Draft />
  </Page>;
}

const STORIES: [string, string, string][] = [['Baby in a basket', 'Exodus 2:1-10', 'Who helped the baby?'], ['A voice in the night', '1 Samuel 3:1-10', 'What would you say if someone called you at night?'], ['The boy and the giant', '1 Samuel 17:40-50', 'What was David good at?'], ['The storm', 'Mark 4:35-41', 'What does a storm sound like? Can you make the noise?'], ['The lost sheep', 'Luke 15:3-7', 'How do you think the sheep felt?'], ['Up a tree', 'Luke 19:1-10', "Why couldn't Zacchaeus see?"], ['Lunch for everyone', 'John 6:5-13', 'What was in the lunch?'], ['Let them come', 'Mark 10:13-16', 'What did Jesus do with the children?']];
const FACES: [string, string][] = [['😊', 'Happy'], ['😢', 'Sad'], ['😮', 'Surprised'], ['😨', 'Scared'], ['🤔', 'Wondering']];
/** With kids (STU-115, STU-084): a grown-up and a child on one phone. No child account, nothing about the child is kept. */
export function Kids() {
  const [params, setParams] = useSearchParams(), [face, setFace] = useState('');
  const s = STORIES.find(([, r]) => r === params.get('r'));
  if (s) return <Page title={s[0]} back={() => { setFace(''); setParams({}); }}><Passage of={s[1]} listen /><p className="ask">{s[2]}</p><fieldset className="stack"><legend className="field-label">How did the story make you feel?</legend><div className="faces">{FACES.map(([f, n]) => <button key={n} type="button" aria-pressed={face === n} onClick={() => { tap(); setFace(n); notify(`${n}. Tell me more?`); }}><span aria-hidden="true">{f}</span>{n}</button>)}</div></fieldset><p className="hint">Now grab some paper and draw the best bit.</p></Page>;
  return <Page title="With kids" hint="For a grown-up and a small person, sharing one phone. We don't save anything about them.">
    <div className="group">{STORIES.map(([t, r]) => <Go key={r} icon={BookOpen} tint="gold" label={t} sub={r} onClick={() => setParams({ r })} />)}</div>
    <Fold icon={Sparkles} title={`Try it: ${SAFE_EXPERIMENT.title}`}><p className="field-label">You need</p><ul>{SAFE_EXPERIMENT.need.map((n) => <li key={n}>{n}</li>)}</ul><ol>{SAFE_EXPERIMENT.steps.map((n) => <li key={n}>{n}</li>)}</ol><p className="ask">{SAFE_EXPERIMENT.ask}</p><Passage of={SAFE_EXPERIMENT.ref} /><p className="hint">Stay with them near water, even a bowl of it.</p></Fold>
    <Draft />
  </Page>;
}
