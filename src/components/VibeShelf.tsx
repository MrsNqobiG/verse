import { useNavigate } from 'react-router-dom';
import { Share2, X } from 'lucide-react';
import { QUIZZES, QUIZ_OF_THE_WEEK } from '../lib/vibe';
import { shareCard } from '../lib/connect/card';
import { APP_NAME } from '../lib/brand';
import { usePersist } from '../lib/store';

/** Your own Vibe Check results (GAM-107): the last one from each quiz you took alone. Private until you share one. */
export function VibeShelf() {
  const go = useNavigate();
  const [mine, setMine] = usePersist<Record<string, string>>('vibe-results', {});
  const kept = Object.values(QUIZZES).flatMap((q) => { const r = q.results.find((x) => x.id === mine[q.id]); return r ? [{ q, r }] : []; });
  return <section className="glass set-card" aria-labelledby="h-vibe">
    <h2 id="h-vibe" className="set-title">Your vibe checks</h2>
    {kept.length ? <ul className="vibe-kept">{kept.map(({ q, r }) => <li key={q.id}>
      <button className="vibe-open" onClick={() => go(`/connect/play?quiz=${q.id}`)}><small>{q.title}</small><b>{r.title}</b><span>{r.tag}</span></button>
      <button className="round" aria-label={`Share ${r.title}`} onClick={() => shareCard(q.title, `I got ${r.title}. ${r.tag}. (${r.ref})`, `On ${APP_NAME}`)}><Share2 size={18} /></button>
      <button className="round" aria-label={`Forget ${r.title}`} onClick={() => setMine((m) => Object.fromEntries(Object.entries(m).filter(([k]) => k !== q.id)))}><X size={18} /></button>
    </li>)}</ul>
      : <><p className="set-hint">Nothing here yet. Two minutes from now you could know which Bible snack you are.</p>
        <div className="set-actions"><button className="btn-ghost" onClick={() => go(`/connect/play?quiz=${QUIZ_OF_THE_WEEK}`)}>Take this week's quiz</button></div></>}
  </section>;
}
