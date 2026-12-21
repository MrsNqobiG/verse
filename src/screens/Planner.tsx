import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, BellRing, BookOpen, CalendarPlus, ChevronLeft, ChevronRight, Hourglass, Moon, Plus, Timer, Trash2, CalendarDays, MoveRight } from 'lucide-react';
import { CHALLENGES, STANDARD, WEEKDAYS, addDays, fmtMin, niceDate, toDay } from '../lib/study/plans';
import { usePlans } from '../lib/study/usePlans';
import { QUIET_DEFAULT, inQuietHours, readingsOn, reminderIcs, saveIcs, weekIcs, weekOf, weekStart, type QuietHours, type Reminder, type Session } from '../lib/study/planner';
import { FOCUS_DEFAULT, totalMinutes } from '../lib/study/focus';
import { usePersist } from '../lib/store';
import { Head, Row, Seg, Sheet, notify, tap, TitleBar } from '../ui/kit';

// Weekly planner (STU-093), reminders (STU-094, NOT-003 quiet hours on by default) and calendar files (STU-099).
// Moving a session is a tap on "Move" then a day: the tap alternative to dragging (ACC-006).
const KINDS = [{ id: 'focus', label: 'Focus round' }, { id: 'deep', label: 'Deep day' }, { id: 'free', label: 'Study time' }] as const;
const short = (d: string) => `${WEEKDAYS[new Date(d + 'T12:00').getDay()]} ${Number(d.slice(8))}`;
const uid = () => Math.random().toString(36).slice(2, 10);

export default function Planner() {
  const go = useNavigate();
  const today = toDay(new Date());
  const { custom, mine, wpm } = usePlans();
  const [sessions, setSessions] = usePersist<Session[]>('planner-sessions', []);
  const [reminders, setReminders] = usePersist<Reminder[]>('reminders', []);
  const [quiet, setQuiet] = usePersist<QuietHours>('quiet-hours', QUIET_DEFAULT);
  const [week, setWeek] = useState(weekStart(today));
  const [adding, setAdding] = useState<string | null>(null);
  const [moving, setMoving] = useState<Session | null>(null);
  const [kind, setKind] = useState<Session['kind']>('focus');
  const [title, setTitle] = useState('');
  const [time, setTime] = useState('');
  const [mins, setMins] = useState(25);
  const [rounds, setRounds] = useState(4);
  const [remOpen, setRemOpen] = useState(false);
  const [rem, setRem] = useState<Omit<Reminder, 'id'>>({ time: '07:00', days: [1, 2, 3, 4, 5], cue: '', second: false });
  const plans = [...STANDARD, ...CHALLENGES, ...custom];
  const days = weekOf(week);

  const sessionMin = (s: Pick<Session, 'kind' | 'minutes'>) => s.kind === 'deep' ? totalMinutes(s.minutes, FOCUS_DEFAULT) : s.minutes;
  const add = () => {
    if (!adding) return;
    const t = title.trim() || (kind === 'focus' ? 'Focus round' : kind === 'deep' ? `Deep Study Day, ${rounds} rounds` : 'Study time');
    setSessions([...sessions, { id: uid(), date: adding, time: time || undefined, minutes: kind === 'deep' ? rounds : mins, kind, title: t }]);
    tap(); notify(`Added to ${niceDate(adding, today)}.`); setAdding(null); setTitle(''); setTime('');
  };
  const start = (s: Session) => { tap(); go(s.kind === 'deep' ? `/study/focus?rounds=${s.minutes}` : s.kind === 'focus' ? `/study/focus?min=${s.minutes}` : `/study/focus?min=${s.minutes}`); };
  const exportWeek = () => {
    const items = days.flatMap((d) => [
      ...readingsOn(d, plans, mine, wpm).map((r) => ({ id: `${r.planId}-${r.day}`, date: d, minutes: r.minutes, title: `${r.label} (${r.plan})` })),
      ...sessions.filter((s) => s.date === d).map((s) => ({ id: s.id, date: d, time: s.time, minutes: sessionMin(s), title: s.title })),
    ]);
    if (!items.length) { notify('Nothing planned this week yet. Add a session or start a plan first.'); return; }
    saveIcs(`verse-week-${week}.ics`, weekIcs(items)); tap();
  };
  const quietClash = inQuietHours(rem.time, quiet);
  const saveReminder = () => {
    if (quietClash) return;
    const r = { ...rem, id: uid(), cue: rem.cue?.trim() || undefined };
    setReminders([...reminders, r]); setRemOpen(false); tap();
    saveIcs('verse-reminder.ics', reminderIcs(r, today));
    notify('Reminder made. Open the file in your calendar app to switch it on.');
  };

  return <div className="scr"><div className="scr-in">
    <TitleBar title="Your week" lead={<button className="ibtn" aria-label="Back" onClick={() => go(-1)}><ArrowLeft size={20} /></button>} />
    <p className="hint">Plan readings show up on their days by themselves. Add focus rounds or study time around them.</p>

    <div className="week-nav">
      <button className="ibtn" aria-label="Previous week" onClick={() => { tap(); setWeek(addDays(week, -7)); }}><ChevronLeft size={20} /></button>
      <span aria-live="polite">{week === weekStart(today) ? 'This week' : `${short(days[0])} to ${short(days[6])}`}</span>
      <button className="ibtn" aria-label="Next week" onClick={() => { tap(); setWeek(addDays(week, 7)); }}><ChevronRight size={20} /></button>
    </div>

    <ol className="week">{days.map((d) => {
      const reads = readingsOn(d, plans, mine, wpm);
      const mineToday = sessions.filter((s) => s.date === d).sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99'));
      const total = reads.reduce((s, r) => s + r.minutes, 0) + mineToday.reduce((s, x) => s + sessionMin(x), 0);
      return <li key={d} className="wday" aria-current={d === today ? 'date' : undefined}>
        <div className="wday-head"><b>{d === today ? 'Today' : short(d)}</b>{total > 0 && <small>{fmtMin(total)}</small>}
          <button className="ibtn" aria-label={`Add to ${niceDate(d, today)}`} onClick={() => { tap(); setAdding(d); }}><Plus size={18} /></button></div>
        {reads.map((r) => <button key={r.planId + r.day} className="witem read" onClick={() => { tap(); go(`/study?ref=${encodeURIComponent(r.ref)}&plan=${r.planId}&day=${r.day}`); }}>
          <BookOpen size={16} aria-hidden="true" /><span>{r.label}<small>{r.plan} · {fmtMin(r.minutes)}</small></span></button>)}
        {mineToday.map((s) => <div key={s.id} className="witem">
          <button className="witem-main" onClick={() => start(s)}>{s.kind === 'free' ? <Hourglass size={16} aria-hidden="true" /> : <Timer size={16} aria-hidden="true" />}
            <span>{s.title}<small>{s.time ? `${s.time} · ` : ''}{fmtMin(sessionMin(s))}</small></span></button>
          <button className="ibtn" aria-label={`Move ${s.title} to another day`} onClick={() => { tap(); setMoving(s); }}><MoveRight size={16} /></button>
          <button className="ibtn" aria-label={`Remove ${s.title}`} onClick={() => { tap(); setSessions(sessions.filter((x) => x.id !== s.id)); }}><Trash2 size={16} /></button>
        </div>)}
        {!reads.length && !mineToday.length && <p className="wempty">{d < today ? 'Nothing planned.' : d === today ? 'Free. Tap + to plan something.' : 'Free'}</p>}
      </li>;
    })}</ol>
    <button className="btn block" onClick={exportWeek}><CalendarPlus size={18} />Add this week to my calendar</button>

    <section className="stack" aria-labelledby="h-rem">
      <Head id="h-rem" icon={BellRing} title="Reminders" info="Verse can't send phone notifications yet, so reminders go into your own calendar (Google or Apple). Your calendar does the nudging." />
      <div className="group">
        {reminders.map((r) => <div key={r.id} className="row">
          <span className="ic violet" aria-hidden="true"><BellRing size={18} /></span>
          <span className="row-label">{r.time}{r.cue ? `, ${r.cue}` : ''}<small className="row-sub">{r.days.length === 7 ? 'Every day' : r.days.map((x) => WEEKDAYS[x]).join(' ')}{r.second ? ' · second nudge' : ''}</small></span>
          <button className="ibtn" aria-label={`Add the ${r.time} reminder to my calendar again`} onClick={() => saveIcs('verse-reminder.ics', reminderIcs(r, today))}><CalendarPlus size={18} /></button>
          <button className="ibtn" aria-label={`Delete the ${r.time} reminder`} onClick={() => { setReminders(reminders.filter((x) => x.id !== r.id)); notify('Deleted here. Remove it from your calendar too.'); }}><Trash2 size={18} /></button>
        </div>)}
        <Row icon={Plus} tint="gold" label="New reminder" onClick={() => { tap(); setRemOpen(true); }} />
        <Row icon={Moon} label={`Quiet hours ${quiet.from} to ${quiet.to}`} sw={{ on: quiet.on, set: (on) => setQuiet({ ...quiet, on }) }} />
      </div>
    </section>

    <Sheet open={!!adding} onClose={() => setAdding(null)} title={adding ? `Plan for ${niceDate(adding, today)}` : 'Plan'} icon={CalendarDays}>
      <div className="stack">
        <Seg label="Kind of session" value={kind} onChange={(k) => { setKind(k); setMins(k === 'focus' ? 25 : 20); }} options={KINDS.map((k) => ({ id: k.id, label: k.label }))} />
        {kind === 'deep' ? <fieldset><legend className="field-label">Focus rounds</legend><div className="chip-row">{[3, 4, 6, 8].map((n) =>
          <button key={n} className="chip" aria-pressed={rounds === n} onClick={() => setRounds(n)}>{n}</button>)}</div>
          <small className="row-sub">About {fmtMin(totalMinutes(rounds, FOCUS_DEFAULT))} with breaks, a long one after every fourth round.</small></fieldset>
          : <fieldset><legend className="field-label">Minutes</legend><div className="chip-row">{[5, 10, 15, 25, 45, 60].map((n) =>
            <button key={n} className="chip" aria-pressed={mins === n} onClick={() => setMins(n)}>{n}</button>)}</div></fieldset>}
        <label><span className="field-label">What (optional)</span><input className="field2" value={title} maxLength={60} placeholder="Romans 8, sermon notes, memory cards…" onChange={(e) => setTitle(e.target.value)} /></label>
        <label><span className="field-label">Time (optional)</span><input className="field2" type="time" value={time} onChange={(e) => setTime(e.target.value)} /></label>
        <button className="btn-sunset block" onClick={add}><Plus size={18} />Add</button>
      </div>
    </Sheet>

    <Sheet open={!!moving} onClose={() => setMoving(null)} title={moving ? `Move ${moving.title}` : 'Move'} icon={MoveRight}>
      <div className="move-days">{days.map((d) => <button key={d} className="chip" aria-pressed={moving?.date === d} onClick={() => {
        if (!moving) return; setSessions(sessions.map((s) => (s.id === moving.id ? { ...s, date: d } : s))); tap(); notify(`Moved to ${niceDate(d, today)}.`); setMoving(null);
      }}>{d === today ? 'Today' : short(d)}</button>)}</div>
    </Sheet>

    <Sheet open={remOpen} onClose={() => setRemOpen(false)} title="New reminder" icon={BellRing}>
      <div className="stack">
        <label><span className="field-label">Time</span><input className="field2" type="time" value={rem.time} aria-describedby="rem-quiet" onChange={(e) => setRem({ ...rem, time: e.target.value || '07:00' })} /></label>
        {quietClash && <p id="rem-quiet" className="note-card" role="alert"><Moon size={16} aria-hidden="true" />That's in your quiet hours ({quiet.from} to {quiet.to}). Pick another time, or switch quiet hours off.</p>}
        <fieldset className="rest-days"><legend className="field-label">Days</legend><div className="chip-row">{WEEKDAYS.map((w, i) =>
          <button key={w} className="chip" aria-pressed={rem.days.includes(i)} onClick={() => setRem({ ...rem, days: rem.days.includes(i) ? rem.days.filter((x) => x !== i) : [...rem.days, i].sort() })}>{w}</button>)}</div></fieldset>
        <label><span className="field-label">Tie it to a habit (optional)</span><input className="field2" value={rem.cue} maxLength={50} placeholder="after my morning coffee" onChange={(e) => setRem({ ...rem, cue: e.target.value })} /></label>
        <Row icon={BellRing} label="A gentle second nudge 30 minutes later" sw={{ on: rem.second, set: (second) => setRem({ ...rem, second }) }} />
        <button className="btn-sunset block" disabled={quietClash || !rem.days.length} onClick={saveReminder}><CalendarPlus size={18} />Add to my calendar</button>
      </div>
    </Sheet>
  </div></div>;
}
