import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, RotateCcw, Share2, X } from 'lucide-react';
import { QUIZZES, QUIZ_OF_THE_WEEK, type Result } from '../lib/vibe';
import { shareCard } from '../lib/connect/card';
import { APP_NAME } from '../lib/brand';
import { FULL, kept as stored } from '../lib/pending';
import { deviceOwner } from '../lib/sync';
import { VIBES_KEY, forgetVibe, vibes, type Vibe } from '../lib/vibeKept';
import { notify } from '../ui/kit';

const now = () => ({ mine: vibes(), owner: deviceOwner() });

/** Your own Vibe Check results (GAM-107): the last one from each quiz you took alone. Private until you share one.
 *  Looking never writes anything, so opening You can't make a finished backup look unfinished (LEG-001). */
export function VibeShelf() {
  const go = useNavigate();
  const [{ mine, owner }, setSeen] = useState(now);
  const [open, setOpen] = useState('');
  useEffect(() => {
    const here = (e: Event) => { const k = (e as CustomEvent).detail; if (k === VIBES_KEY || k === '*') setSeen(now()); };
    const elsewhere = () => setSeen(now()); // another tab: a new result, or someone else signing in
    window.addEventListener('verse-store', here); window.addEventListener('storage', elsewhere);
    return () => { window.removeEventListener('verse-store', here); window.removeEventListener('storage', elsewhere); };
  }, []);
  /** Whether this card is still this person's latest. If not, show what is, and do nothing. */
  const current = (quiz: string, v: Vibe) => {
    const n = now(), same = n.owner === owner && n.mine[quiz]?.r === v.r && n.mine[quiz]?.at === v.at;
    if (!same) { setSeen(n); notify('That one has changed since. Here\'s the latest.'); }
    return same;
  };
  const share = (quiz: string, title: string, v: Vibe, r: Result) => { if (current(quiz, v)) void shareCard(title, `I got ${r.title}. ${r.tag}. (${r.ref})`, `On ${APP_NAME}`); };
  const forget = (quiz: string, v: Vibe) => { if (current(quiz, v) && forgetVibe(quiz, v) && !stored(VIBES_KEY)) notify(FULL); };
  const kept = Object.values(QUIZZES).flatMap((q) => { const v = mine[q.id], r = v && q.results.find((x) => x.id === v.r); return r ? [{ q, r, v }] : []; });
  return <section className="glass set-card" aria-labelledby="h-vibe">
    <h2 id="h-vibe" className="set-title">Your vibe checks</h2>
    {kept.length ? <ul className="vibe-kept">{kept.map(({ q, r, v }) => <li key={q.id}>
      <button className="vibe-open" aria-expanded={open === q.id} onClick={() => setOpen(open === q.id ? '' : q.id)}><small>{q.title}</small><b>{r.title}</b><span>{r.tag}</span></button>
      <button className="round" aria-label={`Share ${r.title}`} onClick={() => share(q.id, q.title, v, r)}><Share2 size={18} /></button>
      <button className="round" aria-label={`Forget ${r.title}`} onClick={() => forget(q.id, v)}><X size={18} /></button>
      {open === q.id && <div className="vibe-more">
        <p>{r.body}</p>
        <div className="set-actions">
          <button className="btn-ghost" onClick={() => go(`/bible?ref=${encodeURIComponent(r.open)}`)}><BookOpen size={18} aria-hidden="true" />Read {r.ref}</button>
          <button className="btn-ghost" onClick={() => go(`/connect/play?quiz=${q.id}`)}><RotateCcw size={18} aria-hidden="true" />Take it again</button>
        </div>
      </div>}
    </li>)}</ul>
      : <><p className="set-hint">Nothing here yet. Two minutes from now you could know which Bible snack you are.</p>
        <div className="set-actions"><button className="btn-ghost" onClick={() => go(`/connect/play?quiz=${QUIZ_OF_THE_WEEK}`)}>Take this week's quiz</button></div></>}
  </section>;
}
