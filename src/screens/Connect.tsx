import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon, Logo } from '../components/Icons';
import TopActions from '../components/TopActions';
import { usePersist } from '../lib/store';
import { haptic, play } from '../lib/sound';
import { parseRef, refLabel } from '../lib/bible';
import { X } from 'lucide-react';
import { notify } from '../ui/kit';

// Mockup set-1/04. Until the shared wall opens (finishing plan, pass 5) this is your own prayer list:
// real requests you write, kept on your phone, with the people and numbers that are actually yours.
type Req = { id: string; tag: string; body: string; at: number; prayed: number; last?: number; verse?: string; answered?: number };
const TOPICS = ['Family', 'Health', 'Work', 'Faith', 'Friends', 'Other'];
const SAMPLE_IDS = new Set(['r1', 'r2', 'r3']); // the old built-in samples, cleared from phones that still have them
export const CONNECT_CHIPS = [['Prayer Wall', '/connect'], ['Partners', '/connect/partners'], ['Play', '/connect/play']] as const;

const ago = (t: number) => {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return 'just now'; if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60); if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24); return d === 1 ? 'yesterday' : d < 30 ? `${d} days ago` : new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
};
const today = (t?: number) => !!t && new Date(t).toDateString() === new Date().toDateString();

export function ConnectHeader({ title, active }: { title: string; active: string }) {
  const go = useNavigate();
  return <>
    <header className="hdr3">
      <div className="hdr-logo"><Logo layout={title === 'PLAY' ? 'inline' : 'stacked'} size={title === 'PLAY' ? 26 : 34} /></div>
      <h1 className="title-xl">{title}</h1>
      <div className="right"><TopActions search={false} avatar={false} /><button className="icon-btn" aria-label="You: profile and settings" onClick={() => go('/you')}><Icon n="user" /></button></div>
    </header>
    <nav className="chips" aria-label="Connect sections">
      {CONNECT_CHIPS.map(([l, to]) => <button key={l} className="chip hero" style={{ fontSize: 21, minHeight: 56, padding: '0 26px' }} aria-pressed={l === active} onClick={() => go(to)}>{l}</button>)}
    </nav>
  </>;
}

export default function Connect() {
  const go = useNavigate();
  const [stored, setReqs] = usePersist<Req[]>('prayers', []);
  const reqs = (Array.isArray(stored) ? stored : []).filter((r) => !SAMPLE_IDS.has(r.id) && typeof r.at === 'number');
  const [view, setView] = useState<'open' | 'answered'>('open');
  const [writing, setWriting] = useState(false);
  const [draft, setDraft] = useState(''); const [topic, setTopic] = useState('Family');
  const [lot, setLot] = useState<Req | null>(null);
  const [verseFor, setVerseFor] = useState<Req | null>(null);
  const [ref, setRef] = useState('');
  const open = reqs.filter((r) => !r.answered).sort((a, b) => b.at - a.at);
  const answered = reqs.filter((r) => r.answered).sort((a, b) => (b.answered ?? 0) - (a.answered ?? 0));
  const shown = view === 'open' ? open : answered;
  const prayedToday = reqs.filter((r) => today(r.last)).length;
  const save = (next: Req[]) => setReqs(next);
  const edit = (id: string, f: (r: Req) => Req) => save(reqs.map((r) => (r.id === id ? f(r) : r)));

  const post = (e: React.FormEvent) => {
    e.preventDefault(); const body = draft.trim(); if (!body) return;
    play('success'); haptic(12);
    save([{ id: `p${Date.now().toString(36)}`, tag: topic, body, at: Date.now(), prayed: 0 }, ...reqs]);
    setDraft(''); setWriting(false); setView('open'); notify('On your list. Pray it as often as it comes to mind.');
  };
  const pray = (r: Req) => {
    if (today(r.last)) return;
    play('achievement'); haptic([10, 40, 20]);
    edit(r.id, (x) => ({ ...x, prayed: x.prayed + 1, last: Date.now() }));
  };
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
    play('success'); edit(verseFor.id, (x) => ({ ...x, verse: refLabel(refHit) }));
    setVerseFor(null); setRef('');
  };
  // Share the request text only: no name, nothing that identifies you (brief §9.1).
  const share = async (r: Req) => {
    const text = `Please pray: "${r.body}" (shared from Verse)`;
    try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); notify('Copied. Go bless a group chat.'); } } catch { /* share sheet closed */ }
  };
  // Cast Lots: weighted toward what you've prayed for least, so nothing on your list gets forgotten.
  const cast = () => {
    if (!open.length) { setWriting(true); return; }
    play('success');
    const pool = open.filter((r) => !today(r.last)); const list = pool.length ? pool : open;
    const w = list.map((r) => 1 / (1 + r.prayed)); let x = Math.random() * w.reduce((a, b) => a + b, 0);
    setLot(list.find((_, i) => (x -= w[i]) <= 0) ?? list[0]);
  };

  return (
    <div className="page px frame bg-twilight wall" style={{ minHeight: '100dvh' }}>
      <div className="backdrop" aria-hidden="true" />
      <div className="page-inner">
        <ConnectHeader title="CONNECT" active="Prayer Wall" />
        <div className="connect-grid">
          <section className="glass map-card" aria-labelledby="live">
            <div className="live"><span className="dot" aria-hidden="true" /><div>
              <h2 id="live">{open.length ? `${open.length} on your list · ${prayedToday} prayed today` : 'Your prayer list'}</h2>
              <p>{answered.length ? `${answered.length} answered so far` : 'Write it down. Pray it. Watch what happens.'}</p>
            </div></div>
            <div className="map-img" aria-hidden="true" />
            <button className="cast" data-sound="none" onClick={cast}><Icon n="lots" size={28} />{open.length ? 'Cast Lots · Pick one to pray' : 'Write your first request'}</button>
          </section>
          <div>
            <div className="chips" style={{ marginTop: 4 }} role="group" aria-label="Show">
              <button className="chip" style={{ fontSize: 20, minHeight: 52 }} aria-pressed={view === 'open'} onClick={() => setView('open')}>Praying · {open.length}</button>
              <button className="chip" style={{ fontSize: 20, minHeight: 52 }} aria-pressed={view === 'answered'} onClick={() => setView('answered')}>Answered · {answered.length}</button>
              <button className="chip" style={{ minHeight: 52 }} aria-expanded={writing} onClick={() => setWriting(!writing)}>+ New</button>
            </div>
            {writing && <form className="glass req compose" onSubmit={post}>
              <label className="set-label" htmlFor="pr-body">What's on your heart?</label>
              <textarea id="pr-body" className="field" rows={3} maxLength={500} autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Be as honest as you like. Only you can see this." />
              <div className="chips" role="radiogroup" aria-label="Topic" style={{ marginTop: 10 }}>{TOPICS.map((t) => <button key={t} type="button" role="radio" className="chip" aria-checked={topic === t} onClick={() => setTopic(t)}>{t}</button>)}</div>
              <div className="acts"><button className="prayed" type="submit" disabled={!draft.trim()}>Add to my list</button><button type="button" className="reply" onClick={() => setWriting(false)}>Cancel</button></div>
            </form>}
            {shown.length === 0 && !writing && <p className="set-hint" style={{ margin: '16px 4px' }}>
              {view === 'open' ? 'Nothing on your list yet. Tap + New and write the first one.' : 'Answered prayers land here, with the date. They make good reading on hard days.'}</p>}
            {shown.map((r) => (
              <article key={r.id} className="glass req">
                <div className="meta"><span>{r.tag} · {r.answered ? `answered ${ago(r.answered)}` : ago(r.at)}{r.prayed ? ` · prayed ${r.prayed === 1 ? 'once' : `${r.prayed} times`}` : ''}</span></div>
                <p className="body">{r.body}</p>
                {r.verse && <button className="req-verse" onClick={() => go(`/bible?ref=${encodeURIComponent(r.verse!)}`)}>Holding on to {r.verse}</button>}
                <div className="acts">
                  {r.answered ? <button className="reply" onClick={() => reopen(r)}>Still praying</button> : <>
                    <button className="prayed" data-sound="none" aria-pressed={today(r.last)} onClick={() => pray(r)}><Icon n="hands" size={22} />{today(r.last) ? 'Prayed today' : 'I prayed'}</button>
                    <button className="reply" onClick={() => answer(r)}>Answered</button>
                  </>}
                  <span style={{ flex: 1 }} />
                  {!r.answered && <button className="icon-btn" aria-label={r.verse ? 'Change the verse' : 'Add a verse to hold on to'} onClick={() => { setVerseFor(r); setRef(r.verse ?? ''); }}><Icon n="book" /></button>}
                  <button className="icon-btn" aria-label="Share this request" onClick={() => share(r)}><Icon n="share" /></button>
                  <button className={`icon-btn${armed === r.id ? ' armed' : ''}`} aria-label={armed === r.id ? 'Tap again to remove' : 'Remove from my list'} onClick={() => remove(r)}>{armed === r.id ? <span className="armed-txt">Remove?</span> : <X size={22} aria-hidden="true" />}</button>
                </div>
              </article>))}
          </div>
        </div>
      </div>
      {verseFor && <form className="toast" role="dialog" aria-label="Add a verse to hold on to" onSubmit={attach}>
        <label className="set-label" htmlFor="vref">Which verse are you holding on to?</label>
        <input id="vref" className="field" autoFocus value={ref} onChange={(e) => setRef(e.target.value)} placeholder="Psalm 46:1" autoComplete="off" />
        <p className="set-hint" style={{ margin: '8px 0 12px' }}>{ref && !refHit ? 'Type a reference like Isaiah 41:10.' : refHit ? `Adding ${refLabel(refHit)}` : 'Any real Bible reference works.'}</p>
        <div style={{ display: 'flex', gap: 10 }}><button className="prayed" type="submit" disabled={!refHit}>Add verse</button><button type="button" className="reply" onClick={() => setVerseFor(null)}>Cancel</button></div>
      </form>}
      {lot && <div className="toast" role="dialog" aria-modal="false" aria-label="Something to pray for">
        <p style={{ fontSize: 19, marginBottom: 8 }}>{lot.body}</p>
        <p style={{ color: 'rgba(250,248,255,.65)', fontSize: 14 }}>"The lot is cast into the lap; but the whole disposing thereof is of the LORD." Proverbs 16:33</p>
        <p style={{ color: 'rgba(250,248,255,.65)', fontSize: 14, margin: '4px 0 12px' }}>Just a starting point. Go where the Spirit leads.</p>
        <div style={{ display: 'flex', gap: 10 }}><button className="prayed" data-sound="none" onClick={() => { pray(lot); setLot(null); }}>I prayed</button><button className="reply" onClick={() => setLot(null)}>Close</button></div>
      </div>}
    </div>
  );
}
