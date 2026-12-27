import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Ban, Check, Clock, Copy, Eye, EyeOff, Flag, History, PauseCircle, RotateCcw, ShieldAlert, Trash2, UserCog, Users } from 'lucide-react';
import { clock, readPin } from '../lib/content/party';
import { useAccount } from '../lib/useAccount';
import { cloudConfigured } from '../lib/cloud';
import type { Message, Sanction } from '../lib/chat';
import { isReported,
  byDue, closeCaseIfDone, context, countAbout, more, QUEUE, openCase, sanctionOf, dueText, groupFor, listStaff, recentAudit, roleOf, sanction, setHidden, setRole, setStatus, shielded, watchReports,
  type AuditEntry, type Report, type Role, type Staff,
} from '../lib/moderation';
import { Head, Seg, notify, tap, TitleBar } from '../ui/kit';
import StaffConnect from './connect/StaffConnect';
import StaffContent from './content/StaffContent';
import StaffUsage from './StaffUsage';

// Moderation console (ADM-001; SAFE-002 queue with targets; SAFE-005 sanctions; SAFE-006 shielding). Web, staff only.
// Roles and the audit trail are enforced by firestore.rules; this screen only hides what a role can't do anyway.
const FAILED = 'That didn\'t go through. You may not have permission, or the connection dropped.';
/** What a message pointed to: a verse, or the video a pinned moment offered (MED-060). A pin's words come from the sender's app, so go by this.
 *  Only a real pin is a video: anyone can point an ordinary message at something shaped like one. */
function PointsTo({ of, kind }: { of?: string; kind?: string }) {
  const at = kind === 'pin' ? readPin(of) : null;
  return at ? <a className="points-to" href={`https://www.youtube.com/watch?v=${at.id}&t=${at.s}s`} target="_blank" rel="noreferrer">Open the video it points to, at {clock(at.s)}</a> : of ? <p className="row-sub">Points to: {of}</p> : null;
}
const when = (t: number) => t ? new Date(t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '';

export default function Admin() {
  const user = useAccount();
  const go = useNavigate();
  const [role, setRoleState] = useState<Role | null | undefined>(undefined);
  useEffect(() => { if (user) roleOf(user.uid).then(setRoleState); else if (user === null) setRoleState(null); }, [user]);

  const bar = <TitleBar title="Moderation" lead={<button className="ibtn" aria-label="Back" onClick={() => go('/you')}><ArrowLeft size={20} /></button>} />;
  if (!cloudConfigured()) return <div className="scr"><div className="scr-in">{bar}<p className="hint">The online part of Verse isn't switched on in this build.</p></div></div>;
  if (user === undefined || (user && role === undefined)) return <div className="scr"><div className="scr-in">{bar}<p className="hint" role="status">Loading…</p></div></div>;
  if (!user || !role) return <div className="scr"><div className="scr-in">{bar}
    <p className="hint">This is where the Verse team handles reports. {user ? 'Your account isn\'t on the team.' : 'Sign in first.'}</p>
    {user && <div className="note-card stack"><b>Joining the team?</b><p className="row-sub">Send this ID to a Verse admin. It isn't secret, but it's only useful to them.</p>
      <code className="uid">{user.uid}</code>
      <button className="btn" onClick={() => navigator.clipboard.writeText(user.uid).then(() => notify('Copied.'))}><Copy size={16} />Copy my ID</button></div>}
  </div></div>;
  return <Console uid={user.uid} role={role} />;
}

type Tab = 'urgent' | 'normal' | 'escalated' | 'closed';

function Console({ uid, role }: { uid: string; role: Role }) {
  const [params, setParams] = useSearchParams();
  const go = useNavigate();
  const [reports, setReports] = useState<Report[] | null>(null);
  const [tab, setTab] = useState<Tab>('urgent');
  const [view, setView] = useState<'queue' | 'connect' | 'content' | 'staff' | 'audit' | 'usage'>('queue');
  const [, tick] = useState(0);
  const [slow, setSlow] = useState(false);
  useEffect(() => { const t = setTimeout(() => setSlow(true), 6000); return () => clearTimeout(t); }, []);
  useEffect(() => { let off: (() => void) | undefined; watchReports(uid, setReports, () => notify(FAILED)).then((f) => { off = f; }).catch(() => notify(FAILED)); return () => off?.(); }, []);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 60_000); return () => clearInterval(t); }, []);

  const lists = useMemo(() => {
    const r = reports ?? [];
    return {
      urgent: r.filter((x) => x.status === 'open' && x.priority === 'urgent').sort(byDue),
      normal: r.filter((x) => x.status === 'open' && x.priority === 'normal').sort(byDue),
      escalated: r.filter((x) => x.status === 'escalated').sort(byDue),
      closed: r.filter((x) => x.status === 'closed').sort((a, b) => (b.handledAt ?? 0) - (a.handledAt ?? 0)).slice(0, 50),
    };
  }, [reports]);
  const over = more(reports ?? []), n = (x: Report[], full: boolean) => reports ? `${x.length}${full ? '+' : ''}` : '…'; // never "0" before we know
  const open = params.get('r') ? reports?.find((r) => r.id === params.get('r')) : null;
  if (open) return <Detail uid={uid} role={role} key={open.id} r={open} back={() => setParams({})} />;

  return <div className="scr"><div className="scr-in">
    <TitleBar title="Moderation" lead={<button className="ibtn" aria-label="Back" onClick={() => go('/you')}><ArrowLeft size={20} /></button>} />
    <Seg label="Section" value={view} onChange={setView} options={[{ id: 'queue', label: 'Chat' }, { id: 'connect', label: 'Connect' }, { id: 'content', label: 'Content' }, ...(role === 'super' ? [{ id: 'staff' as const, label: 'Team' }, { id: 'audit' as const, label: 'Log' }, { id: 'usage' as const, label: 'Usage' }] : [])]} />
    {view === 'connect' ? <StaffConnect uid={uid} role={role} /> : view === 'content' ? <StaffContent uid={uid} /> : view === 'staff' ? <StaffPanel uid={uid} /> : view === 'audit' ? <AuditPanel /> : view === 'usage' ? <StaffUsage /> : <>
      <p className="hint">Targets: urgent within an hour, everything else within a day. Urgent covers sexual content, grooming signs, violence and self-harm.</p>
      <Seg label="Queue" value={tab} onChange={setTab} options={[
        { id: 'urgent', label: `Urgent ${n(lists.urgent, over.urgent)}` }, { id: 'normal', label: `Normal ${n(lists.normal, over.normal)}` },
        { id: 'escalated', label: `Up ${n(lists.escalated, over.urgent || over.normal)}` }, { id: 'closed', label: 'Done' }]} />
      {(over.urgent || over.normal) && tab !== 'closed' && <p className="note-card">There may be more than shown here. The {QUEUE} that have waited longest come first, and the rest show up as you handle them.</p>}
      {reports === null ? <p className={slow ? 'note-card' : 'hint'} role="status">{slow ? 'We can\'t reach the reports yet, so there may be some waiting. Check your connection. They\'ll show here once we get through.' : 'Loading…'}</p>
        : lists[tab].length === 0 ? <p className="empty">{tab === 'closed' ? 'Nothing handled yet.' : 'Nothing waiting here.'}</p>
        : <div className="group">{lists[tab].map((r) => {
          const due = dueText(r);
          return <button key={r.id} className="row plan-row" onClick={() => { tap(); setParams({ r: r.id }); }}>
            <span className={`ic ${r.priority === 'urgent' ? 'gold' : 'violet'}`} aria-hidden="true">{r.priority === 'urgent' ? <ShieldAlert size={20} /> : <Flag size={20} />}</span>
            <span className="row-label">{r.reason}<small className="row-sub">
              {r.status === 'closed' ? `${r.outcome ?? 'Closed'} · ${when(r.handledAt ?? 0)}` : <><span className={due.late ? 'late' : ''}>{due.text}</span> · filed {when(r.at)}</>}
            </small></span>
          </button>;
        })}</div>}
    </>}
  </div></div>;
}

function Detail({ uid, role, r, back }: { uid: string; role: Role; r: Report; back: () => void }) {
  const [group, setGroup] = useState<Awaited<ReturnType<typeof groupFor>>>(null);
  const [msgs, setMsgs] = useState<Message[] | null>(null);
  const [show, setShow] = useState(!shielded(r.reason));
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [current, setCurrent] = useState<Sanction | null | undefined>(undefined);
  const [others, setOthers] = useState(0);
  const loadContext = () => context(r.gid, r.coll, r.mid).then(setMsgs).catch(async () => {
    // Older reports have no open case yet; a live report lets a moderator open one (audited).
    if (r.status === 'closed') return setMsgs([]);
    try { await openCase(uid, r); setMsgs(await context(r.gid, r.coll, r.mid)); } catch { setMsgs([]); }
  });
  const loadSanction = () => sanctionOf(r.about).then(setCurrent).catch(() => setCurrent(null));
  useEffect(() => { groupFor(r.gid).then(setGroup).catch(() => setGroup(null)); loadContext(); loadSanction(); countAbout(r.about).then((n) => setOthers(n - 1)).catch(() => {}); }, [r.gid]);
  const active = !!current && (current.kind === 'ban' || (current.kind === 'suspend' && (current.until ?? 0) > Date.now()));
  const name = (u: string) => group?.names[u] ?? 'Someone who left';
  const reported = msgs?.find((m) => isReported(r, m));
  const due = dueText(r);

  const run = async (label: string, f: () => Promise<void>, close?: string) => {
    if (busy) return;
    if (!window.confirm(`${label}?`)) return;
    setBusy(true);
    try {
      await f();
      if (close) {
        await setStatus(uid, r, 'closed', close, note || undefined);
        await closeCaseIfDone(uid, r.gid);
      }
      notify(`Done: ${label.toLowerCase()}.`);
      if (close) back(); else { loadContext(); loadSanction(); }
    } catch { notify(FAILED); } finally { setBusy(false); }
  };
  const done = r.status === 'closed';

  return <div className="scr"><div className="scr-in">
    <TitleBar title={r.reason} lead={<button className="ibtn" aria-label="Back to the queue" onClick={back}><ArrowLeft size={20} /></button>} />
    <p className="row-sub">{r.priority === 'urgent' ? 'Urgent' : 'Normal'} · filed {when(r.at)} · {done ? `${r.outcome} ${when(r.handledAt ?? 0)}` : <span className={due.late ? 'late' : ''}>{due.text}</span>}</p>
    {r.reason === 'Self-harm worry' && <p className="note-card"><AlertTriangle size={16} aria-hidden="true" />If someone may be in danger right now, escalate at once and tell a super admin directly. Don't wait for the queue.</p>}

    <div className="stack">
      <Head icon={Flag} title={r.coll ? 'Reported in Study together' : 'Reported message'} />
      <div className="evidence">
        <b>{name(r.about)}</b>
        {show ? <><p>{r.text}</p><PointsTo of={r.ref} kind={r.kind} />{/* only what was filed: the message there now may not be the one reported */}</> : <button className="btn-ghost" onClick={() => setShow(true)}><Eye size={16} />Show the message</button>}
        {reported?.hidden && <p className="row-sub">Removed from the group. This copy is kept with the report.</p>}
        {!reported && msgs && msgs.length > 0 && <p className="row-sub">The sender has since deleted it. This copy was checked when the report was filed.</p>}
      </div>
      <p className="row-sub">In {group ? `${group.name} (${group.kind}${group.church ? `, ${group.church}` : ''}, ${group.memberIds.length} people)` : 'a group that no longer exists'}.
        {others ? ` ${others} other report${others > 1 ? 's' : ''} about this person.` : ''}</p>
      {current && current.kind !== 'lifted' && <p className="note-card"><Ban size={16} aria-hidden="true" />{current.kind === 'ban' ? 'Already banned.'
        : current.kind === 'suspend' ? ((current.until ?? 0) > Date.now() ? `Suspended until ${when(current.until ?? 0)}.` : 'An earlier suspension has ended.') : 'Warned before.'} {current.reason}</p>}

      <Head icon={History} title="Conversation around it" info="Visible only while this group has an open report. Closing the last report ends your access." />
      {msgs === null ? <p className="hint" role="status">Loading…</p> : msgs.length === 0 ? <p className="hint">No messages can be shown.</p> :
        <ol className="evidence-log">{msgs.map((m) => <li key={m.id} className={`${m === reported ? 'hit' : ''} ${m.from === r.about ? 'same' : ''}`}>
          <b>{name(m.from)}</b> <time>{when(m.at)}</time>{m.hidden && <em> · removed</em>}
          <p>{m.hidden ? '(removed)' : show || m.id !== r.mid ? m.text : '(hidden until you choose to look)'}</p>
          {!m.hidden && (show || m.id !== r.mid) && <PointsTo of={m.ref} kind={m.kind} />}
        </li>)}</ol>}

      {r.about === uid && <p className="note-card"><AlertTriangle size={16} aria-hidden="true" />This report is about you, so another moderator has to handle it.</p>}
      {!done && r.about !== uid && <>
        <label><span className="field-label">Note for the team log (optional; the person never sees it)</span><textarea className="field2 note" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} /></label>
        <Head icon={UserCog} title="Act" />
        <div className="act-grid">
          {reported?.hidden
            ? <button className="btn" disabled={busy} onClick={() => run('Restore the message', () => setHidden(uid, r, false, note))}><RotateCcw size={16} />Restore</button>
            : <button className="btn" disabled={busy || !reported} onClick={() => run('Remove the message', () => setHidden(uid, r, true, note), 'Removed')}><Trash2 size={16} />Remove</button>}
          {!active && <button className="btn" disabled={busy} onClick={() => run(`Warn ${name(r.about)}`, () => sanction(uid, r, 'warn', note), 'Warned')}><Flag size={16} />Warn</button>}
          {current?.kind !== 'ban' && <button className="btn" disabled={busy} onClick={() => run(`Pause ${name(r.about)}'s chat for 7 days`, () => sanction(uid, r, 'suspend', note, 7), 'Suspended 7 days')}><PauseCircle size={16} />Suspend 7 days</button>}
          {current?.kind !== 'ban' && <button className="btn danger" disabled={busy} onClick={() => run(`Ban ${name(r.about)} from chat`, () => sanction(uid, r, 'ban', note), 'Banned')}><Ban size={16} />Ban</button>}
          {active && <button className="btn" disabled={busy} onClick={() => run(`Lift ${name(r.about)}'s ${current?.kind === 'ban' ? 'ban' : 'suspension'}`, () => sanction(uid, r, 'lifted', note))}><RotateCcw size={16} />Lift</button>}
          {r.status !== 'escalated' && <button className="btn" disabled={busy} onClick={() => run('Escalate to a super admin', () => setStatus(uid, r, 'escalated', 'Escalated', note || undefined).then(back))}><ShieldAlert size={16} />Escalate</button>}
          <button className="btn-ghost" disabled={busy} onClick={() => run('Close with no action', async () => undefined, 'No action')}><Check size={16} />No action</button>
        </div>
        {role !== 'super' && r.status === 'escalated' && <p className="row-sub">Escalated. A super admin will pick this up, but you can still act if it can't wait.</p>}
      </>}
      {done && <button className="btn" disabled={busy} onClick={() => run('Reopen this report', async () => { await setStatus(uid, r, 'open', 'Reopened', note || undefined); await openCase(uid, { ...r, status: 'open' }); })}><RotateCcw size={16} />Reopen</button>}
    </div>
  </div></div>;
}

function StaffPanel({ uid }: { uid: string }) {
  const [staff, setStaff] = useState<Staff[] | null>(null);
  const [who, setWho] = useState('');
  const [name, setName] = useState('');
  const [role, setR] = useState<Role>('moderator');
  const load = () => listStaff().then(setStaff).catch(() => setStaff([]));
  useEffect(() => { load(); }, []);
  const save = async (target: string, r: Staff['role'], n: string) => {
    if (target === uid) { notify('You can\'t change your own role. Ask another super admin.'); return; }
    if (!window.confirm(r === 'removed' ? `Take ${n} off the team?` : `Make ${n} a ${r === 'super' ? 'super admin' : 'moderator'}?`)) return;
    try { await setRole(uid, target, r, n); notify('Saved.'); setWho(''); setName(''); load(); } catch { notify(FAILED); }
  };
  return <div className="stack">
    <Head icon={Users} title="The team" info="Super admins manage the team and read the log. Moderators handle reports." />
    {staff === null ? <p className="hint" role="status">Loading…</p> : <div className="group">{staff.filter((s) => s.role !== 'removed').map((s) =>
      <div key={s.uid} className="row plan-row">
        <span className="row-label">{s.name}{s.uid === uid ? ' (you)' : ''}<small className="row-sub">{s.role === 'super' ? 'Super admin' : 'Moderator'}</small></span>
        {s.uid !== uid && <button className="btn-ghost danger" onClick={() => save(s.uid, 'removed', s.name)}>Remove</button>}
      </div>)}</div>}
    <form className="stack" onSubmit={(e) => { e.preventDefault(); if (who.trim() && name.trim()) save(who.trim(), role, name.trim()); }}>
      <p className="row-sub">To add someone, ask them to open this page signed in. It shows them an ID to send you.</p>
      <label><span className="field-label">Their ID</span><input className="field2" value={who} onChange={(e) => setWho(e.target.value)} autoComplete="off" spellCheck={false} /></label>
      <label><span className="field-label">Name</span><input className="field2" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} /></label>
      <Seg label="Role" value={role} onChange={setR} options={[{ id: 'moderator', label: 'Moderator' }, { id: 'super', label: 'Super admin' }]} />
      <button className="btn-sunset block" disabled={!who.trim() || !name.trim()}>Add to the team</button>
    </form>
  </div>;
}

function AuditPanel() {
  const [log, setLog] = useState<AuditEntry[] | null>(null);
  const [staff, setStaff] = useState<Staff[]>([]);
  useEffect(() => { recentAudit().then(setLog).catch(() => setLog([])); listStaff().then(setStaff).catch(() => undefined); }, []);
  const who = (u: string) => staff.find((s) => s.uid === u)?.name ?? u.slice(0, 6);
  return <div className="stack">
    <Head icon={Clock} title="Every staff action" info="Written in the same step as the action itself, and nobody can edit or delete it." />
    {log === null ? <p className="hint" role="status">Loading…</p> : log.length === 0 ? <p className="empty">Nothing yet.</p> :
      <ol className="evidence-log">{log.map((a) => <li key={a.id}><b>{who(a.by)}</b> {a.action} <time>{when(a.at)}</time>{a.note && <p>{a.note}</p>}</li>)}</ol>}
    <p className="row-sub"><EyeOff size={14} aria-hidden="true" /> Showing the latest 100.</p>
  </div>;
}
