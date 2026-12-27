import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, CalendarCheck, Church, Clapperboard, Hand, EyeOff, Flag, HeartHandshake, Link2, LogOut, MoreHorizontal, Pin, Send, Users, X } from 'lucide-react';
import { usePersist } from '../lib/store';
import { useAccount } from '../lib/useAccount';
import { cloudConfigured } from '../lib/cloud';
import { CONSENT_COPY, CONSENT_DEFAULTS, NOT_KEPT, logConsent, type Consents } from '../lib/privacy';
import {
  CAP, NUDGES, REPORT_REASONS, ADULT, canNudge, checkinQuestion, weekStart, ageOn, blockedReason, createGroup, createProfile, getGroup, getProfile,
  inviteLink, isAdult, joinBlock, joinGroup, freshGroup, leaveGroup, leaving as howLeaving, report,
  send, unsend, watchGroups, watchMessages, type Group, type Message, type Profile,
} from '../lib/chat';
import { Head, Row, Seg, Sheet, notify, tap, TitleBar } from '../ui/kit';
import { clock, readPin } from '../lib/content/party';
import { PlayerSheet, type Playing } from './content/Player';
import { SanctionNote, holdsBack, useSanction } from './connect/Sanction';
import { Leftovers } from './connect/Leftovers';
import { alone, finish } from '../lib/study/leaving';
import { forget, remember, stillOwed } from '../lib/study/leavingNotes';

// Partners and Circles (STU-100, STU-104), for adults 18 and up (decision 18 Dec 2026). Invite links only (STU-106).
// No voice notes yet (needs the paid Firebase plan). Text works everywhere (ACC-015).
const back = (go: ReturnType<typeof useNavigate>, to = '/connect/partners') => <button className="ibtn" aria-label="Back" onClick={() => go(to)}><ArrowLeft size={20} /></button>;
const share = async (text: string, url: string) => {
  try { if (navigator.share) await navigator.share({ text, url }); else { await navigator.clipboard.writeText(url); notify('Link copied. Send it to them however you like.'); } } catch { /* share sheet closed */ }
};
const fail = (msg: string) => () => notify(msg);
const OFFLINE = 'That didn\'t go through. Check your connection and try again.';
const GROWN_UPS = 'Partner chat is for grown-ups, 18 and up. Everything else in Verse is all yours.';

export default function Partners() {
  const [params] = useSearchParams();
  const user = useAccount();
  const [consents] = usePersist<Consents>('consents', CONSENT_DEFAULTS);
  const [me, setMe] = useState<Profile | null | undefined>(undefined);
  const go = useNavigate();

  useEffect(() => {
    if (!user || !consents.chat) return;
    let live = true;
    getProfile(user.uid).then((p) => { if (live) setMe(p); }).catch(() => live && setMe(null));
    return () => { live = false; };
  }, [user, consents.chat]);

  const gate = !cloudConfigured() ? 'Partner chat needs the online part of Verse, which isn\'t switched on in this build yet.'
    : user === undefined ? '' : !user ? 'sign-in' : !consents.chat ? 'consent' : me === undefined ? '' : !me ? 'profile'
    : !isAdult(me) ? GROWN_UPS : null;

  if (gate !== null) return <div className="scr"><div className="scr-in">
    <TitleBar title="Partners" lead={back(go, '/connect')} />
    {gate === '' ? <p className="hint" role="status">Loading…</p>
      : gate === 'sign-in' || gate === 'consent' ? <Intro step={gate} />
      : gate === 'profile' ? <Setup uid={user!.uid} onDone={setMe} />
      : <p className="hint">{gate}</p>}
  </div></div>;

  const p = { uid: user!.uid, me: me! };
  if (params.get('join')) return <Join {...p} gid={params.get('join')!} />;
  if (params.get('g')) return <Thread key={params.get('g')} {...p} gid={params.get('g')!} />; // each group starts afresh, so an answer about one never lands in another
  if (params.get('new')) return <NewGroup {...p} />;
  return <Home {...p} />;
}

type P = { uid: string; me: Profile };
/** How much of my Study things in this group went before a leave that didn't happen. */
const TAKEN = { some: 'Some of your Study things here may already be deleted.', all: 'Your Study things here are already deleted.' };

function Intro({ step }: { step: 'sign-in' | 'consent' }) {
  const go = useNavigate();
  const [consents, setConsents] = usePersist<Consents>('consents', CONSENT_DEFAULTS);
  return <div className="stack">
    <p className="lede">Study with someone who'll ask how Romans is going. A Partner is one friend. A Circle is three to twelve.</p>
    <ul className="plain-list">
      <li>You invite people you know with a link. No strangers.</li>
      <li>Messages are kept in Johannesburg so your group can read them, and you can delete yours any time.</li>
      <li>Chat is for adults, 18 and up.</li>
    </ul>
    {step === 'consent' && <p>{CONSENT_COPY.chat[1]}</p> /* the words their yes is recorded against (LEG-002) */}
    {step === 'sign-in'
      ? <button className="btn-sunset block" onClick={() => go('/you')}>Sign in to start</button>
      : <button className="btn-sunset block" onClick={() => { tap(); if (!logConsent('chat', true)) { notify(NOT_KEPT); return; } setConsents({ ...consents, chat: true }); }}>Turn on partner chat</button>}
    <p className="row-sub">You can switch it off again in You, under privacy.</p>
  </div>;
}

function Setup({ uid, onDone }: { uid: string; onDone: (p: Profile) => void }) {
  const [name, setName] = useState('');
  const [bm, setBm] = useState(0);
  const [by, setBy] = useState('');
  const [busy, setBusy] = useState(false);
  const year = Number(by);
  const valid = name.trim() && bm && year > 1900 && year <= new Date().getFullYear();
  const age = valid ? ageOn({ by: year, bm }) : null;
  const young = age != null && age < ADULT;
  const save = async () => {
    if (!valid || age == null || young) return;
    if (!window.confirm(`Born ${new Date(2000, bm - 1).toLocaleString(undefined, { month: 'long' })} ${year}? You can't change this yourself later.`)) return;
    setBusy(true);
    const p = { by: year, bm, name: name.trim() };
    try { await createProfile(uid, p); onDone(p); } catch { notify(OFFLINE); setBusy(false); }
  };
  return <form className="stack" onSubmit={(e) => { e.preventDefault(); save(); }}>
    <p className="hint">Two quick things, asked once. Your birth month and year stay private. Verse only uses them to check you're 18 or older.</p>
    <label><span className="field-label">First name, as your group will see it</span><input className="field2" value={name} maxLength={40} autoComplete="given-name" onChange={(e) => setName(e.target.value)} /></label>
    <fieldset><legend className="field-label">Birth month and year</legend><div className="book-range">
      <select className="field2" aria-label="Birth month" value={bm} onChange={(e) => setBm(Number(e.target.value))}><option value={0}>Month</option>
        {Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{new Date(2000, i).toLocaleString(undefined, { month: 'long' })}</option>)}</select>
      <input className="field2" aria-label="Birth year" inputMode="numeric" placeholder="Year" maxLength={4} value={by} onChange={(e) => setBy(e.target.value.replace(/\D/g, ''))} />
    </div></fieldset>
    {young && <p className="note-card" role="status">{GROWN_UPS} Nothing has been saved.</p>}
    <button className="btn-sunset block" disabled={!valid || busy || young}>Continue</button>
  </form>;
}

function Home({ uid }: P) {
  const go = useNavigate();
  const [groups, setGroups] = useState<Group[] | null>(null);
  const sanction = useSanction(uid);
  useEffect(() => { let off: (() => void) | undefined; watchGroups(uid, setGroups, fail(OFFLINE)).then((f) => { off = f; }).catch(fail(OFFLINE)); return () => off?.(); }, [uid]);
  return <div className="scr"><div className="scr-in">
    <TitleBar title="Partners" lead={back(go, '/connect')} />
    <SanctionNote of={sanction} />
    <Leftovers uid={uid} />
    <div className="stack">
      <Head icon={Users} title="Your groups" />
      {groups === null ? <p className="hint" role="status">Loading…</p>
        : groups.length === 0 ? <p className="empty">No one here yet. Start a Partner or a Circle, then send the link to people you know.</p>
        : <div className="group">{groups.map((g) =>
          <button key={g.id} className="row plan-row" onClick={() => { tap(); go(`/connect/partners?g=${g.id}`); }}>
            <span className="ic violet" aria-hidden="true">{g.kind === 'partner' ? <HeartHandshake size={20} /> : <Users size={20} />}</span>
            <span className="row-label">{g.name}<small className="row-sub">{g.memberIds.filter((m) => m !== uid).map((m) => g.names[m]).join(', ') || 'Waiting for someone to join'}</small></span>
          </button>)}</div>}
      <div className="btn-row">
        <button className="btn" onClick={() => go('/connect/partners?new=partner')}><HeartHandshake size={16} />Partner</button>
        <button className="btn" onClick={() => go('/connect/partners?new=circle')}><Users size={16} />Circle</button>
      </div>
    </div>
  </div></div>;
}

function NewGroup({ uid, me }: P) {
  const go = useNavigate();
  const [params] = useSearchParams();
  const [kind, setKind] = useState<Group['kind']>(params.get('new') === 'circle' ? 'circle' : 'partner');
  const [name, setName] = useState('');
  const [church, setChurch] = useState('');
  const [busy, setBusy] = useState(false);
  const make = async () => {
    if (!name.trim()) return; setBusy(true);
    try {
      const id = await createGroup(uid, me, kind, name, church);
      await share(`Join my ${kind === 'partner' ? 'study partnership' : 'Circle'} on Verse: ${name.trim()}`, inviteLink(id));
      go(`/connect/partners?g=${id}`, { replace: true });
    } catch { notify(OFFLINE); setBusy(false); }
  };
  return <div className="scr"><div className="scr-in">
    <TitleBar title={kind === 'partner' ? 'New Partnership' : 'New Circle'} lead={back(go)} />
    <form className="stack" onSubmit={(e) => { e.preventDefault(); make(); }}>
      <Seg label="Kind of group" value={kind} onChange={setKind} options={[{ id: 'partner', label: 'Partner' }, { id: 'circle', label: 'Circle' }]} />
      <p className="row-sub">{kind === 'partner' ? 'Just you and one friend.' : 'Three to twelve people. Small enough that everyone gets a word in.'}</p>
      <label><span className="field-label">Name</span><input className="field2" value={name} maxLength={60} placeholder={kind === 'partner' ? 'Romans with Lindi' : 'Thursday young adults'} onChange={(e) => setName(e.target.value)} /></label>
      <label><span className="field-label">Church (optional)</span><input className="field2" value={church} maxLength={80} placeholder="Which church family is this group part of?" onChange={(e) => setChurch(e.target.value)} /></label>
      <button className="btn-sunset block" disabled={!name.trim() || busy}>Make it and share the link</button>
    </form>
  </div></div>;
}

function Join({ uid, me, gid }: P & { gid: string }) {
  const go = useNavigate();
  const [g, setG] = useState<Group | null | undefined>(undefined);
  useEffect(() => { getGroup(gid).then(setG).catch(() => setG(null)); }, [gid]);
  if (g && g.memberIds.includes(uid)) { go(`/connect/partners?g=${gid}`, { replace: true }); return null; }
  const why = g ? joinBlock(g, uid) : '';
  const join = async () => {
    if (!g) return;
    try { await joinGroup(g, uid, me); notify(`You're in. Say hello to ${g.name}.`); go(`/connect/partners?g=${gid}`, { replace: true }); }
    catch { notify('That didn\'t work. The group may have changed. Go back and open the link again.'); }
  };
  return <div className="scr"><div className="scr-in">
    <TitleBar title="Join" lead={back(go)} />
    {g === undefined ? <p className="hint" role="status">Loading…</p> : !g ? <p className="hint">This group doesn't exist any more.</p> : <div className="stack">
      <p className="lede">{g.name}</p>
      {g.church && <p className="row-sub"><Church size={14} aria-hidden="true" /> {g.church}</p>}
      <p className="row-sub">{g.kind === 'partner' ? 'A Partnership' : 'A Circle'} with {g.memberIds.map((m) => g.names[m]).join(', ')}.</p>
      {!why ? <button className="btn-sunset block" onClick={join}>Join</button> : <p className="note-card">{why}</p>}
    </div>}
  </div></div>;
}

/** A moment pinned at a watch or listen party (MED-060): opens the video there. */
function PinnedAt({ m, onOpen }: { m: Message; onOpen: (p: Playing) => void }) {
  const at = readPin(m.ref);
  return at && <button className="chip to-party" onClick={() => { tap(); onOpen({ embed: { platform: 'youtube', kind: 'video', id: at.id }, title: 'Pinned moment', by: '', start: at.s }); }}><Pin size={14} aria-hidden="true" />Play from {clock(at.s)}</button>;
}

function Thread({ uid, gid }: P & { gid: string }) {
  const go = useNavigate();
  const [params] = useSearchParams();
  const [g, setG] = useState<Group | null | undefined>(undefined);
  const [msgs, setMsgs] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [ref, setRef] = useState(params.get('ref') ?? '');
  const [addRef, setAddRef] = useState(!!params.get('ref'));
  const [menu, setMenu] = useState<Message | null>(null);
  const [reporting, setReporting] = useState<Message | null>(null);
  const [blocks, setBlocks] = usePersist<string[]>('chat-blocks', []);
  const end = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const [pinned, setPinned] = useState<Playing | null>(null);
  const [checkin, setCheckin] = useState(false);
  const [nudging, setNudging] = useState(false);
  const [leaving, setLeaving] = useState(false), [left, setLeft] = useState(false), [busy, setBusy] = useState(false);
  const sanction = useSanction(uid);
  const muted = holdsBack(sanction);
  const here = useRef(true), taps = useRef(0);
  const [taken, setTaken] = useState<keyof typeof TAKEN | ''>('');
  useEffect(() => { here.current = true; return () => { here.current = false; }; }, []);
  useEffect(() => { getGroup(gid).then(setG).catch(() => setG(null)); }, [gid]);
  useEffect(() => {
    if (!g || !g.memberIds.includes(uid)) return;
    let off: (() => void) | undefined;
    watchMessages(gid, setMsgs, fail(OFFLINE)).then((f) => { off = f; }).catch(fail(OFFLINE));
    return () => off?.();
  }, [g, gid, uid]);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [msgs.length]);
  const shown = useMemo(() => msgs.filter((m) => !blocks.includes(m.from)), [msgs, blocks]);
  const problem = blockedReason(text);
  const question = checkinQuestion();
  const answered = [...new Set(msgs.filter((m) => m.kind === 'checkin' && m.at >= weekStart()).map((m) => m.from))];

  if (g === undefined) return <div className="scr"><div className="scr-in"><p className="hint" role="status">Loading…</p></div></div>;
  if (!g || !g.memberIds.includes(uid)) return <div className="scr"><div className="scr-in"><TitleBar title="Partners" lead={back(go)} /><p className="hint">You're not in this group any more.</p></div></div>;
  const others = g.memberIds.filter((m) => m !== uid);
  const post = async (e: React.FormEvent) => {
    e.preventDefault();
    const t = text.trim(); if (!t || problem) return;
    tap(); setText('');
    try { await send(gid, uid, t, addRef && ref.trim() ? ref.trim() : undefined, checkin ? 'checkin' : undefined); setRef(''); setAddRef(false); setCheckin(false); }
    catch { setText(t); notify(OFFLINE); }
  };
  const nudge = async (line: string) => {
    setNudging(false); tap();
    try { await send(gid, uid, line, undefined, 'nudge'); } catch { notify(OFFLINE); }
  };
  const nudgeOk = canNudge(msgs, uid);
  // Asked of the server each time: whether this only leaves, or closes the group and deletes what's in it, depends on who is still here.
  // `gone`: my Study things went before the group changed, or some did, and they should know that before they answer again.
  const leave = async (gone = taken) => {
    tap(); const n = ++taps.current;
    let now: Group | null;
    try { now = await freshGroup(gid); } catch { if (here.current && n === taps.current) notify(OFFLINE); return; }
    if (!here.current || n !== taps.current) return; // they have gone to another screen or group, or tapped again since
    setG(now);
    const how = howLeaving(now, uid);
    if (!now || !how) return;
    if (how === 'leave') { setLeaving(true); return; }
    if (!window.confirm(`${gone && `${TAKEN[gone]} `}You're the last one here. Leaving closes ${now.name} for good and deletes every message in it, and everything shared in Study. If anything here was ever reported, what people wrote is kept, even after our team has finished looking into it. Nobody in the group can read it.`)) return;
    await out(false, 'close');
  };
  // STU-102: once someone is out, no screen can reach what they shared here, so this is the moment to take it along. It is
  // cleared before leaving, so a failure leaves them in and able to try again, and checked once more when nothing can be added.
  // That last look is remembered on this phone first. If they close this, or the app, the Partners screen carries on with it.
  const out = async (clear: boolean, agreed: 'leave' | 'close' = 'leave') => {
    if (busy) return;
    setBusy(true);
    // No other look at this group's note until this is through. Asking again waits until then too: the answer needs the same turn.
    const how = await alone(uid, gid, () => goodbye(clear, agreed));
    if (!how) return;
    const gone = how === 'cleared' ? 'all' : taken;
    if (!here.current) { notify(`You're still in ${g.name}, because someone joined or left while you were leaving.${gone && ` ${TAKEN[gone].replace('here', 'there')}`}`); return; }
    setBusy(false); setLeaving(false); notify(`Someone joined or left just now, so please check again.${gone && ` ${TAKEN[gone]}`}`);
    await leave(gone);
  };
  const goodbye = async (clear: boolean, agreed: 'leave' | 'close'): Promise<'changed' | 'cleared' | void> => {
    let gone = left, some = taken;
    try {
      if (!gone) {
        const now = clear ? howLeaving(await freshGroup(gid), uid) : null;
        if (now && now !== agreed) return 'changed'; // seen in time, before anything is deleted
        const note = clear ? remember(uid, gid) : undefined;
        if (clear && !note) { notify("Your phone is out of space, so we can't promise to finish deleting if the app closes. You're still in the group. Free up some space and try again."); setBusy(false); return; }
        if (clear) { some = 'some'; await (await import('../lib/study/togetherCloud')).takeAllBack(gid, uid); setTaken(some = 'all'); }
        if (await leaveGroup(gid, uid, agreed) === 'changed') { forget(uid, gid); return clear ? 'cleared' : 'changed'; }
        if (note) stillOwed(note); else forget(uid, gid);
        gone = true; setLeft(true);
      }
      if (clear) await finish(uid, gid);
      if (here.current) go('/connect/partners', { replace: true });
    } catch (e) {
      // Refused each time it looked again: people came and went, and the connection is fine. Not if clearing my things was what failed.
      const moved = !(clear && some === 'some') && ['permission-denied', 'aborted'].includes((e as { code?: string })?.code ?? '');
      const [group, what] = here.current ? ['the group', some && TAKEN[some]] : [g.name, some && TAKEN[some].replace('here', 'there')];
      if (!gone) { setTaken(some); notify(moved ? `People kept joining or leaving just then, so you're still in ${group}.${what && ` ${what}`} Try again in a moment.` : clear || !here.current ? `That didn't finish, so you're still in ${group}.${what && ` ${what}`} Check your connection and try again.` : OFFLINE); }
      else setLeaving(true);
      setBusy(false);
    }
  };
  return <div className="scr chat-scr"><div className="scr-in">
    <TitleBar title={g.name} lead={back(go)} trail={<>
      {others.length > 0 && !muted && <button className="ibtn" aria-label={nudgeOk ? `Nudge ${others.map((m) => g.names[m]).join(', ')}` : 'You nudged them already today'} disabled={!nudgeOk} onClick={() => setNudging(true)}><Hand size={20} /></button>}
      {g.memberIds.length < CAP[g.kind] && <button className="ibtn" aria-label="Invite someone" onClick={() => share(`Join ${g.name} on Verse`, inviteLink(gid))}><Link2 size={20} /></button>}
      <button className="ibtn" aria-label={`Leave ${g.name}`} onClick={() => void leave()}><LogOut size={20} /></button>
    </>} />
    <p className="row-sub">{others.length ? `With ${others.map((m) => g.names[m]).join(', ')}` : 'Just you so far. Tap the link icon to invite someone.'}</p>
    {g.closing && <p className="note-card">This group was closing when something cut it off. Nobody can post in it any more. Tap Leave, at the top, to finish.</p>}
    <button className="btn quiet block" onClick={() => { tap(); go(`/study/together?g=${gid}`); }}><BookOpen size={16} aria-hidden="true" />Study together</button>
    <button className="btn quiet block to-party" onClick={() => { tap(); go(`/content/party?g=${gid}`); }}><Clapperboard size={16} aria-hidden="true" />Watch or listen together</button>
    <div className="note-card checkin-card">
      <span className="row-sub"><CalendarCheck size={14} aria-hidden="true" /> This week's check-in</span>
      <p>{question}</p>
      <span className="row-sub">{answered.length ? `Answered: ${answered.map((m) => m === uid ? 'you' : g.names[m] ?? 'someone').join(', ')}` : 'Nobody has answered yet.'}</span>
      {!muted && !answered.includes(uid) && <button className="btn" onClick={() => { setCheckin(true); box.current?.focus(); }}>Answer</button>}
    </div>
    <div className="chat-log" role="log" aria-live="polite" aria-label="Messages">
      {shown.length === 0 && <p className="empty">Nothing yet. Start with what you're reading, or ask how they're really doing.</p>}
      {shown.map((m) => m.kind === 'nudge' && !m.hidden ? <div key={m.id} className="nudge-line">
        <Hand size={14} aria-hidden="true" /><span><b>{m.from === uid ? 'You' : g.names[m.from] ?? 'Former member'}</b> nudged: {m.text}</span>
        {m.from !== uid && <button className="ibtn sm" aria-label="Message options" onClick={() => setMenu(m)}><MoreHorizontal size={16} /></button>}
      </div> : <div key={m.id} className={`bubble ${m.from === uid ? 'mine' : ''}`}>
        {m.from !== uid && <b className="bubble-from">{g.names[m.from] ?? 'Former member'}</b>}
        {m.hidden ? <p className="removed">Removed by a moderator.</p> : <>
          {m.kind === 'checkin' && <span className="chip2 gold"><CalendarCheck size={12} aria-hidden="true" />Check-in</span>}
          {m.kind === 'pin' ? <PinnedAt m={m} onOpen={setPinned} /> : m.ref && <span className="chip2 gold"><BookOpen size={12} aria-hidden="true" />{m.ref}</span>}
          <p>{m.text}</p>
        </>}
        <span className="bubble-meta"><time dateTime={new Date(m.at).toISOString()}>{new Date(m.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time>
          {!m.hidden && <button className="ibtn sm" aria-label="Message options" onClick={() => setMenu(m)}><MoreHorizontal size={16} /></button>}</span>
      </div>)}
      <div ref={end} />
    </div>
    <SanctionNote of={sanction} />
    {!muted && <form className="composer" onSubmit={post}>
      {addRef && <div className="composer-ref"><BookOpen size={14} aria-hidden="true" /><input aria-label="Passage" placeholder="Romans 8" maxLength={40} value={ref} onChange={(e) => setRef(e.target.value)} />
        <button type="button" className="ibtn sm" aria-label="Remove passage" onClick={() => { setAddRef(false); setRef(''); }}><X size={14} /></button></div>}
      {checkin && <div className="composer-ref"><CalendarCheck size={14} aria-hidden="true" /><span>Answering: {question}</span>
        <button type="button" className="ibtn sm" aria-label="Stop answering the check-in" onClick={() => setCheckin(false)}><X size={14} /></button></div>}
      {problem && <p className="row-sub warn" role="alert">{problem}</p>}
      <div className="composer-row">
        {!addRef && <button type="button" className="ibtn" aria-label="Add a passage" onClick={() => setAddRef(true)}><BookOpen size={20} /></button>}
        <textarea ref={box} aria-label="Message" rows={1} maxLength={1000} placeholder="Message" value={text} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }} />
        <button className="ibtn send" aria-label="Send" disabled={!text.trim() || !!problem}><Send size={20} /></button>
      </div>
    </form>}

    <PlayerSheet playing={pinned} onPlay={setPinned} onClose={() => setPinned(null)} />
    <Sheet open={!!menu} onClose={() => setMenu(null)} title="Message" icon={MoreHorizontal}>
      {menu && <div className="group">
        {menu.from === uid
          ? <Row icon={X} tint="gold" label="Delete for everyone" onClick={async () => { await unsend(gid, menu.id).catch(fail(OFFLINE)); setMenu(null); }} />
          : <>
            <Row icon={Flag} tint="gold" label="Report this message" onClick={() => { setReporting(menu); setMenu(null); }} />
            <Row icon={EyeOff} label={`Hide everything from ${g.names[menu.from] ?? 'them'}`} onClick={() => {
              setBlocks([...blocks, menu.from]); setMenu(null);
              notify(`Hidden on this phone. They won't know. You can leave the group too.`);
            }} />
          </>}
      </div>}
    </Sheet>
    <Sheet open={leaving} onClose={() => { setLeaving(false); if (left) go('/connect/partners', { replace: true }); }} title={left ? `You've left ${g.name}` : `Leave ${g.name}?`} icon={LogOut}>
      {left ? <div className="stack"><p role="status">{busy ? 'Checking that nothing of yours stayed behind…' : "We couldn't check that everything of yours is gone from Study together. Check your connection, then let us look once more."}</p>
        <button className="btn block" disabled={busy} onClick={() => void out(true)}>Check again</button></div>
      : <div className="stack"><p>{taken ? `${TAKEN[taken]} ${taken === 'all' ? "Your chat messages stay unless you delete them first. So does anything you've added to Study together since." : 'The rest stays unless you delete it first, and so do your chat messages.'} Once you're out, you can't get back in to delete it.`
          : "Your chat messages stay unless you delete them first. So does everything you put in Study together: shares, comments, questions, notes, Amens and prayers. Once you're out, you can't get back in to delete it."}</p>
        <p>If you delete it now, other people's comments on your shares go too. One that's added in the very last moments may stay stored, but it won't show in the feed.</p>
        <button className="btn block" disabled={busy} onClick={() => void out(true)}>Delete my Study things, then leave</button>
        <button className="btn quiet block" disabled={busy} onClick={() => void out(false)}>Leave them here and go</button></div>}
    </Sheet>
    <Sheet open={nudging} onClose={() => setNudging(false)} title="Send a nudge" icon={Hand}>
      <div className="stack">
        <p className="row-sub">One tap, and it shows in the chat. You can nudge once every 12 hours.</p>
        <div className="group">{NUDGES.map((n) => <Row key={n} icon={Hand} label={n} onClick={() => nudge(n)} />)}</div>
      </div>
    </Sheet>
    <Sheet open={!!reporting} onClose={() => setReporting(null)} title="What's wrong?" icon={Flag}>
      {reporting && <div className="stack">
        <p className="row-sub">A person on the Verse team will look at it. The sender isn't told who reported it. If you're in danger right now, call 10111, or Childline on 116 for free.</p>
        <div className="group">{REPORT_REASONS.map((r) => <Row key={r} icon={Flag} label={r} onClick={async () => {
          try { await report(uid, gid, reporting, r); notify('Reported. Thank you for looking out for people.'); } catch { notify(OFFLINE); }
          setReporting(null);
        }} />)}</div>
      </div>}
    </Sheet>
  </div></div>;
}
