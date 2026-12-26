import { useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Star, Users, Volume2 } from 'lucide-react';
import { getChapter, parseRef } from '../../lib/bible';
import { speak } from '../../lib/a11y';
import type { Group } from '../../lib/chat';
import { usePersist } from '../../lib/store';
import { loadHeadings } from '../../lib/study/data';
import { headsUp } from '../../lib/study/headsup';
import { ICONS, outline } from '../../lib/study/mapping';
import { versesIn } from '../../lib/study/plans';
import { buildSession, sections, stage } from '../../lib/study/session';
import { LIMIT, groupMap, roleIn, textProblem, visible, type GroupStudy, type Icon, type Shared } from '../../lib/study/together';
import { endStudy, lead, put, takeOver, watchOn, watchStudy } from '../../lib/study/togetherCloud';
import { Seg, notify, tap } from '../../ui/kit';
import { CareCard } from '../../components/CareNote';
import { StepView, useStepCare } from './Session';
import { Reach, Said, Say, attempt } from './Together';
import { Page, useLoad } from './bits';
import { Paused, useWatch } from './useMember';

const WORD: Record<Icon, string> = { person: 'Person', place: 'Place', question: 'Question', heart: 'Feeling', warning: 'Trouble', light: 'Idea' };
type P = { g: Group; uid: string; sid: string; back: () => void; note?: ReactNode };

/** A group study (STU-018): everyone on the same step, one question log, one map. Only the leader turns the page.
 *  What someone writes under a step stays on their own phone. */
export default function GroupStudyRoom({ g, uid, sid, back, note }: P) {
  const s = useWatch<GroupStudy | null | 'gone'>((cb, no) => watchStudy(g.id, sid, (x) => cb(x ?? 'gone'), no), sid);
  if (s === 'gone') return <Page title="Group study" back={back}><p className="hint">This study isn't here any more.</p></Page>;
  if (!s || s === 'err') return <Page title="Group study" back={back}><Reach v={s} what="this study" /></Page>;
  return <Room s={s} g={g} uid={uid} sid={sid} back={back} note={note} />;
}

function Room({ s, g, uid, sid, back, note }: P & { s: GroupStudy }) {
  const r = parseRef(s.ref)[0] ?? { book: 'Luke', chapter: 19 }, role = roleIn(s, g, uid);
  const verses = useLoad(() => getChapter(r.book, r.chapter), [s.ref]), [tries, setTries] = useState(0), heads = useLoad(loadHeadings, [tries]);
  // Every phone must cut the chapter up the same way, or "step 4" is a different passage on each. So no steps, and no
  // page to turn, until the headings are here.
  const ready = !!heads && heads !== 'err';
  const steps = useMemo(() => buildSession({ length: s.length, level: s.level, sections: sections(r.chapter, versesIn(r.book, r.chapter), ready ? heads[r.book] : undefined) }), [s.ref, s.length, s.level, heads]);
  const items = useWatch<Shared[]>((cb, no) => watchOn(g.id, sid, cb, no), sid);
  const [blocks] = usePersist<string[]>('chat-blocks', []);
  const [answers, setAnswers] = usePersist<Record<number, string>>(`study:group:${sid}`, {});
  const [picked, setTab] = useState<'read' | 'ask' | 'map'>('read'), [busy, setBusy] = useState(false), paused = useContext(Paused);
  const at = Math.min(s.step, steps.length - 1), step = steps[at], shown = items && items !== 'err' ? visible(items, blocks) : [], live = role !== 'ended';
  const tab = picked === 'read' && !live ? 'ask' : picked; // the passage goes when the study ends, for everyone at once
  useEffect(() => { window.scrollTo({ top: 0 }); }, [at]);
  const care = useStepCare(live && ready ? step.kind : undefined, r.book, r.chapter, answers[at], at);
  const act = async (f: () => Promise<unknown>) => { if (busy) return false; tap(); setBusy(true); const ok = await attempt(f); setBusy(false); return ok; };
  const end = async () => { if (window.confirm('End this study for everyone? The questions and the map stay.') && await act(() => (role === 'leading' ? endStudy(g.id, sid) : takeOver(g.id, sid, '')))) { notify('Finished. The questions and the map are kept.'); setTab('ask'); } };
  const who = { leading: "You're leading.", following: `${g.names[s.leader]} is leading. Your page turns when theirs does.`, stuck: 'Nobody is leading right now.', ended: 'This study has finished.' }[role];
  const word = stage(step).charAt(0) + stage(step).slice(1).toLowerCase();
  return <Page title={s.ref} hint={who} back={back}>
    {note}
    {live && ready && <p className="srcs" aria-live="polite">{word} · step {at + 1} of {steps.length}</p>}
    {live && ready && at === 0 && headsUp(r.book, r.chapter) && <p className="note-card">{headsUp(r.book, r.chapter)}</p>}
    {role === 'stuck' && <div className="card stack"><p>The leader has left, or nothing has moved for a few hours.</p><div className="btn-row"><button className="btn" disabled={busy || paused} onClick={() => void act(() => takeOver(g.id, sid, uid))}>I'll lead</button><button className="btn quiet" disabled={busy || paused} onClick={() => void end()}>End it</button></div></div>}
    <Seg label="Part of the study" value={tab} onChange={setTab} options={[...(live ? [{ id: 'read' as const, label: 'Passage' }] : []), { id: 'ask', label: 'Questions' }, { id: 'map', label: 'Map' }]} />
    {tab === 'read' && live && <><section className="session ses-body" aria-label="This step">{heads === null ? <p className="hint" role="status">Opening {s.ref}…</p>
      : heads === 'err' ? <><p className="hint" role="status">We couldn't fetch the steps for this chapter. Check your connection, so you're on the same page as everyone else.</p><button className="btn quiet" onClick={() => { tap(); setTries(tries + 1); }}>Try again</button></>
      : step.kind === 'map' ? <><h2>Put it on one page, together</h2><p>Everyone adds the people, places and turning points they see. Then join the ones that belong together.</p><button className="btn block" onClick={() => setTab('map')}>Open our map</button></>
      : <StepView step={step} book={r.book} chapter={r.chapter} verses={verses} level={s.level} value={answers[at] ?? ''} set={(t) => setAnswers({ ...answers, [at]: t })} answers={steps.flatMap((x, i) => (x.kind === 'digest' && answers[i]?.trim() ? [[x.prompt, answers[i]]] : []))} />}
      {ready && step.kind === 'digest' && <p className="hint">Only you can see what you write here. Say it out loud, or put it in Questions, if you want the others to have it.</p>}</section>
      {ready && role === 'leading' && <nav className="ses-nav" aria-label="Turn the page for everyone"><button className="btn quiet" disabled={at === 0 || busy || paused} onClick={() => void act(() => lead(g.id, sid, { step: at - 1 }))}><ArrowLeft size={16} aria-hidden="true" />Back</button>
        {at === steps.length - 1 ? <button className="btn-sunset" disabled={busy} onClick={() => void end()}>Finish</button> : <button className="btn" disabled={busy || paused} onClick={() => void act(() => lead(g.id, sid, { step: at + 1 }))}>Next<ArrowRight size={16} aria-hidden="true" /></button>}</nav>}</>}
    <CareCard care={care} />
    {tab === 'ask' && <section className="stack" aria-label="Questions"><Reach v={items} what="the questions" />
      {items && items !== 'err' && <Said items={shown.filter((i) => i.kind === 'question')} g={g} uid={uid} empty={live ? 'No questions yet. The odd ones are usually the good ones.' : 'Nobody asked anything this time.'} />}
      {live && <Say label="Ask the group" max={LIMIT.question} send={(text) => put(g.id, uid, { kind: 'question', on: sid, text })} />}</section>}
    {tab === 'map' && <><Reach v={items} what="the map" />{items && items !== 'err' && <OurMap items={shown} s={s} g={g} uid={uid} leading={role === 'leading' && !paused} live={live && !paused} />}</>}
    {role === 'leading' && tab !== 'read' && <button className="btn quiet block" disabled={busy} onClick={() => void end()}><Users size={16} aria-hidden="true" />End for everyone</button>}
  </Page>;
}

/** The shared map. Everyone adds their own notes and links; the words say everything the picture does (ACC-010). */
function OurMap({ items, s, g, uid, leading, live }: { items: Shared[]; s: GroupStudy; g: Group; uid: string; leading: boolean; live: boolean }) {
  const m = useMemo(() => groupMap(items, s), [items, s]), lines = outline(m), H = Math.max(200, ...m.nodes.map((n) => n.y * 3.4 + 90));
  const [text, setText] = useState(''), [icon, setIcon] = useState<Icon>('person'), [a, setA] = useState(''), [b, setB] = useState(''), [why, setWhy] = useState(''), [busy, setBusy] = useState(false);
  const has = (id: string) => m.nodes.some((n) => n.id === id), from = has(a) ? a : m.nodes[0]?.id ?? '', to = has(b) && b !== from ? b : m.nodes.find((n) => n.id !== from)?.id ?? '';
  const at = (id: string) => m.nodes.find((n) => n.id === id)!;
  const run = async (e: React.FormEvent, f: () => Promise<unknown>, done: () => void) => { e.preventDefault(); if (busy) return; tap(); setBusy(true); if (await attempt(f)) done(); setBusy(false); };
  const bad = text.trim() ? textProblem(text, LIMIT.note) : '', badWhy = why.trim() ? textProblem(why, LIMIT.link) : '';
  return <section className="stack" aria-label="Our map">
    {m.nodes.length > 0 && <div className="map-box still" aria-hidden="true" style={{ height: H }}><svg width="100%" height={H}>{m.edges.map((e, i) => <line key={i} x1={`${at(e.a).x}%`} y1={at(e.a).y * 3.4 + 22} x2={`${at(e.b).x}%`} y2={at(e.b).y * 3.4 + 22} />)}</svg>
      {m.nodes.map((n) => <span key={n.id} className="map-node" data-key={m.key === n.id || undefined} style={{ left: `${n.x}%`, top: n.y * 3.4 }}>{n.text}{m.key === n.id && <Star size={13} />}</span>)}</div>}
    <ol className="outline-words">{lines.map((l, i) => <li key={i}>{l}</li>)}</ol>
    {m.nodes.length > 0 && <div className="btn-row"><button className="chip" onClick={() => { tap(); speak(lines.join(' ')); }}><Volume2 size={15} aria-hidden="true" />Read it to me</button></div>}
    {live && <form className="stack" onSubmit={(e) => void run(e, () => put(g.id, uid, { kind: 'note', on: s.id, icon, text }), () => setText(''))}><label><span className="field-label">Add to our map</span><input className="field2" value={text} maxLength={LIMIT.note} onChange={(e) => setText(e.target.value)} placeholder="Zacchaeus, the crowd, the tree" /></label>{bad && <p className="hint" role="alert">{bad}</p>}
      <div className="chip-row" role="group" aria-label="What kind of thing is it?">{ICONS.map((i) => <button key={i} type="button" className="chip" aria-pressed={icon === i} onClick={() => { tap(); setIcon(i); }}>{WORD[i]}</button>)}</div><button className="btn" disabled={!text.trim() || !!bad || busy}>Add</button></form>}
    {live && m.nodes.length > 1 && <form className="stack" onSubmit={(e) => void run(e, () => put(g.id, uid, { kind: 'link', on: s.id, a: from, b: to, text: why }), () => setWhy(''))}>
      <label><span className="field-label">Join this</span><select className="field2" value={from} onChange={(e) => setA(e.target.value)}>{m.nodes.map((n) => <option key={n.id} value={n.id}>{n.text}</option>)}</select></label>
      <label><span className="field-label">To this</span><select className="field2" value={to} onChange={(e) => setB(e.target.value)}>{m.nodes.filter((n) => n.id !== from).map((n) => <option key={n.id} value={n.id}>{n.text}</option>)}</select></label>
      <label><span className="field-label">Because…</span><input className="field2" value={why} maxLength={LIMIT.link} onChange={(e) => setWhy(e.target.value)} /></label>{badWhy && <p className="hint" role="alert">{badWhy}</p>}<button className="btn quiet" disabled={!why.trim() || !!badWhy || busy}>Join them</button></form>}
    {leading && m.nodes.length > 0 && <label><span className="field-label">Which one holds it all up? You choose, for the group</span><select className="field2" value={m.key ?? ''} disabled={busy} onChange={(e) => { if (e.target.value) void attempt(() => lead(g.id, s.id, { key: e.target.value })); }}><option value="" disabled>Talk it over first</option>{m.nodes.map((n) => <option key={n.id} value={n.id}>{n.text}</option>)}</select></label>}
    <Said items={items.filter((i) => i.kind === 'note' || i.kind === 'link')} g={g} uid={uid} empty="Nobody has added anything yet." />
  </section>;
}
