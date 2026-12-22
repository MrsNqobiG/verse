import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowDown, ArrowLeft, ArrowUp, BookOpen, CalendarCheck, Check, ChevronRight, Coffee, Pause, Play, Plus, Share2, Tags, Telescope, Trash2, Trophy, CalendarDays, Timer, Gauge, Hammer } from 'lucide-react';
import { BOOKS } from '../lib/bible';
import {
  BIG_PICTURE_NOTE, CHALLENGES, PACES, STANDARD, WEEKDAYS, buildPlan, busyWeek, catchUp, dayLabel, daysOf, endDate, fmtMin,
  goalItems, goalLabel, daysFor, isRead, key, measuredPace, minutes, move, newUserPlan, packPlan, unpackPlan, niceDate, pause, resume, status, toDay, type Goal, type PlanDef,
} from '../lib/study/plans';
import { usePlans } from '../lib/study/usePlans';
import { shareText } from './study/bits';
import { usePersist } from '../lib/store';
import { Head, Row, Seg, notify, tap, TitleBar } from '../ui/kit';

// Reading plans and planner: STU-090 standard plans, STU-091 build your own, STU-092 time estimates,
// STU-097 missed days, STU-098 busy week, STU-103 challenges. Missed readings are a number and two kind choices,
// never a list of overdue days (STU-097, STU-120).
const avgMin = (p: PlanDef, wpm: number) => { const d = daysOf(p); return d.reduce((s, x) => s + minutes(x, wpm), 0) / d.length; };

function RestDays({ value, onChange }: { value: number[]; onChange: (v: number[]) => void }) {
  return <fieldset className="rest-days"><legend className="field-label">Days off</legend>
    <div className="chip-row">{WEEKDAYS.map((d, i) => <button key={d} className="chip" aria-pressed={value.includes(i)} aria-label={`${d}${value.includes(i) ? ', day off' : ', reading day'}`}
      onClick={() => { tap(); onChange(value.includes(i) ? value.filter((x) => x !== i) : value.length >= 6 ? value : [...value, i].sort()); }}>{d}</button>)}</div>
  </fieldset>;
}

export default function Plans() {
  const go = useNavigate();
  const [params, setParams] = useSearchParams();
  const { custom, mine, wpm, setWpm, byId, save, addCustom, removeCustom } = usePlans();
  const today = toDay(new Date());
  const plan = byId(params.get('plan'));
  const [rest, setRest] = useState<number[]>([]);
  const [editOrder, setEditOrder] = useState(false);
  const [measure, setMeasure] = usePersist('pace-measure', false);
  const [samples] = usePersist<{ words: number; ms: number }[]>('pace-samples', []);
  const pace = measure ? measuredPace(samples) : null;
  const gift = useMemo(() => (params.get('copy') ? unpackPlan(params.get('copy')!) : null), [params.get('copy')]);
  useEffect(() => { if (params.get('copy') && !gift) { notify("That plan link is broken. Ask your friend to send it again."); setParams({}, { replace: true }); } }, [gift]);

  // ---------------------------------------------------------- build your own
  const [goal, setGoal] = useState<Goal>({ kind: 'bible' });
  const [mins, setMins] = useState(15);
  const [name, setName] = useState('');
  const [format, setFormat] = useState<'read' | 'listen' | 'mix'>('read');
  const items = useMemo(() => goalItems(goal), [goal]);
  const nDays = daysFor(items, mins, wpm);
  if (params.get('build')) {
    const make = () => {
      const p = buildPlan(goal, mins, wpm, name, format);
      addCustom(p); save(p.id, newUserPlan(today, rest)); tap([10, 40, 20]);
      notify('Plan made. Day one is waiting whenever you are.');
      setParams({ plan: p.id });
    };
    const books = BOOKS.map(([b]) => b);
    return <div className="scr"><div className="scr-in">
      <TitleBar title="Build your own" lead={<button className="ibtn" aria-label="Back to plans" onClick={() => setParams({})}><ArrowLeft size={20} /></button>} />
      <p className="hint">Tell us what and how long. We'll do the maths, chapter by chapter.</p>
      <section className="stack">
        <p className="field-label" id="goal-l">What do you want to read?</p>
        <Seg label="What to read" value={goal.kind} onChange={(k) => setGoal(k === 'books' ? { kind: 'books', from: goal.from ?? 'Genesis', to: goal.to ?? goal.from ?? 'Genesis' } : { kind: k })}
          options={[{ id: 'bible', label: 'Bible' }, { id: 'ot', label: 'Old' }, { id: 'nt', label: 'New' }, { id: 'books', label: 'Books' }]} />
        {goal.kind === 'books' && <div className="book-range">
          <label><span className="field-label">From</span><select className="field2" value={goal.from} onChange={(e) => setGoal({ ...goal, from: e.target.value, to: books.indexOf(goal.to ?? '') < books.indexOf(e.target.value) ? e.target.value : goal.to })}>{books.map((b) => <option key={b}>{b}</option>)}</select></label>
          <label><span className="field-label">To</span><select className="field2" value={goal.to} onChange={(e) => setGoal({ ...goal, to: e.target.value })}>{books.filter((b) => books.indexOf(b) >= books.indexOf(goal.from ?? 'Genesis')).map((b) => <option key={b}>{b}</option>)}</select></label>
        </div>}
        <fieldset><legend className="field-label">Minutes a reading day</legend>
          <div className="chip-row">{[5, 10, 15, 20, 30, 45, 60].map((m) => <button key={m} className="chip" aria-pressed={mins === m} onClick={() => { tap(); setMins(m); }}>{m}</button>)}</div>
        </fieldset>
        <RestDays value={rest} onChange={setRest} />
        <p className="field-label">Read it or hear it?</p>
        <Seg label="Read or listen" value={format} onChange={setFormat} options={[{ id: 'read', label: 'Read' }, { id: 'listen', label: 'Listen' }, { id: 'mix', label: 'Take turns' }]} />
        <label><span className="field-label">Name it (optional)</span><input className="field2" value={name} maxLength={40} placeholder={goalLabel(goal)} onChange={(e) => setName(e.target.value)} /></label>
      </section>
      <div className="card plan-sum" aria-live="polite">
        <b>{nDays} reading {nDays === 1 ? 'day' : 'days'}</b>
        <span>{items.length} chapters, about {fmtMin(items.reduce((s, c) => s + minutes([c], wpm), 0) / nDays)} each day. Start today, finish {niceDate(endDate(nDays, rest, today), today)}.</span>
        {nDays === items.length && mins > 5 && <small>That's a chapter a day already, so it can't go any slower than this.</small>}
      </div>
      <button className="btn-sunset block" onClick={make}><Plus size={18} />Make my plan</button>
    </div></div>;
  }

  // ---------------------------------------------------------- a plan someone shared
  if (gift) return <div className="scr"><div className="scr-in">
    <TitleBar title={gift.title} lead={<button className="ibtn" aria-label="All plans" onClick={() => setParams({})}><ArrowLeft size={20} /></button>} />
    <p className="hint">Someone shared this plan with you: {daysOf(gift).length} days, about {fmtMin(avgMin(gift, wpm))} each. It starts with {dayLabel(daysOf(gift)[0])}.</p>
    <RestDays value={rest} onChange={setRest} />
    <button className="btn-sunset block" onClick={() => { addCustom(gift); save(gift.id, newUserPlan(today, rest)); notify("It's yours now."); setParams({ plan: gift.id }, { replace: true }); }}><Plus size={18} />Copy it and start</button>
  </div></div>;

  // ---------------------------------------------------------- one plan
  if (plan) {
    const up = mine[plan.id];
    const days = daysOf(plan, up);
    const st = up ? status(days, up, today) : null;
    const openDay = (d: number) => { tap(); const c = days[d][0]; go(`/study?ref=${encodeURIComponent(key(c))}&plan=${plan.id}&day=${d}`); };
    const readCount = days.filter((d) => isRead(d, up)).length;
    const pick = st ? (st.behind ? st.next : st.today[0] ?? st.next) : 0;
    const set = (u: typeof up) => u && save(plan.id, u);
    return <div className="scr"><div className="scr-in">
      <TitleBar title={plan.title} lead={<button className="ibtn" aria-label="All plans" onClick={() => { setParams({}); setEditOrder(false); }}><ArrowLeft size={20} /></button>} />
      <p className="hint">{plan.kind === 'custom' ? '' : `${plan.blurb} `}About {fmtMin(avgMin(plan, wpm))} a {plan.kind === 'custom' ? 'reading ' : ''}day.</p>
      {plan.bigPicture && <p className="note-card"><Telescope size={16} aria-hidden="true" />{BIG_PICTURE_NOTE}</p>}

      {plan.built && <p className="note-card"><Hammer size={16} aria-hidden="true" /><span><b>How this plan was built.</b> {plan.built}</span></p>}
      <button className="btn-ghost block" onClick={() => void shareText(plan.title, `Read "${plan.title}" with me?`, `${window.location.origin}/study/plans?copy=${packPlan(plan)}`)}><Share2 size={16} />Share this plan</button>

      {!up && <div className="card plan-sum">
        <b>{days.length} reading days</b>
        <span>Start today and you'll finish {niceDate(endDate(days.length, rest, today), today)}.</span>
        <RestDays value={rest} onChange={setRest} />
        <button className="btn-sunset block" onClick={() => { save(plan.id, newUserPlan(today, rest)); tap([10, 40, 20]); notify("You're in. Day one, let's go."); }}><Play size={18} />Start this plan</button>
      </div>}

      {up && st && !up.paused && st.behind > 0 && <div className="card catch-card" role="region" aria-label="Catching up">
        <b>{st.behind === 1 ? 'One reading is' : `${st.behind} readings are`} waiting for you.</b>
        <span>Life happens. Even the disciples dozed off at the important bit (Matthew 26:40). How do you want to pick them up?</span>
        <div className="btn-row">
          <button className="btn" onClick={() => { set(catchUp(days, up, today, 'spread')); notify('Spread over the next week. Same finish line, just a bit extra each day.'); }}>Spread them out</button>
          <button className="btn-ghost" onClick={() => { set(catchUp(days, up, today, 'move')); notify('Fresh start from today. The finish line moved, no drama.'); }}>Move my end date</button>
        </div>
      </div>}

      {up && st && (pick !== null ? <button className="card up-next" onClick={() => openDay(pick)}>
        <span className="chip2 gold"><BookOpen size={14} aria-hidden="true" />{up.paused ? `Paused · day ${pick + 1}` : st.today.length && !st.behind ? `Today · day ${pick + 1}` : `Up next · day ${pick + 1}`}</span>
        <b>{dayLabel(days[pick])}</b>
        <small className="row-sub">About {fmtMin(minutes(days[pick], wpm))}{st.today.length > 1 ? ` · plus ${st.today.length - 1} more today` : ''}{!up.paused && !st.today.length && !st.behind ? ' · you\'re ahead, look at you' : ''}</small>
        <span className="btn">Start reading</span>
      </button> : <div className="empty"><span className="ic gold"><Check size={28} /></span><h2>Finished!</h2><p>Every day of this plan, read. Take a day off before you start another one.</p></div>)}

      {up && pick !== null && <div className="plan-actions">
        {!up.paused && st?.ends && <span className="row-sub">Finishes {niceDate(st.ends, today)}{up.busy && today <= up.busy.to ? ` · lighter week until ${niceDate(up.busy.to, today)}` : ''}</span>}
        <div className="btn-row">
          {!up.paused && !(up.busy && today <= up.busy.to) && <button className="btn-ghost" onClick={() => { set(busyWeek(up, today)); notify('Lighter week on: a reading every other day until next week.'); }}><Coffee size={16} />Busy week</button>}
          {up.paused ? <button className="btn" onClick={() => { set(resume(days, up, today)); notify('Welcome back. Picking up right where you left off.'); }}><Play size={16} />Resume</button>
            : <button className="btn-ghost" onClick={() => { set(pause(up)); notify("Paused. It'll wait for you, no reminders, no guilt."); }}><Pause size={16} />Pause</button>}
        </div>
      </div>}

      <section className="stack" aria-labelledby="h-days">
        <Head id="h-days" icon={CalendarCheck} title={`${readCount} of ${days.length} days read`}
          action={plan.kind === 'custom' && up ? { label: editOrder ? 'Done' : 'Reorder', onClick: () => setEditOrder(!editOrder) } : undefined} />
        {editOrder && up ? <ol className="order-list">{days.map((d, i) => <li key={`${dayLabel(d)}-${i}`}>
          <span><b>Day {i + 1}</b> {dayLabel(d)}</span>
          <button className="ibtn" aria-label={`Move ${dayLabel(d)} earlier`} disabled={i === 0} onClick={() => { tap(); set(move(plan, up, i, i - 1)); }}><ArrowUp size={18} /></button>
          <button className="ibtn" aria-label={`Move ${dayLabel(d)} later`} disabled={i === days.length - 1} onClick={() => { tap(); set(move(plan, up, i, i + 1)); }}><ArrowDown size={18} /></button>
        </li>)}</ol>
          : <div className="day-grid">{days.map((d, i) => <button key={i} className="day" aria-pressed={isRead(d, up)} aria-label={`Day ${i + 1}, ${dayLabel(d)}, about ${fmtMin(minutes(d, wpm))}${isRead(d, up) ? ', read' : ''}`} onClick={() => openDay(i)}>{i + 1}</button>)}</div>}
      </section>
      {up && <button className="btn-ghost block danger" onClick={() => {
        if (!window.confirm(plan.kind === 'custom' ? `Delete "${plan.title}" and its progress? This can't be undone.` : `Stop "${plan.title}" and clear its progress? This can't be undone.`)) return;
        if (plan.kind === 'custom') { removeCustom(plan.id); setParams({}); } else save(plan.id, null);
      }}><Trash2 size={16} />{plan.kind === 'custom' ? 'Delete this plan' : 'Stop this plan'}</button>}
    </div></div>;
  }

  // ---------------------------------------------------------- all plans
  const row = (p: PlanDef, Icon = CalendarCheck) => {
    const up = mine[p.id]; const days = daysOf(p, up);
    const n = up ? days.filter((d) => isRead(d, up)).length : 0;
    return <button key={p.id} className="row plan-row" onClick={() => { tap(); setRest([]); setParams({ plan: p.id }); }}>
      <span className={`ic ${p.kind === 'challenge' ? 'gold' : 'violet'}`} aria-hidden="true"><Icon size={20} /></span>
      <span className="row-label">{p.title}
        <small className="row-sub">{up ? `${n} of ${days.length} days read${up.paused ? ' · paused' : ''}` : `${days.length} days · about ${fmtMin(avgMin(p, wpm))} a day`}{p.bigPicture ? ' · big picture' : ''}</small>
        {n > 0 && <span className="bar2" aria-hidden="true"><i style={{ width: `${(n / days.length) * 100}%` }} /></span>}</span>
      <ChevronRight size={18} className="chev" aria-hidden="true" />
    </button>;
  };
  return <div className="scr"><div className="scr-in">
    <TitleBar title="Reading plans" lead={<button className="ibtn" aria-label="Back" onClick={() => go(-1)}><ArrowLeft size={20} /></button>} />
    <p className="hint">Every day opens in Study, with the world timeline, family tree and notes for that chapter. Miss a day? It waits. No guilt trips here.</p>
    <div className="group">
      <button className="row plan-row" onClick={() => { tap(); go('/study/planner'); }}><span className="ic violet" aria-hidden="true"><CalendarDays size={20} /></span><span className="row-label">Your week<small className="row-sub">Readings, focus rounds, reminders</small></span><ChevronRight size={18} className="chev" aria-hidden="true" /></button>
      <button className="row plan-row" onClick={() => { tap(); go('/study/focus'); }}><span className="ic gold" aria-hidden="true"><Timer size={20} /></span><span className="row-label">Focus timer<small className="row-sub">25 and 5, or a whole Deep Study Day</small></span><ChevronRight size={18} className="chev" aria-hidden="true" /></button>
    </div>
    <div className="stack">
      <p className="field-label" id="pace-l">How fast do you read?</p>
      <Seg label="Reading speed" value={String(wpm)} onChange={(v) => setWpm(Number(v))} options={PACES.map(([l, w]) => ({ id: String(w), label: l }))} />
      <div className="group"><Row icon={Gauge} label="Learn my real pace" sw={{ on: measure, set: setMeasure }} /></div>
      {measure && <p className="hint">{pace ? <>You read about {pace} words a minute. {pace !== wpm && <button className="link" onClick={() => { setWpm(pace); notify('Your plans now use your own pace.'); }}>Use that</button>}</> : 'Mark a few days read and we\'ll work it out from how long they took. It stays on this phone.'}</p>}
    </div>
    <section className="stack" aria-labelledby="h-bible"><Head id="h-bible" icon={BookOpen} title="Bible plans" /><div className="group">{STANDARD.map((p) => row(p))}</div></section>
    <section className="stack" aria-labelledby="h-ch"><Head id="h-ch" icon={Trophy} title="Challenges" /><div className="group">{CHALLENGES.map((p) => row(p, Trophy))}</div></section>
    <section className="stack" aria-labelledby="h-theme"><Head id="h-theme" icon={Tags} title="Themes" /><div className="group"><button className="row plan-row" onClick={() => { tap(); go('/study/topics'); }}><span className="ic violet" aria-hidden="true"><Tags size={20} /></span><span className="row-label">Follow one theme<small className="row-sub">89 to choose from, 7 to 90 days or your own number</small></span><ChevronRight size={18} className="chev" aria-hidden="true" /></button></div></section>
    <section className="stack" aria-labelledby="h-mine"><Head id="h-mine" icon={Plus} title="Your plans" />
      <div className="group">{custom.map((p) => row(p))}
        <button className="row plan-row" onClick={() => { tap(); setRest([]); setParams({ build: '1' }); }}>
          <span className="ic gold" aria-hidden="true"><Plus size={20} /></span>
          <span className="row-label">Build your own<small className="row-sub">Pick the books, the minutes and your days off</small></span>
          <ChevronRight size={18} className="chev" aria-hidden="true" />
        </button>
      </div>
    </section>
  </div></div>;
}
