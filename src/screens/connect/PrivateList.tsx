import { useState } from 'react';
import { CareCard } from '../../components/CareNote';
import type { Care } from '../../lib/care/useCare';
import { useNavigate } from 'react-router-dom';
import { X } from 'lucide-react';
import { Icon } from '../../components/Icons';
import { usePersist } from '../../lib/store';
import { haptic, play } from '../../lib/sound';
import { parseRef, refLabel } from '../../lib/bible';
import { notify } from '../../ui/kit';
import { ago } from './common';

// Your own prayer list (TOD-005's journal side): real requests you write, kept on your phone only. "Only you can see
// this" stays true: nothing here goes to the wall unless you tap "Share to the wall" on that one item (CON-012, SHR-005).
export type Req = { id: string; tag: string; body: string; at: number; prayed: number; last?: number; verse?: string; answered?: number; shared?: boolean };
export const TOPIC = 'Family'; // what a new one starts as
const TOPICS = [TOPIC, 'Health', 'Work', 'Faith', 'Friends', 'Other'];
const SAMPLE_IDS = new Set(['r1', 'r2', 'r3']); // the old built-in samples, cleared from phones that still have them
export const today = (t?: number) => !!t && new Date(t).toDateString() === new Date().toDateString();

export function usePrivateList() {
  const [stored, setReqs] = usePersist<Req[]>('prayers', []);
  const reqs = (Array.isArray(stored) ? stored : []).filter((r) => !SAMPLE_IDS.has(r.id) && typeof r.at === 'number');
  return [reqs, setReqs] as const;
}

/** The words being written, their topic and the card they may bring up belong to Connect, so they outlast a look at another tab (SUP-009). */
export default function PrivateList({ onShare, lot, draft, setDraft, topic, setTopic, care }: { draft: string; setDraft: (t: string) => void; topic: string; setTopic: (t: string) => void; care: Care; onShare?: (r: Req) => void; lot: (r: Req) => void }) {
  const go = useNavigate();
  const [reqs, save] = usePrivateList();
  const [view, setView] = useState<'open' | 'answered'>('open');
  const [writing, setWriting] = useState(false);
  const [verseFor, setVerseFor] = useState<Req | null>(null);
  const [ref, setRef] = useState('');
  const open = reqs.filter((r) => !r.answered).sort((a, b) => b.at - a.at);
  const answered = reqs.filter((r) => r.answered).sort((a, b) => (b.answered ?? 0) - (a.answered ?? 0));
  const shown = view === 'open' ? open : answered;
  const edit = (id: string, f: (r: Req) => Req) => save(reqs.map((r) => (r.id === id ? f(r) : r)));

  const post = (e: React.FormEvent) => {
    e.preventDefault(); const body = draft.trim(); if (!body) return;
    play('success'); haptic(12);
    save([{ id: `p${Date.now().toString(36)}`, tag: topic, body, at: Date.now(), prayed: 0 }, ...reqs]);
    setDraft(''); setTopic(TOPIC); setWriting(false); setView('open'); notify('On your list. Pray it as often as it comes to mind.');
  };
  const pray = (r: Req) => { if (today(r.last)) return; play('achievement'); haptic([10, 40, 20]); edit(r.id, (x) => ({ ...x, prayed: x.prayed + 1, last: Date.now() })); };
  const answer = (r: Req) => { play('achievement'); haptic([10, 40, 20]); edit(r.id, (x) => ({ ...x, answered: Date.now() })); notify('Answered. Write down how, so you remember.'); };
  const reopen = (r: Req) => edit(r.id, (x) => ({ ...x, answered: undefined }));
  // Removing asks twice (tap, then tap again within 4 s), so a stray thumb can't lose a prayer.
  const [armed, setArmed] = useState<string | null>(null);
  const remove = (r: Req) => {
    if (armed !== r.id) { setArmed(r.id); window.setTimeout(() => setArmed((a) => (a === r.id ? null : a)), 4000); return; }
    setArmed(null); save(reqs.filter((x) => x.id !== r.id)); notify('Removed from your list.');
  };
  const refHit = parseRef(ref)[0];
  const attach = (e: React.FormEvent) => {
    e.preventDefault(); if (!verseFor || !refHit) return;
    play('success'); edit(verseFor.id, (x) => ({ ...x, verse: refLabel(refHit) })); setVerseFor(null); setRef('');
  };

  return <>
    <div className="con-tabs" role="group" aria-label="My list">
      <button className="chip" aria-pressed={view === 'open'} onClick={() => setView('open')}>Praying · {open.length}</button>
      <button className="chip" aria-pressed={view === 'answered'} onClick={() => setView('answered')}>Answered · {answered.length}</button>
      <button className="chip" aria-expanded={writing} onClick={() => setWriting(!writing)}>+ New</button>
      {open.length > 0 && <button className="chip" onClick={() => { const pool = open.filter((r) => !today(r.last)); const l = pool.length ? pool : open; const w = l.map((r) => 1 / (1 + r.prayed)); let x = Math.random() * w.reduce((a, b) => a + b, 0); lot(l.find((_, i) => (x -= w[i]) <= 0) ?? l[0]); }}>Cast Lots</button>}
    </div>
    <CareCard care={care} />
    {writing && <form className="glass req compose" onSubmit={post}>
      <label className="set-label" htmlFor="pr-body">What's on your heart?</label>
      <textarea id="pr-body" className="field" rows={3} maxLength={500} autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Be as honest as you like. Only you can see this." />
      <div className="chips" role="radiogroup" aria-label="Topic" style={{ marginTop: 10 }}>{TOPICS.map((t) => <button key={t} type="button" role="radio" className="chip" aria-checked={topic === t} onClick={() => setTopic(t)}>{t}</button>)}</div>
      <div className="acts"><button className="prayed" type="submit" disabled={!draft.trim()}>Add to my list</button><button type="button" className="reply" onClick={() => setWriting(false)}>Cancel</button></div>
    </form>}
    {shown.length === 0 && !writing && <p className="set-hint" style={{ margin: '16px 4px' }}>
      {view === 'open' ? 'Nothing on your list yet. Tap + New and write the first one. It stays on this phone.' : 'Answered prayers land here, with the date. They make good reading on hard days.'}</p>}
    {shown.map((r) => (
      <article key={r.id} className="glass req">
        <div className="meta"><span>{r.tag} · {r.answered ? `answered ${ago(r.answered)}` : ago(r.at)}{r.prayed ? ` · prayed ${r.prayed === 1 ? 'once' : `${r.prayed} times`}` : ''}{r.shared ? ' · on the wall' : ''}</span></div>
        <p className="body">{r.body}</p>
        {r.verse && <button className="req-verse" onClick={() => go(`/bible?ref=${encodeURIComponent(r.verse!)}`)}>Holding on to {r.verse}</button>}
        <div className="acts">
          {r.answered ? <button className="reply" onClick={() => reopen(r)}>Still praying</button> : <>
            <button className="prayed" data-sound="none" aria-pressed={today(r.last)} onClick={() => pray(r)}><Icon n="hands" size={22} />{today(r.last) ? 'Prayed today' : 'I prayed'}</button>
            <button className="reply" onClick={() => answer(r)}>Answered</button>
          </>}
          <span style={{ flex: 1 }} />
          {!r.answered && <button className="icon-btn" aria-label={r.verse ? 'Change the verse' : 'Add a verse to hold on to'} onClick={() => { setVerseFor(r); setRef(r.verse ?? ''); }}><Icon n="book" /></button>}
          {onShare && !r.shared && !r.answered && <button className="icon-btn" aria-label="Share to the Prayer Wall" onClick={() => onShare(r)}><Icon n="share" /></button>}
          <button className={`icon-btn${armed === r.id ? ' armed' : ''}`} aria-label={armed === r.id ? 'Tap again to remove' : 'Remove from my list'} onClick={() => remove(r)}>{armed === r.id ? <span className="armed-txt">Remove?</span> : <X size={22} aria-hidden="true" />}</button>
        </div>
      </article>))}
    {verseFor && <form className="toast" role="dialog" aria-label="Add a verse to hold on to" onSubmit={attach}>
      <label className="set-label" htmlFor="vref">Which verse are you holding on to?</label>
      <input id="vref" className="field" autoFocus value={ref} onChange={(e) => setRef(e.target.value)} placeholder="Psalm 46:1" autoComplete="off" />
      <p className="set-hint" style={{ margin: '8px 0 12px' }}>{ref && !refHit ? 'Type a reference like Isaiah 41:10.' : refHit ? `Adding ${refLabel(refHit)}` : 'Any real Bible reference works.'}</p>
      <div style={{ display: 'flex', gap: 10 }}><button className="prayed" type="submit" disabled={!refHit}>Add verse</button><button type="button" className="reply" onClick={() => setVerseFor(null)}>Cancel</button></div>
    </form>}
  </>;
}
