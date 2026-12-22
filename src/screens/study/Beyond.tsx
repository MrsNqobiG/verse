import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ExternalLink, FlaskConical, RotateCcw } from 'lucide-react';
import { ANCHOR, BEYOND, FRAME, IMPOSSIBLE, type Beyond as Card, type Field } from '../../lib/study/beyond';
import { usePersist } from '../../lib/store';
import { play } from '../../lib/sound';
import { Fold, tap } from '../../ui/kit';
import { Draft, Page, Passage } from './bits';

/** The flip card (STU-080): what normally happens, then "But God". A button swaps the sides, so it works by keyboard,
 *  switch and voice, and nothing spins if motion is turned down. */
export function ButGod({ c, onFlip }: { c: Card; onFlip?: () => void }) {
  const [back, setBack] = useState(false);
  return <article className="but-god" data-back={back || undefined} aria-label={c.title}>
    <p className="bg-side">{back ? 'But God' : 'How it usually goes'}</p><h3>{c.title}</h3>
    <div aria-live="polite">{back ? <><p>{c.ask}</p><Passage of={c.ref} /></> : <p>{c.nature}</p>}</div>
    <button className="btn quiet" onClick={() => { play('nav'); tap(); setBack(!back); if (!back) onFlip?.(); }}><RotateCcw size={16} aria-hidden="true" />{back ? 'Turn it back' : 'Turn it over'}</button>
    {!back && <p className="srcs">{c.sources.map((s, i) => <span key={s.name}>{i > 0 && ' · '}{s.url ? <a href={s.url} target="_blank" rel="noreferrer">{s.name}<span className="sr-only">, opens a new page</span> <ExternalLink size={11} aria-hidden="true" /></a> : s.name}</span>)}</p>}
  </article>;
}

/** Beyond Nature (STU-080 to STU-085). */
export default function Beyond() {
  const go = useNavigate();
  const [params, setParams] = useSearchParams();
  const [done, setDone] = usePersist<string[]>('beyond:done', []);
  const open = IMPOSSIBLE.findIndex(([, r]) => r === params.get('ref'));
  if (open >= 0) { const [title, ref] = IMPOSSIBLE[open], card = BEYOND.find((b) => b.ref.split(':')[0] === ref.split(':')[0]);
    return <Page title={title} hint={`${open + 1} of 30`} back={() => setParams({})}><Passage of={ref} listen />{card && <ButGod c={card} />}<p className="ask">What did you expect to happen? What happened instead?</p>
      <div className="btn-row"><button className="btn" onClick={() => { tap(); setDone([...new Set([...done, ref])]); setParams({}); }}>{done.includes(ref) ? 'Read' : 'Mark as read'}</button><button className="btn quiet" onClick={() => go(`/study/journals?ref=${encodeURIComponent(ref)}`)}>Write about it</button></div></Page>; }
  return <Page title="But God" hint={FRAME}>
    <Passage of={ANCHOR} /><Draft />
    {(['Physics', 'Chemistry', 'Biology', 'By the numbers'] as Field[]).map((f) => <Fold key={f} icon={FlaskConical} title={f} defaultOpen={f === 'Physics'}><div className="stack">{BEYOND.filter((b) => b.field === f).map((c) => <ButGod key={c.id} c={c} />)}</div></Fold>)}
    <section className="stack"><h2 className="sec-h">Thirty days of impossible</h2><p className="hint">One a day, or whenever. {done.length > 0 ? `You've read ${done.length}.` : ''}</p>
      <div className="group">{IMPOSSIBLE.map(([t, r], i) => <button key={r} className="row" onClick={() => { tap(); setParams({ ref: r }); }}><span className="row-label">{i + 1}. {t}<small className="row-sub">{r}{done.includes(r) ? ' · read' : ''}</small></span></button>)}</div></section>
    <p className="srcs">Each fact comes from the page named under it, and still needs a check by someone who does science for a living.</p>
  </Page>;
}
