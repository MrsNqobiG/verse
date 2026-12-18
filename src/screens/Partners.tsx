import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, Church, EyeOff, Flag, HeartHandshake, Link2, LogOut, MoreHorizontal, Send, ShieldCheck, UserMinus, Users, X } from 'lucide-react';
import { usePersist } from '../lib/store';
import { useAccount } from '../lib/useAccount';
import { cloudConfigured } from '../lib/cloud';
import { CONSENT_DEFAULTS, type Consents } from '../lib/privacy';
import {
  CAP, REPORT_REASONS, acceptParentLink, ageOn, approve, askParent, blockedReason, createGroup, createProfile, decline, getGroup, getGuardian, getProfile,
  blocks as stopsChat, hasAsked, inviteLink, mySanction, isApproved, isTeen, joinBlock, joinGroup, leaveGroup, makeParentLink, myTeens, parentLink, readParentLink, removeTeen, report,
  send, unsend, watchGroups, watchMessages, watchRequests, type Group, type Guardian, type Message, type Profile, type Request, type Sanction,
} from '../lib/chat';
import { Head, Row, Seg, Sheet, notify, tap, TitleBar } from '../ui/kit';

// Partners and Circles (STU-100, STU-104), with the teen safety rules from the 18 Dec 2026 decision (SAFE-004, LEG-004).
// Invite links only (STU-106). No voice notes yet (needs the paid Firebase plan). Text works everywhere (ACC-015).
const back = (go: ReturnType<typeof useNavigate>, to = '/connect/partners') => <button className="ibtn" aria-label="Back" onClick={() => go(to)}><ArrowLeft size={20} /></button>;
const share = async (text: string, url: string) => {
  try { if (navigator.share) await navigator.share({ text, url }); else { await navigator.clipboard.writeText(url); notify('Link copied. Send it to them however you like.'); } } catch { /* share sheet closed */ }
};
const fail = (msg: string) => () => notify(msg);
const OFFLINE = 'That didn\'t go through. Check your connection and try again.';

export default function Partners() {
  const [params] = useSearchParams();
  const user = useAccount();
  const [consents] = usePersist<Consents>('consents', CONSENT_DEFAULTS);
  const [me, setMe] = useState<Profile | null | undefined>(undefined);
  const [guardian, setGuardian] = useState<Guardian | null | undefined>(undefined);
  const go = useNavigate();

  useEffect(() => {
    if (!user || !consents.chat) return;
    let live = true;
    getProfile(user.uid).then((p) => { if (live) setMe(p); }).catch(() => live && setMe(null));
    getGuardian(user.uid).then((g) => { if (live) setGuardian(g); }).catch(() => live && setGuardian(null));
    return () => { live = false; };
  }, [user, consents.chat]);

  const gate = !cloudConfigured() ? 'Partner chat needs the online part of Verse, which isn\'t switched on in this build yet.'
    : user === undefined ? '' : !user ? 'sign-in' : !consents.chat ? 'consent' : me === undefined ? '' : !me ? 'profile' : null;

  if (gate !== null) return <div className="scr"><div className="scr-in">
    <TitleBar title="Partners" lead={back(go, '/connect')} />
    {gate === '' ? <p className="hint" role="status">Loading…</p>
      : gate === 'sign-in' || gate === 'consent' ? <Intro step={gate} />
      : gate === 'profile' ? <Setup uid={user!.uid} onDone={setMe} />
      : <p className="hint">{gate}</p>}
  </div></div>;

  const uid = user!.uid, profile = me!;
  const p = { uid, me: profile, guardian: guardian ?? null };
  if (params.get('parent')) return <ParentAccept {...p} token={params.get('parent')!} />;
  if (params.get('join')) return <Join {...p} gid={params.get('join')!} />;
  if (params.get('g')) return <Thread {...p} gid={params.get('g')!} />;
  if (params.get('new')) return <NewGroup {...p} />;
  return <Home {...p} />;
}

type P = { uid: string; me: Profile; guardian: Guardian | null };

function Intro({ step }: { step: 'sign-in' | 'consent' }) {
  const go = useNavigate();
  const [consents, setConsents] = usePersist<Consents>('consents', CONSENT_DEFAULTS);
  return <div className="stack">
    <p className="lede">Study with someone who'll ask how Romans is going. A Partner is one friend. A Circle is three to twelve.</p>
    <ul className="plain-list">
      <li>You invite people you know with a link. No strangers.</li>
      <li>Messages are kept in Johannesburg so your group can read them, and you can delete yours any time.</li>
      <li>Teens 13 to 17 chat in church groups, with a parent or guardian's yes.</li>
    </ul>
    {step === 'sign-in'
      ? <button className="btn-sunset block" onClick={() => go('/you')}>Sign in to start</button>
      : <button className="btn-sunset block" onClick={() => { tap(); setConsents({ ...consents, chat: true }); }}>Turn on partner chat</button>}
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
  const save = async () => {
    if (!valid || age == null || age < 13) return;
    if (!window.confirm(`Born ${new Date(2000, bm - 1).toLocaleString(undefined, { month: 'long' })} ${year}? You can't change this yourself later.`)) return;
    setBusy(true);
    const p = { by: year, bm, name: name.trim() };
    try { await createProfile(uid, p); onDone(p); } catch { notify(OFFLINE); setBusy(false); }
  };
  return <form className="stack" onSubmit={(e) => { e.preventDefault(); save(); }}>
    <p className="hint">Two quick things, asked once. Your birth month and year stay private. Verse uses them only to apply the teen safety rules.</p>
    <label><span className="field-label">First name, as your group will see it</span><input className="field2" value={name} maxLength={40} autoComplete="given-name" onChange={(e) => setName(e.target.value)} /></label>
    <fieldset><legend className="field-label">Birth month and year</legend><div className="book-range">
      <select className="field2" aria-label="Birth month" value={bm} onChange={(e) => setBm(Number(e.target.value))}><option value={0}>Month</option>
        {Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{new Date(2000, i).toLocaleString(undefined, { month: 'long' })}</option>)}</select>
      <input className="field2" aria-label="Birth year" inputMode="numeric" placeholder="Year" maxLength={4} value={by} onChange={(e) => setBy(e.target.value.replace(/\D/g, ''))} />
    </div></fieldset>
    {age != null && age < 13 && <p className="note-card" role="status">Chat opens at 13. Until then, everything else in Verse is all yours. Nothing has been saved.</p>}
    {age != null && age >= 13 && age < 18 && <p className="row-sub">Next, you'll link a parent or guardian. They say yes to each group you join. They see who's in it, never your messages.</p>}
    <button className="btn-sunset block" disabled={!valid || busy || (age != null && age < 13)}>Continue</button>
  </form>;
}

/** SAFE-005: tell people plainly when a moderator has acted on their account. */
function useSanction(uid: string) {
  const [s, setS] = useState<Sanction | null>(null);
  useEffect(() => { mySanction(uid).then(setS); }, [uid]);
  return s;
}
function SanctionNote({ s }: { s: Sanction | null }) {
  if (!s || s.kind === 'lifted' || (s.kind === 'suspend' && (s.until ?? 0) < Date.now())) return null;
  const why = s.reason ? ` Reason: ${s.reason}` : '';
  return <p className="note-card" role="status"><Flag size={16} aria-hidden="true" />{s.kind === 'warn'
    ? `A moderator sent you a warning about something in chat.${why}`
    : s.kind === 'suspend' ? `Your chat is paused until ${new Date(s.until!).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}.${why}`
    : `Your chat has been closed by the Verse team.${why}`}</p>;
}

function Home({ uid, me, guardian }: P) {
  const go = useNavigate();
  const [groups, setGroups] = useState<Group[] | null>(null);
  const sanction = useSanction(uid);
  const teen = isTeen(me);
  useEffect(() => { let off: (() => void) | undefined; watchGroups(uid, 'memberIds', setGroups, fail(OFFLINE)).then((f) => { off = f; }).catch(fail(OFFLINE)); return () => off?.(); }, [uid]);
  return <div className="scr"><div className="scr-in">
    <TitleBar title="Partners" lead={back(go, '/connect')} />
    <SanctionNote s={sanction} />
    {teen && <TeenLink uid={uid} me={me} guardian={guardian} />}
    <div className="stack">
      <Head icon={Users} title="Your groups" />
      {groups === null ? <p className="hint" role="status">Loading…</p>
        : groups.length === 0 ? <p className="empty">No one here yet. Start a Partner or a Circle, then send the link to people you know.</p>
        : <div className="group">{groups.map((g) =>
          <button key={g.id} className="row plan-row" onClick={() => { tap(); go(`/connect/partners?g=${g.id}`); }}>
            <span className="ic violet" aria-hidden="true">{g.kind === 'partner' ? <HeartHandshake size={20} /> : <Users size={20} />}</span>
            <span className="row-label">{g.name}<small className="row-sub">{g.memberIds.filter((m) => m !== uid).map((m) => g.names[m]).join(', ') || 'Waiting for someone to join'}</small></span>
          </button>)}</div>}
      {teen ? <p className="row-sub">Teens join groups an adult starts, like your youth leader. Ask them for the link.</p> : <div className="btn-row">
        <button className="btn" onClick={() => go('/connect/partners?new=partner')}><HeartHandshake size={16} />Partner</button>
        <button className="btn" onClick={() => go('/connect/partners?new=circle')}><Users size={16} />Circle</button>
      </div>}
    </div>
    {!teen && <ParentPanel uid={uid} />}
  </div></div>;
}

function TeenLink({ uid, me, guardian }: Omit<P, 'guardian'> & { guardian: Guardian | null }) {
  const [busy, setBusy] = useState(false);
  if (guardian) return <p className="note-card"><ShieldCheck size={16} aria-hidden="true" />Linked to your parent or guardian. They'll get a request when you want to join a group.</p>;
  const link = async () => {
    setBusy(true);
    try { const t = await makeParentLink(uid, me.name); await share(`${me.name} would like you as their parent or guardian on Verse.`, parentLink(t)); }
    catch { notify(OFFLINE); } finally { setBusy(false); }
  };
  return <div className="note-card stack">
    <b>First, link a parent or guardian</b>
    <p className="row-sub">Send them a link. They open it signed in to their own Verse account. Then they say yes to each group you join, and can see who's in it. They can't read your messages.</p>
    <button className="btn-sunset block" disabled={busy} onClick={link}><Link2 size={16} />Send the link</button>
  </div>;
}

function ParentPanel({ uid }: { uid: string }) {
  const [teens, setTeens] = useState<{ teen: string; teenName: string }[]>([]);
  const [reqs, setReqs] = useState<Request[]>([]);
  const [watched, setWatched] = useState<Group[]>([]);
  const [look, setLook] = useState<{ r: Request; g: Group | null } | null>(null);
  useEffect(() => {
    myTeens(uid).then(setTeens).catch(() => undefined);
    const offs: (() => void)[] = [];
    watchRequests(uid, setReqs, () => undefined).then((f) => offs.push(f)).catch(() => undefined);
    watchGroups(uid, 'watchers', setWatched, () => undefined).then((f) => offs.push(f)).catch(() => undefined);
    return () => offs.forEach((f) => f());
  }, [uid]);
  if (!teens.length) return null;
  const nameOf = (t: string) => teens.find((x) => x.teen === t)?.teenName ?? 'Your teen';
  const open = async (r: Request) => setLook({ r, g: await getGroup(r.gid).catch(() => null) });
  const yes = async () => {
    if (!look?.g) return;
    try { await approve(look.r, look.g.memberIds); notify(`Done. ${look.r.teenName} can join ${look.g.name} now.`); setLook(null); }
    catch { notify('Someone joined or left that group since you opened it, or it has no church named. Close this and look again.'); }
  };
  return <div className="stack">
    <Head icon={ShieldCheck} title="Teens you look after" info="You say yes to each group. You see who's in it and can take your teen out. You never see messages." />
    {reqs.map((r) => <Row key={r.id} icon={Flag} tint="gold" label={`${r.teenName} wants to join a group`} value="Look" onClick={() => open(r)} />)}
    {teens.map((t) => {
      const gs = watched.filter((g) => g.teens.includes(t.teen));
      return <div key={t.teen} className="group">
        <p className="row-sub" style={{ padding: '10px 14px 0' }}>{t.teenName}'s groups</p>
        {gs.length === 0 ? <p className="row-sub" style={{ padding: '0 14px 12px' }}>None yet.</p> : gs.map((g) =>
          <div key={g.id} className="row plan-row">
            <span className="row-label">{g.name}<small className="row-sub">{g.church} · {g.memberIds.filter((m) => m !== t.teen).map((m) => g.names[m]).join(', ')}</small></span>
            <button className="btn-ghost danger" onClick={async () => {
              if (!window.confirm(`Take ${t.teenName} out of ${g.name}?`)) return;
              try { await removeTeen(g.id, t.teen); notify(`${t.teenName} is out of ${g.name}.`); } catch { notify(OFFLINE); }
            }}><UserMinus size={16} />Take out</button>
          </div>)}
      </div>;
    })}
    <Sheet open={!!look} onClose={() => setLook(null)} title={look ? `${nameOf(look.r.teen)} wants to join` : ''} icon={ShieldCheck}>
      {look && (look.g ? <div className="stack">
        <p className="lede">{look.g.name}</p>
        <p><Church size={16} aria-hidden="true" /> {look.g.church}</p>
        <p className="row-sub">{look.g.kind === 'partner' ? 'A Partnership, two people' : `A Circle, up to ${CAP.circle}`}. Already in it: {look.g.memberIds.map((m) => look.g!.names[m]).join(', ')}.</p>
        <p className="row-sub">Once a teen joins, no new adults can. If anyone new joins before {nameOf(look.r.teen)} does, your yes no longer counts and they'll have to ask again.</p>
        <div className="btn-row">
          <button className="btn-sunset" onClick={yes}>Say yes</button>
          <button className="btn-ghost" onClick={async () => { await decline(look.r).catch(() => undefined); setLook(null); }}>Not this one</button>
        </div>
      </div> : <p className="hint">That group no longer exists.</p>)}
    </Sheet>
  </div>;
}

function ParentAccept({ uid, me, token }: P & { token: string }) {
  const go = useNavigate();
  const [link, setLink] = useState<{ teen: string; name: string } | null | undefined>(undefined);
  useEffect(() => { readParentLink(token).then(setLink).catch(() => setLink(null)); }, [token]);
  const accept = async () => {
    try { const l = await acceptParentLink(uid, token); notify(`You're linked to ${l.name}.`); go('/connect/partners', { replace: true }); }
    catch { notify(OFFLINE); }
  };
  return <div className="scr"><div className="scr-in">
    <TitleBar title="Parent link" lead={back(go)} />
    {link === undefined ? <p className="hint" role="status">Loading…</p>
      : !link ? <p className="hint">This link has already been used or was taken back. Ask for a fresh one.</p>
      : link.teen === uid ? <p className="hint">This is your own link. Send it to your parent or guardian so they can open it on their phone.</p>
      : isTeen(me) ? <p className="hint">Only an adult account can be a parent or guardian.</p>
      : <div className="stack">
        <p className="lede">{link.name} asked you to be their parent or guardian on Verse.</p>
        <ul className="plain-list">
          <li>You say yes or no to every group they want to join.</li>
          <li>You see each group's name, church and members, and can take them out.</li>
          <li>You don't see their messages.</li>
        </ul>
        <p className="row-sub">Only accept if you are {link.name}'s parent or legal guardian.</p>
        <button className="btn-sunset block" onClick={accept}>I'm their parent or guardian</button>
      </div>}
  </div></div>;
}

function NewGroup({ uid, me }: P) {
  const go = useNavigate();
  const [params] = useSearchParams();
  const [kind, setKind] = useState<Group['kind']>(params.get('new') === 'circle' ? 'circle' : 'partner');
  const [name, setName] = useState('');
  const [church, setChurch] = useState('');
  const [busy, setBusy] = useState(false);
  const teen = isTeen(me);
  const ok = !teen && name.trim();
  const make = async () => {
    if (!ok) return; setBusy(true);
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
      <label><span className="field-label">Church (optional)</span><input className="field2" value={church} maxLength={80} placeholder="Which church is this group part of?" onChange={(e) => setChurch(e.target.value)} /></label>
      <p className="row-sub">{teen ? 'Teens join groups an adult starts, like your youth leader.' : 'Name a church if teens from it might join. Teens can only join church groups, and once one joins, no new adults can.'}</p>
      <button className="btn-sunset block" disabled={!ok || busy}>Make it and share the link</button>
    </form>
  </div></div>;
}

function Join({ uid, me, guardian, gid }: P & { gid: string }) {
  const go = useNavigate();
  const [g, setG] = useState<Group | null | undefined>(undefined);
  const [approved, setApproved] = useState(false);
  const [asked, setAsked] = useState(false);
  useEffect(() => {
    getGroup(gid).then(setG).catch(() => setG(null));
    if (isTeen(me)) { isApproved(uid, gid).then(setApproved); hasAsked(uid, gid).then(setAsked); }
  }, [gid, uid, me]);
  if (g && g.memberIds.includes(uid)) { go(`/connect/partners?g=${gid}`, { replace: true }); return null; }
  const why = g ? joinBlock(g, uid, me, guardian, approved) : '';
  const join = async () => {
    if (!g) return;
    try { await joinGroup(g, uid, me, guardian); notify(`You're in. Say hello to ${g.name}.`); go(`/connect/partners?g=${gid}`, { replace: true }); }
    catch { notify('That didn\'t work. The group may have changed. Go back and open the link again.'); }
  };
  const ask = async () => {
    if (!guardian) return;
    try { await askParent(uid, gid, me, guardian); setAsked(true); notify('Asked. You\'ll be able to join once they say yes.'); } catch { notify(OFFLINE); }
  };
  return <div className="scr"><div className="scr-in">
    <TitleBar title="Join" lead={back(go)} />
    {g === undefined ? <p className="hint" role="status">Loading…</p> : !g ? <p className="hint">This group doesn't exist any more.</p> : <div className="stack">
      <p className="lede">{g.name}</p>
      {g.church && <p className="row-sub"><Church size={14} aria-hidden="true" /> {g.church}</p>}
      <p className="row-sub">{g.kind === 'partner' ? 'A Partnership' : 'A Circle'} with {g.memberIds.map((m) => g.names[m]).join(', ')}.</p>
      {!why ? <button className="btn-sunset block" onClick={join}>Join</button>
        : isTeen(me) && guardian && g.church && !approved && g.memberIds.length < CAP[g.kind]
          ? <><p className="row-sub">Your parent or guardian needs to say yes first.</p>
            <button className="btn-sunset block" disabled={asked} onClick={ask}>{asked ? 'Asked. Waiting for them' : 'Ask them'}</button></>
          : <p className="note-card">{why}</p>}
    </div>}
  </div></div>;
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
  const sanction = useSanction(uid);
  const muted = stopsChat(sanction);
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

  if (g === undefined) return <div className="scr"><div className="scr-in"><p className="hint" role="status">Loading…</p></div></div>;
  if (!g || !g.memberIds.includes(uid)) return <div className="scr"><div className="scr-in"><TitleBar title="Partners" lead={back(go)} /><p className="hint">You're not in this group any more.</p></div></div>;
  const others = g.memberIds.filter((m) => m !== uid);
  const post = async (e: React.FormEvent) => {
    e.preventDefault();
    const t = text.trim(); if (!t || problem) return;
    tap(); setText('');
    try { await send(gid, uid, t, addRef && ref.trim() ? ref.trim() : undefined); setRef(''); setAddRef(false); }
    catch { setText(t); notify(OFFLINE); }
  };
  const leave = async () => {
    if (!window.confirm(`Leave ${g.name}? Your messages stay unless you delete them first.`)) return;
    try { await leaveGroup(gid, uid); go('/connect/partners', { replace: true }); } catch { notify(OFFLINE); }
  };
  return <div className="scr chat-scr"><div className="scr-in">
    <TitleBar title={g.name} lead={back(go)} trail={<>
      {g.memberIds.length < CAP[g.kind] && <button className="ibtn" aria-label="Invite someone" onClick={() => share(`Join ${g.name} on Verse`, inviteLink(gid))}><Link2 size={20} /></button>}
      <button className="ibtn" aria-label={`Leave ${g.name}`} onClick={leave}><LogOut size={20} /></button>
    </>} />
    <p className="row-sub">{others.length ? `With ${others.map((m) => g.names[m]).join(', ')}` : 'Just you so far. Tap the link icon to invite someone.'}{g.teens.length ? '. Teen group: parents can see who\'s here, not what\'s said.' : ''}</p>
    <div className="chat-log" role="log" aria-live="polite" aria-label="Messages">
      {shown.length === 0 && <p className="empty">Nothing yet. Start with what you're reading, or ask how they're really doing.</p>}
      {shown.map((m) => <div key={m.id} className={`bubble ${m.from === uid ? 'mine' : ''}`}>
        {m.from !== uid && <b className="bubble-from">{g.names[m.from] ?? 'Former member'}</b>}
        {m.hidden ? <p className="removed">Removed by a moderator.</p> : <>
          {m.ref && <span className="chip2 gold"><BookOpen size={12} aria-hidden="true" />{m.ref}</span>}
          <p>{m.text}</p>
        </>}
        <span className="bubble-meta"><time dateTime={new Date(m.at).toISOString()}>{new Date(m.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time>
          {!m.hidden && <button className="ibtn sm" aria-label="Message options" onClick={() => setMenu(m)}><MoreHorizontal size={16} /></button>}</span>
      </div>)}
      <div ref={end} />
    </div>
    <SanctionNote s={sanction} />
    {!muted && <form className="composer" onSubmit={post}>
      {addRef && <div className="composer-ref"><BookOpen size={14} aria-hidden="true" /><input aria-label="Passage" placeholder="Romans 8" maxLength={40} value={ref} onChange={(e) => setRef(e.target.value)} />
        <button type="button" className="ibtn sm" aria-label="Remove passage" onClick={() => { setAddRef(false); setRef(''); }}><X size={14} /></button></div>}
      {problem && <p className="row-sub warn" role="alert">{problem}</p>}
      <div className="composer-row">
        {!addRef && <button type="button" className="ibtn" aria-label="Add a passage" onClick={() => setAddRef(true)}><BookOpen size={20} /></button>}
        <textarea aria-label="Message" rows={1} maxLength={1000} placeholder="Message" value={text} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }} />
        <button className="ibtn send" aria-label="Send" disabled={!text.trim() || !!problem}><Send size={20} /></button>
      </div>
    </form>}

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
