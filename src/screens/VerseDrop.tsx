import { useEffect, useState } from 'react';
import { CareCard } from '../components/CareNote';
import { useCare } from '../lib/care/useCare';
import { useNavigate } from 'react-router-dom';
import { Flag, HeartHandshake, MessageCircleHeart, BookHeart, Sparkles } from 'lucide-react';
import { Steps } from '../ui/Tip';
import { getChapter } from '../lib/bible';
import { play } from '../lib/sound';
import { usePersist } from '../lib/store';
import { notify } from '../ui/kit';
import { TOPICS, postProblem, verseRef, type Topic } from '../lib/connect/wall';
import { helpedTotal, loadDrops, loadReplies, markHelped, myDropIds, postDrop, reply, type Drop, type Reply } from '../lib/connect/cloud';
import { addNotice } from '../lib/connect/notices';
import { ConnectHeader } from './Connect';
import { AgeSetup, CommunityGate, OFFLINE, ReportSheet, ago, useCommunity } from './connect/common';

// Verse Drop (CON-015): someone shares what they're facing; every reply must carry a real Bible reference (checked
// against the corpus before it's sent) plus a short encouragement. The person facing it stays anonymous.
/** The verse must exist in the KJV text, not just look like a reference (PIPE-002). */
export async function verseExists(input: string) {
  const hit = verseRef(input); if (!hit) return null;
  try {
    const vs = await getChapter(hit.ref.book, hit.ref.chapter);
    const top = hit.ref.verseEnd ?? hit.ref.verse!;
    return vs.some((v) => v.verse === top) ? { label: hit.label, text: vs.find((v) => v.verse === hit.ref.verse)?.text ?? '' } : null;
  } catch { return undefined; } // offline: can't check
}

export default function VerseDrop() {
  const c = useCommunity();
  const ready = c.state === 'ready' ? c : null;
  const [drops, setDrops] = useState<Drop[] | null>(null);
  const [mineIds, setMine] = useState<string[]>([]);
  const [open, setOpen] = useState('');
  const [writing, setWriting] = useState(false);
  const [body, setBody] = useState(''); const [tag, setTag] = useState<Topic>('Faith');
  const [busy, setBusy] = useState(false), care = useCare(body); // SUP-009
  const [reporting, setReporting] = useState<{ path: string; text: string } | null>(null);
  const [lastHelped, setLastHelped] = usePersist<number>('drop-helped-seen', 0);

  const load = () => loadDrops().then((r) => setDrops(r.drops)).catch(() => { setDrops([]); notify(OFFLINE); });
  useEffect(() => {
    if (!ready) return;
    load(); myDropIds(ready.uid).then(setMine).catch(() => {}); // only marks "Your drop"; the feed itself reports errors
    // CON-060: "Your Verse Drop helped 12 people", as an in-app notice when the total grows.
    helpedTotal(ready.uid).then((n) => { if (n > lastHelped) { if (lastHelped || n) addNotice(`Your Verse Drop replies helped ${n} ${n === 1 ? 'person' : 'people'}`, 'Someone tapped "This helped" on a verse you sent.', '/connect/drop'); setLastHelped(n); } }).catch(() => {});
  }, [ready?.uid]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault(); if (!ready) return;
    const problem = postProblem(body); if (problem) return notify(problem);
    setBusy(true); care.sent(body); // what goes up, even if they change the box before it has gone
    try { const id = await postDrop(ready.uid, body, tag); play('success'); setBody(''); setWriting(false); setMine([id, ...mineIds]); notify('Dropped. Verses will start landing.'); load(); }
    catch { notify(OFFLINE); } finally { setBusy(false); }
  };

  return <div className="page px frame bg-twilight wall" style={{ minHeight: '100dvh' }}>
    <div className="backdrop" aria-hidden="true" />
    <div className="page-inner">
      <ConnectHeader title="CONNECT" active="Verse Drop" />
      <div className="stack" style={{ maxWidth: 720 }}>
        <Steps label="How Verse Drop works" items={[[MessageCircleHeart, 'Say what you\'re facing'], [BookHeart, 'Someone drops a verse'], [Sparkles, 'No sermons, no essays']]} />
        {!ready ? <div className="glass req"><CommunityGate c={c} what="Verse Drop" /></div> : <>
          {!ready.profile && <AgeSetup uid={ready.uid} onDone={ready.setProfile} />}
          {ready.canPost && <button className="btn-sunset block" aria-expanded={writing} onClick={() => setWriting(!writing)}>{writing ? 'Never mind' : 'Drop what you\'re facing'}</button>}
          <CareCard care={care} />
          {writing && <form className="glass req compose" onSubmit={send}>
            <label className="set-label" htmlFor="drop-body">What are you facing?</label>
            <textarea id="drop-body" className="field" rows={3} maxLength={400} autoFocus value={body} onChange={(e) => setBody(e.target.value)} placeholder="Always anonymous. Leave out names and numbers." />
            <div className="chips" role="radiogroup" aria-label="Theme" style={{ marginTop: 10 }}>{TOPICS.map((t) => <button key={t} type="button" role="radio" className="chip" aria-checked={tag === t} onClick={() => setTag(t)}>{t}</button>)}</div>
            <div className="acts"><button className="prayed" type="submit" disabled={busy || !body.trim()}>Drop it</button></div>
          </form>}
          {drops === null ? <p className="set-hint" role="status">Loading…</p> : drops.length === 0 ? <p className="empty-card">No drops yet. If something's heavy, you can be the first.</p>
            : drops.map((d) => <DropCard key={d.id} d={d} mine={mineIds.includes(d.id)} open={open === d.id} toggle={() => setOpen(open === d.id ? '' : d.id)}
              uid={ready.uid} name={ready.profile?.adult ? ready.profile.name : ''} canPost={ready.canPost} report={setReporting} />)}
        </>}
      </div>
    </div>
    {ready && <ReportSheet target={reporting} uid={ready.uid} onClose={() => setReporting(null)} />}
  </div>;
}

function DropCard({ d, mine, open, toggle, uid, name, canPost, report }: { d: Drop; mine: boolean; open: boolean; toggle: () => void; uid: string; name: string; canPost: boolean; report: (t: { path: string; text: string }) => void }) {
  const go = useNavigate();
  const [replies, setReplies] = useState<Reply[] | null>(null);
  const count = Math.max(d.replies, replies?.length ?? 0);
  const [ref, setRef] = useState(''); const [text, setText] = useState(''); const [busy, setBusy] = useState(false);
  const [check, setCheck] = useState<{ label: string; text: string } | null | undefined>(null);
  const [helped, setHelped] = usePersist<string[]>('drop-helped', []);
  useEffect(() => { if (open) loadReplies(d.id).then(setReplies).catch(() => setReplies([])); }, [open, d.id]);
  useEffect(() => {
    if (!ref.trim()) { setCheck(null); return; }
    let live = true; const t = window.setTimeout(() => verseExists(ref).then((r) => live && setCheck(r)), 350);
    return () => { live = false; window.clearTimeout(t); };
  }, [ref]);
  const mineReply = replies?.some((r) => r.by === uid);
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const problem = postProblem(text); if (problem) return notify(problem);
    if (text.trim().length > 280) return notify('Keep it under 280 characters. The verse does the heavy lifting.');
    if (!check) return notify(check === undefined ? 'Verse couldn\'t be checked offline. Try again with a connection.' : 'That verse doesn\'t exist. Check the chapter and verse.');
    setBusy(true);
    try { await reply(uid, name, d.id, check.label, text); play('success'); setRef(''); setText(''); setReplies(await loadReplies(d.id)); notify('Sent. That might be exactly what they needed.'); }
    catch { notify(OFFLINE); } finally { setBusy(false); }
  };
  const help = async (r: Reply) => {
    if (helped.includes(r.id)) return;
    try { const ok = await markHelped(uid, d.id, r.id); setHelped([...helped, r.id]); if (ok) setReplies((rs) => rs?.map((x) => x.id === r.id ? { ...x, helped: x.helped + 1 } : x) ?? null); }
    catch { notify(OFFLINE); }
  };
  return <article className="drop-card">
    <p className="meta-line">{mine ? 'Your drop' : 'Anonymous'} · {d.tag} · {ago(d.at)}</p>
    <p className="body">{d.body}</p>
    <div className="acts" style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
      <button className="btn-ghost" style={{ minHeight: 44, padding: '0 14px' }} aria-expanded={open} onClick={toggle}>{count ? `${count} verse${count === 1 ? '' : 's'}` : 'Send a verse'}</button>
      <span style={{ flex: 1 }} />
      {!mine && <button className="icon-btn" aria-label="Report this drop" onClick={() => report({ path: `drops/${d.id}`, text: d.body })}><Flag size={20} aria-hidden="true" /></button>}
    </div>
    {open && <div>
      {replies === null ? <p className="set-hint" role="status">Loading…</p> : replies.map((r) => <div key={r.id} className="reply-card">
        <p className="meta-line">{r.name || 'Anonymous'} · {ago(r.at)}{r.helped ? ` · helped ${r.helped}` : ''}</p>
        <button className="ref" onClick={() => go(`/bible?ref=${encodeURIComponent(r.ref)}`)}>{r.ref}</button>
        <p>{r.text}</p>
        <div style={{ display: 'flex', gap: 8 }}>
          {r.by !== uid && <button className="link-btn" aria-pressed={helped.includes(r.id)} onClick={() => help(r)}><HeartHandshake size={16} aria-hidden="true" /> {helped.includes(r.id) ? 'It helped' : 'This helped'}</button>}
          {r.by !== uid && <button className="link-btn" onClick={() => report({ path: `drops/${d.id}/replies/${r.id}`, text: r.text })}>Report</button>}
        </div>
      </div>)}
      {canPost && !mine && !mineReply && <form className="stack" style={{ marginTop: 12 }} onSubmit={send}>
        <label><span className="field-label">One verse</span><input className="field2" value={ref} maxLength={40} placeholder="Joshua 1:9" autoComplete="off" onChange={(e) => setRef(e.target.value)} aria-describedby={`chk-${d.id}`} /></label>
        <p id={`chk-${d.id}`} className="row-sub" role="status">{!ref.trim() ? 'Book, chapter and verse. It gets checked against the Bible text.' : check ? `${check.label}: "${check.text.slice(0, 120)}${check.text.length > 120 ? '…' : ''}"` : check === undefined ? 'Can\'t check while offline.' : 'Not a verse yet. Try Book chapter:verse.'}</p>
        <label><span className="field-label">A few kind words</span><textarea className="field2" style={{ minHeight: 80, paddingTop: 10 }} maxLength={280} value={text} onChange={(e) => setText(e.target.value)} /></label>
        <button className="btn-sunset block" disabled={busy || !check || !text.trim()}>Send it</button>
      </form>}
      {mineReply && <p className="row-sub">You've sent your verse. One each keeps it gentle.</p>}
    </div>}
  </article>;
}
