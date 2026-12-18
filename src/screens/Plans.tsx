import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, CalendarCheck, Check, ChevronRight } from 'lucide-react';
import { usePersist } from '../lib/store';
import { PLANS, planById, dayLabel, nextDay } from '../lib/study/plans';
import { Head, tap, TitleBar } from '../ui/kit';

// Reading plans (STU-011). Progress moves when you read, not by date: no streaks, nothing to fall behind on.
export default function Plans() {
  const go = useNavigate();
  const [params, setParams] = useSearchParams();
  const [progress] = usePersist<Record<string, number[]>>('plans', {});
  const plan = planById(params.get('plan'));
  const openDay = (id: string, d: number) => { tap(); const c = PLANS.find((p) => p.id === id)!.days[d][0]; go(`/study?ref=${encodeURIComponent(`${c.book} ${c.chapter}`)}&plan=${id}&day=${d}`); };

  if (plan) {
    const done = progress[plan.id] ?? [];
    const next = nextDay(plan, done);
    return <div className="scr"><div className="scr-in">
      <TitleBar title={plan.title} lead={<button className="ibtn" aria-label="All plans" onClick={() => setParams({})}><ArrowLeft size={20} /></button>} />
      <p className="hint">{plan.blurb} Go at your own pace: the plan waits for you.</p>
      {next !== null ? <button className="card up-next" onClick={() => openDay(plan.id, next)}>
        <span className="chip2 gold"><BookOpen size={14} aria-hidden="true" />Up next · day {next + 1}</span>
        <b>{dayLabel(plan.days[next])}</b><span className="btn">Start studying</span></button>
        : <div className="empty"><span className="ic gold"><Check size={28} /></span><h2>Finished</h2><p>Every day of this plan is read. Well done, faithful reader.</p></div>}
      <section className="stack" aria-labelledby="h-days">
        <Head icon={CalendarCheck} title={`${done.length} of ${plan.days.length} days read`} />
        <div className="day-grid">{plan.days.map((d, i) => <button key={i} className="day" aria-pressed={done.includes(i)} aria-label={`Day ${i + 1}, ${dayLabel(d)}${done.includes(i) ? ', read' : ''}`} onClick={() => openDay(plan.id, i)}>{i + 1}</button>)}</div>
      </section>
    </div></div>;
  }

  return <div className="scr"><div className="scr-in">
    <TitleBar title="Reading plans" lead={<button className="ibtn" aria-label="Back" onClick={() => go(-1)}><ArrowLeft size={20} /></button>} />
    <p className="hint">Every day opens in Study, with the world timeline, family tree and any notes written for that chapter.</p>
    <div className="group">{PLANS.map((p) => {
      const n = (progress[p.id] ?? []).length;
      return <button key={p.id} className="row plan-row" onClick={() => { tap(); setParams({ plan: p.id }); }}>
        <span className="ic violet" aria-hidden="true"><CalendarCheck size={20} /></span>
        <span className="row-label">{p.title}<small className="row-sub">{n ? `${n} of ${p.days.length} days read` : `${p.days.length} days`}</small>
          {n > 0 && <span className="bar2" aria-hidden="true"><i style={{ width: `${(n / p.days.length) * 100}%` }} /></span>}</span>
        <ChevronRight size={18} className="chev" aria-hidden="true" />
      </button>;
    })}</div>
  </div></div>;
}
