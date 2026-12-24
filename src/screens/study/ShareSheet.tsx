import { useEffect, useId, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Globe, HeartHandshake, Share2, Users } from 'lucide-react';
import { blocks as stopsChat, watchGroups, type Group } from '../../lib/chat';
import { TOPICS, postProblem, verseRef, type Topic } from '../../lib/connect/wall';
import { postPrayer } from '../../lib/connect/cloud';
import { LIMIT, textProblem, type Draft } from '../../lib/study/together';
import { put } from '../../lib/study/togetherCloud';
import { Fold, Head, Row, Sheet, notify } from '../../ui/kit';
import { useCommunity } from '../connect/common';
import { SanctionNote, useSanction } from '../connect/Sanction';
import { shareText } from './bits';
import { offline, useMember } from './useMember';

/** Share one thing by hand (STU-032, STU-102). What's in the box is exactly what goes: nothing is added, and nothing is
 *  sent until someone picks who it's for. `wall` also offers the Prayer Wall, without a name. */
export default function ShareSheet({ draft, wall, only, onClose }: { draft: Draft | null; wall?: boolean; only?: Group; onClose: () => void }) {
  return <Sheet open={!!draft} onClose={onClose} title="Share this" icon={Share2} tall>{draft && <Inside draft={draft} wall={wall} only={only} onClose={onClose} />}</Sheet>;
}

function Inside({ draft, wall, only, onClose }: { draft: Draft; wall?: boolean; only?: Group; onClose: () => void }) {
  const go = useNavigate(), id = useId();
  const m = useMember();
  const [text, setText] = useState(draft.text), [ref, setRef] = useState(draft.ref), [busy, setBusy] = useState(false);
  const [found, setGroups] = useState<Group[] | null | 'err'>(null), groups = only ? [only] : found;
  const uid = m.state === 'ready' ? m.uid : undefined, sanction = useSanction(uid);
  useEffect(() => {
    if (!uid || only) return;
    let off: (() => void) | undefined, gone = false;
    const bad = () => { if (!gone) setGroups('err'); };
    watchGroups(uid, (g) => { if (!gone) setGroups(g); }, bad).then((f) => { if (gone) f(); else off = f; }).catch(bad);
    return () => { gone = true; off?.(); };
  }, [uid, only]);
  const problem = textProblem(text, LIMIT.share) || (ref.trim() ? textProblem(ref, 40) : '');
  const send = async (g: Group) => {
    if (!uid || busy || offline()) return;
    setBusy(true);
    try { await put(g.id, uid, { kind: 'share', what: draft.what, ref: ref.trim(), text }); notify(`Shared with ${g.name}.`); onClose(); }
    catch { notify("That didn't go through, so nothing was shared. Try again in a bit."); setBusy(false); }
  };
  return <div className="stack st">
    <label className="stack"><span className="field-label">{draft.text ? 'This is all that gets sent. Change it if you like.' : 'What stood out?'}</span><textarea className="field2 area" rows={5} value={text} onChange={(e) => setText(e.target.value)} aria-describedby={`${id}p`} /></label>
    <label><span className="field-label">Passage (you can leave this out)</span><input className="field2" value={ref} maxLength={40} onChange={(e) => setRef(e.target.value)} placeholder="Romans 8" /></label>
    <p id={`${id}p`} className="hint" role={problem && text.trim() ? 'alert' : undefined}>{problem && text.trim() ? problem : 'Everyone in the group can read it. You can delete it whenever you like, as long as you\'re in the group.'}</p>
    <Head icon={Users} title={only ? 'Send it' : 'With your people'} as="h3" />
    {uid && <SanctionNote of={sanction} />}
    {m.state === 'loading' ? <p className="hint" role="status">Loading…</p>
      : m.state === 'off' ? <p className="hint">Groups need the online part of the app, which isn't switched on in this build.</p>
      : m.state === 'young' ? <p className="hint">Partners and Circles are for grown-ups, 18 and up.</p>
      : m.state === 'setup' ? <button className="btn quiet block" onClick={() => go('/connect/partners')}>Set up Partners and Circles</button>
      : m.state === 'unreachable' ? <><p className="hint" role="status">We couldn't reach your account just now, so we can't show your groups. Check your connection.</p><button className="btn quiet block" onClick={m.retry}>Try again</button></>
      : !sanction.known ? <p className="hint" role="status">Loading…</p>
      : sanction.failed || stopsChat(sanction.s) ? null // the notice above says why
      : groups === null ? <p className="hint" role="status">Finding your groups…</p>
      : groups === 'err' ? <p className="hint">We couldn't fetch your groups. Check your connection, then open this again.</p>
      : !groups.length ? <button className="btn quiet block" onClick={() => go('/connect/partners')}>Start a Partner or a Circle</button>
      : <div className="group">{groups.map((g) => <button key={g.id} className="row" disabled={busy || !!problem} onClick={() => void send(g)}><span className="ic violet" aria-hidden="true">{g.kind === 'partner' ? <HeartHandshake size={20} /> : <Users size={20} />}</span><span className="row-label">Share with {g.name}<small className="row-sub">{g.memberIds.filter((x) => x !== uid).map((x) => g.names[x]).join(', ') || 'Just you so far'}</small></span></button>)}</div>}
    {wall && <Wall text={text} verse={ref} onDone={onClose} />}
    {!only && <div className="group"><Row icon={Share2} label="Share another way" onClick={() => { if (text.trim()) void shareText(ref, ref.trim() ? `${text.trim()}\n\n${ref.trim()}` : text.trim()); }} /></div>}
  </div>;
}

/** Post anonymously to Connect (STU-032). No name and no country, so nothing points back to who wrote it. */
function Wall({ text, verse, onDone }: { text: string; verse: string; onDone: () => void }) {
  const go = useNavigate(), c = useCommunity();
  const [tag, setTag] = useState<Topic>('Faith'), [busy, setBusy] = useState(false);
  const ready = c.state === 'ready' && c.canPost, problem = postProblem(text), at = verseRef(verse.replace('–', '-'))?.label;
  const post = async () => {
    if (c.state !== 'ready' || busy || problem || offline()) return;
    setBusy(true);
    try { await postPrayer(c.uid, { name: '', tag, body: text, verse: at, cc: '' }); notify('Posted to the Prayer Wall, without your name.'); onDone(); }
    catch { notify("That didn't go through, so nothing was posted. Try again in a bit."); setBusy(false); }
  };
  return <Fold icon={Globe} title="Post anonymously to the Prayer Wall"><div className="stack">
    {c.state === 'off' ? <p className="hint">The Prayer Wall needs the online part of the app, which isn't switched on in this build.</p>
      : c.state === 'loading' ? <p className="hint" role="status">Loading…</p>
      : !ready ? <><p className="hint">{c.state === 'ready' && c.paused ? 'Your posting is paused for now.' : 'The Prayer Wall has its own switch. Turn it on once, then come back here.'}</p><button className="btn quiet block" onClick={() => go('/connect')}>Open the Prayer Wall</button></>
      : <><p className="hint">Anyone signed in, anywhere, can read this. Your name and country stay off it. Check that nobody else's name is in there either.</p>
        <label><span className="field-label">Theme</span><select className="field2" value={tag} onChange={(e) => setTag(e.target.value as Topic)}>{TOPICS.map((t) => <option key={t}>{t}</option>)}</select></label>
        {verse.trim() && <p className="hint">{at ? `${at} goes with it.` : `The Prayer Wall takes a verse, like Psalm 13:5, so ${verse.trim()} won't go with it.`}</p>}
        {problem && text.trim() && <p className="hint" role="alert">{problem}</p>}
        <button className="btn block" disabled={busy || !!problem} onClick={() => void post()}>Post without my name</button></>}
  </div></Fold>;
}
