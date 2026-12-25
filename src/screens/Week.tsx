import { useState } from 'react';
import { ChevronLeft, ChevronRight, Download, MessageCircleHeart, PencilLine, Trash2 } from 'lucide-react';
import CheckInMore, { HeavyWeeks, tellSomeone, useCheckIns } from '../components/CheckInMore';
import { SubHeader } from '../components/TopActions';
import { asText, extras, hasOlder, line, put, tidy, week, ymd } from '../lib/checkin';
import { notify, tap } from '../ui/kit';

const at = (day: string) => new Date(`${day}T12:00:00`);
/** Your week (CHK-011): what someone said about their own days. Words, not scores. */
export default function Week() {
  const { all, now, setAll } = useCheckIns(), [back, setBack] = useState(0), [more, setMore] = useState(false), [sure, setSure] = useState('');
  const days = week(all, now, back), any = Object.keys(all).length > 0;
  const name = (d: string) => d === ymd(now) ? 'Today' : at(d).toLocaleDateString(undefined, { weekday: 'long' });
  const range = `${at(days[6].day).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} to ${at(days[0].day).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`;
  const remove = (d: string) => { if (sure !== d) { setSure(d); return; } setSure(''); setAll((r) => put(tidy(r), d, { word: undefined, feelings: [], energy: undefined, sleep: undefined, mind: [] }, new Date())); notify('Gone.'); };
  const save = () => { const url = URL.createObjectURL(new Blob([asText(all)], { type: 'text/plain' })); Object.assign(document.createElement('a'), { href: url, download: `my-check-ins-${ymd(now)}.txt` }).click(); URL.revokeObjectURL(url); };
  return <div className="page px bg-twilight" style={{ minHeight: '100dvh' }}><div className="page-inner my-days">
    <SubHeader title="Your week" />
    <HeavyWeeks />
    <div className="my-days-nav"><button className="ibtn" aria-label="The week before" disabled={!hasOlder(all, now, back)} onClick={() => { tap(); setBack(back + 1); }}><ChevronLeft size={22} /></button><h2 aria-live="polite">{range}</h2><button className="ibtn" aria-label="The week after" disabled={!back} onClick={() => { tap(); setBack(back - 1); }}><ChevronRight size={22} /></button></div>
    <ol className="my-days-list">{days.map(({ day, c }) => <li key={day} className={c ? '' : 'none'}>
      <h3>{name(day)}</h3>
      <div>{c ? <><b>{line(c) || 'Checked in'}</b>{extras(c).map((x) => <span key={x}>{x}</span>)}</> : <span>No check-in</span>}</div>
      {c ? <button className="ibtn" aria-label={sure === day ? `Tap again to delete ${name(day)}` : `Delete ${name(day)}`} onClick={() => remove(day)} onBlur={() => setSure('')}>{sure === day ? <span className="my-days-sure">Sure?</span> : <Trash2 size={18} />}</button> : <i />}
    </li>)}</ol>
    <div className="my-days-acts">
      <button className="btn-ghost" onClick={() => setMore(true)}><PencilLine size={18} aria-hidden="true" />Add to today</button>
      <button className="btn-ghost" onClick={() => void tellSomeone()}><MessageCircleHeart size={18} aria-hidden="true" />Message someone you trust</button>
      {any && <button className="btn-ghost" onClick={save}><Download size={18} aria-hidden="true" />Download all of it</button>}
      {any && <button className="btn-ghost danger" onBlur={() => setSure('')} onClick={() => { if (sure !== 'all') { setSure('all'); return; } setSure(''); setAll({}); setBack(0); notify('All your check-ins are gone.'); }}><Trash2 size={18} aria-hidden="true" />{sure === 'all' ? 'Tap again to delete them all' : 'Delete all of it'}</button>}
    </div>
    <p className="ci-small">Only on this phone. We can’t see it, it isn’t in your backup, and signing out clears it. Days older than a year go by themselves.</p>
    <CheckInMore open={more} onClose={() => setMore(false)} />
  </div></div>;
}
