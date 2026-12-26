import { useEffect, useState } from 'react';
import { BadgeCheck, Building2, EyeOff, Flag, Handshake, SlidersHorizontal } from 'lucide-react';
import { Head, Seg, notify } from '../../ui/kit';
import { countryName } from '../../lib/connect/countries';
import { KIND_LABEL, listOrgs, needsMin, spotCheck, type Church, type Org } from '../../lib/connect/network';
import { QUEUE } from '../../lib/moderation';
import { applications, CHANGED, churchesToCheck, decide, postReports, recordCheck, setNeedsMin, setOrgStatus, settleReport, verifyChurch, type AppRow, type PostReport } from '../../lib/connect/staff';

// Connect work for staff (ADM-007, ADM-008, SAFE-002): post reports, partner applications and spot-checks,
// church listings. Every action is audited by the rules.
const FAILED = 'That didn\'t go through. You may not have permission, or the connection dropped.';
const when = (t?: number) => t ? new Date(t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '';
const failedTo = (e: unknown) => notify((e as Error)?.message === CHANGED ? 'This changed since you opened it, so nothing was saved. Read it again first.' : FAILED);
/** Never "nothing waiting" when it couldn't look: someone may be waiting for an answer. */
const CantLoad = ({ what, again }: { what: string; again: () => void }) => <div className="note-card" role="status"><p>We couldn't load the {what}, so there may be some waiting. Check your connection, then try again.</p><button className="btn quiet" onClick={again}>Try again</button></div>;
const More = () => <p className="note-card">There may be more than shown here. The ones that have waited longest come first, and the rest show up as you handle them.</p>;
const ask = (q: string) => window.prompt(q) ?? null;

export default function StaffConnect({ uid, role }: { uid: string; role: 'super' | 'moderator' }) {
  const [tab, setTab] = useState<'posts' | 'partners' | 'churches'>('posts');
  return <>
    <Seg label="Connect queue" value={tab} onChange={setTab} options={[{ id: 'posts', label: 'Posts' }, { id: 'partners', label: 'Partners' }, { id: 'churches', label: 'Churches' }]} />
    {tab === 'posts' ? <Posts uid={uid} /> : tab === 'partners' ? <Partners uid={uid} role={role} /> : <Churches uid={uid} />}
  </>;
}

function Posts({ uid }: { uid: string }) {
  const [list, setList] = useState<PostReport[] | null>(null);
  const [show, setShow] = useState<string[]>([]);
  const [failed, setFailed] = useState(false);
  const load = () => { setFailed(false); return postReports().then(setList).catch(() => setFailed(true)); };
  useEffect(() => { load(); }, []);
  const act = async (r: PostReport, hide: boolean) => {
    const note = ask(hide ? 'Hide this post. Note for the log (optional):' : 'Keep it up. Note for the log (optional):'); if (note === null) return;
    try { await settleReport(uid, r, hide, note || undefined); notify(hide ? 'Hidden and closed.' : 'Kept and closed.'); load(); } catch { notify(FAILED); }
  };
  if (failed) return <CantLoad what="reports" again={() => void load()} />;
  if (list === null) return <p className="hint" role="status">Loading…</p>;
  const open = list.filter((r) => r.status === 'open').sort((a, b) => (a.priority === b.priority ? a.at - b.at : a.priority === 'urgent' ? -1 : 1));
  return <>
    <p className="hint">Reports on the Prayer Wall and Verse Drop. Same targets as chat: urgent within an hour, the rest within a day.</p>
    {(['urgent', 'normal'] as const).some((p) => open.filter((r) => r.priority === p).length >= QUEUE) && <More />}
    {open.length === 0 ? <p className="empty">Nothing waiting here.</p> : open.map((r) => <div key={r.id} className="listing">
      <b>{r.priority === 'urgent' ? <Flag size={14} aria-hidden="true" /> : null} {r.reason}</b>
      <p className="meta-line">{r.path.startsWith('wall') ? 'Prayer Wall' : 'Verse Drop'} · filed {when(r.at)}</p>
      {r.reason !== 'Something sexual' || show.includes(r.id) ? <p>{r.text}</p> : <button className="btn-ghost" onClick={() => setShow([...show, r.id])}>Show the post</button>}
      <div className="set-actions"><button className="btn-ghost danger" style={{ marginTop: 0 }} onClick={() => act(r, true)}><EyeOff size={16} aria-hidden="true" />Hide</button><button className="btn-ghost" onClick={() => act(r, false)}>Keep</button></div>
    </div>)}
  </>;
}

function Partners({ uid, role }: { uid: string; role: 'super' | 'moderator' }) {
  const [apps, setApps] = useState<AppRow[] | null>(null);
  const [orgs, setOrgs] = useState<Org[]>([]);
  const [min, setMin] = useState<number | null>(null);
  const [last, setLast] = useState('');
  const [failed, setFailed] = useState(false);
  const load = () => { setFailed(false); Promise.all([applications(), listOrgs()]).then(([a, o]) => { setApps(a); setOrgs(o); }).catch(() => setFailed(true)); needsMin().then(setMin).catch(() => notify(FAILED)); };
  useEffect(() => { load(); }, []);
  const decideOn = async (a: AppRow, status: 'approved' | 'declined' | 'more') => {
    const reason = ask(status === 'approved' ? 'Approve. Note for the log (optional):' : status === 'declined' ? 'Decline. Reason the organisation will see:' : 'What more do you need from them?');
    if (reason === null || (status !== 'approved' && !reason.trim())) return;
    try { await decide(uid, a, status, reason); notify('Done.'); load(); } catch (e) { failedTo(e); if ((e as Error)?.message === CHANGED) load(); }
  };
  const check = async () => {
    const o = spotCheck(orgs, last); if (!o) return notify('No active partners to check yet.');
    setLast(o.uid);
    const note = ask(`Spot-check: ${o.name} (${countryName(o.cc)}). What did you check, and what did you find?`); if (!note?.trim()) return;
    try { await recordCheck(uid, o, note); notify('Spot-check logged.'); load(); } catch { notify(FAILED); }
  };
  const toggle = async (o: Org) => {
    const note = ask(o.status === 'active' ? `Suspend ${o.name}? Why (kept in the log):` : `Reinstate ${o.name}? Why:`); if (!note?.trim()) return;
    try { await setOrgStatus(uid, o, o.status === 'active' ? 'suspended' : 'active', note); notify('Done.'); load(); } catch { notify(FAILED); }
  };
  const threshold = async () => {
    const v = Number(ask(`Verified partners needed before Needs opens in a region (now ${min}):`)); if (!Number.isInteger(v) || v < 1 || v > 50) return;
    try { await setNeedsMin(uid, v); setMin(v); notify('Saved.'); } catch { notify(FAILED); }
  };
  if (failed) return <CantLoad what="applications" again={load} />;
  if (apps === null) return <p className="hint" role="status">Loading…</p>;
  const over = (['pending', 'more'] as const).some((s) => apps.filter((a) => a.status === s).length >= QUEUE);
  return <>
    <Head icon={Handshake} title={`Applications · ${apps.length}${over ? '+' : ''}`} />
    {over && <More />}
    {apps.length === 0 ? <p className="empty">No applications waiting.</p> : apps.map((a) => <div key={a.uid} className="listing">
      <b>{a.name}</b> <span className="meta-line">{KIND_LABEL[a.kind]}{a.founding ? ' · Founding Partner' : ''}{a.status === 'more' ? ' · waiting on them' : ''}</span>
      <p className="meta-line">{[a.city, a.region, countryName(a.cc)].filter(Boolean).join(', ')} · sent {when(a.at)}</p>
      <p className="set-hint">Registration: {a.regNo || 'none given'}{a.pbo ? ` · PBO ${a.pbo}` : ''} · {a.email}{a.website ? ` · ${a.website}` : ''}</p>
      <p className="set-hint">References: {a.refs}</p>
      <div className="set-actions"><button className="btn-sunset" onClick={() => decideOn(a, 'approved')}><BadgeCheck size={16} aria-hidden="true" />Approve</button><button className="btn-ghost" onClick={() => decideOn(a, 'more')}>Ask for more</button><button className="btn-ghost danger" style={{ marginTop: 0 }} onClick={() => decideOn(a, 'declined')}>Decline</button></div>
    </div>)}
    <Head icon={BadgeCheck} title={`Verified Partners · ${orgs.filter((o) => o.status === 'active').length}`} action={{ label: 'Random spot-check', onClick: check }} />
    {orgs.map((o) => <div key={o.uid} className="listing">
      <b>{o.name}</b> <span className="meta-line">{o.status === 'active' ? 'Active' : 'Suspended'}{o.checked ? ` · last checked ${when(o.checked)}` : ' · never spot-checked'}</span>
      <div className="set-actions"><button className={o.status === 'active' ? 'btn-ghost danger' : 'btn-ghost'} style={{ marginTop: 0 }} onClick={() => toggle(o)}>{o.status === 'active' ? 'Suspend' : 'Reinstate'}</button></div>
    </div>)}
    {role === 'super' && <button className="btn-ghost block" style={{ minHeight: 48 }} onClick={threshold}><SlidersHorizontal size={16} aria-hidden="true" />Needs opens at {min ?? '…'} verified partners per region. Change it</button>}
  </>;
}

function Churches({ uid }: { uid: string }) {
  const [list, setList] = useState<Church[] | null>(null);
  const [failed, setFailed] = useState(false);
  const load = () => { setFailed(false); churchesToCheck().then(setList).catch(() => setFailed(true)); };
  useEffect(() => { load(); }, []);
  const verify = async (c: Church) => {
    const note = ask(`List ${c.name}? What did you check (kept in the log):`); if (!note?.trim()) return;
    try { await verifyChurch(uid, c, true, note); notify('Listed.'); load(); } catch (e) { failedTo(e); if ((e as Error)?.message === CHANGED) load(); }
  };
  if (failed) return <CantLoad what="listings" again={load} />;
  if (list === null) return <p className="hint" role="status">Loading…</p>;
  return <>
    <Head icon={Building2} title={`Listings to check · ${list.length}${list.length >= QUEUE ? '+' : ''}`} />
    {list.length >= QUEUE && <More />}
    <p className="hint">Check the church is real and the person runs it (a call to the number on its own website works). Listed means claimed and checked, never endorsed.</p>
    {list.length === 0 ? <p className="empty">Nothing waiting here.</p> : list.map((c) => <div key={c.id} className="listing">
      <b>{c.name}</b> <span className="meta-line">{c.denom}</span>
      <p className="meta-line">{c.address} · {[c.city, countryName(c.cc)].filter(Boolean).join(', ')}</p>
      <p className="set-hint">{c.times}{c.stream ? ` · ${c.stream}` : ''}</p>
      <div className="set-actions"><button className="btn-sunset" onClick={() => verify(c)}><BadgeCheck size={16} aria-hidden="true" />List it</button></div>
    </div>)}
  </>;
}
