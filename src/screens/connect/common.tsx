// Shared pieces for Global Connect: who may read and post, where you say you are, and reporting (SAFE-001).
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { EyeOff, Flag, Globe, Trash2, Users } from 'lucide-react';
import { usePersist } from '../../lib/store';
import { useAccount } from '../../lib/useAccount';
import { leaveFor } from '../../lib/wayBack';
import { cloudConfigured } from '../../lib/cloud';
import { CONSENT_DEFAULTS, NOT_KEPT, logConsent, type Consents } from '../../lib/privacy';
import { REPORT_REASONS, URGENT_REASONS, ageOn, mySanction, blocks } from '../../lib/chat';
import { MIN_AGE, createMember, getMember, type Member } from '../../lib/connect/member';
import { reportPost } from '../../lib/connect/cloud';
import { countriesByName } from '../../lib/connect/countries';
import { NO_PLACE, type Place } from '../../lib/connect/wall';
import { Sheet, notify, tap } from '../../ui/kit';
import { QUIET } from '../../lib/usage/send';
import { unsaved } from '../../lib/pending';
import { NO_RELEASE, type Release } from '../../lib/arena/discreet';

export const OFFLINE = 'That didn\'t go through. Check your connection and try again.';

/** Where I say I am, kept on this device. Discreet mode (DISC-001) blanks it everywhere and sends no country. */
export type MyPlace = Place & { discreet: boolean };
export function usePlace() {
  const [p, setP] = usePersist<MyPlace>('connect-place', { ...NO_PLACE, discreet: false });
  const shared: Place = p.discreet ? NO_PLACE : { cc: p.cc, region: p.region, city: p.city, church: p.church };
  return [p, setP, shared] as const;
}

export type Community =
  | { state: 'off' | 'loading' | 'sign-in' | 'consent' }
  | { state: 'ready'; uid: string; profile: Member | null; canPost: boolean; adult: boolean; paused: boolean; setProfile: (p: Member) => void };

/** Reading needs sign-in and the Prayer Wall consent (off by default, POPIA s.11). Posting needs 13 or older; partner and church listings need 18. */
export function useCommunity(): Community {
  const user = useAccount();
  const [consents] = usePersist<Consents>('consents', CONSENT_DEFAULTS);
  const [profile, setProfile] = useState<Member | null | undefined>(undefined);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (!user || !consents.community) return;
    let live = true;
    getMember(user.uid).then((p) => live && setProfile(p)).catch(() => live && setProfile(null));
    mySanction(user.uid).then((s) => live && setPaused(blocks(s))).catch(() => {}); // the rules refuse a paused poster anyway, and say so on send
    return () => { live = false; };
  }, [user, consents.community]);
  if (!cloudConfigured()) return { state: 'off' };
  if (user === undefined) return { state: 'loading' };
  if (!user) return { state: 'sign-in' };
  if (!consents.community) return { state: 'consent' };
  if (profile === undefined) return { state: 'loading' };
  return { state: 'ready', uid: user.uid, profile, canPost: !!profile && ageOn(profile) >= MIN_AGE && !paused, adult: !!profile?.adult && !paused, paused, setProfile };
}

/** What to show until the person can read. */
export function CommunityGate({ c, what }: { c: Community; what: string }) {
  const go = useNavigate();
  const [consents, setConsents] = usePersist<Consents>('consents', CONSENT_DEFAULTS);
  if (c.state === 'ready') return null;
  if (c.state === 'loading') return <p className="hint" role="status">Loading…</p>;
  if (c.state === 'off') return <p className="hint">{what} needs the online part of Verse, which isn't switched on in this build yet.</p>;
  // Signing in needs one line. What is stored, and the way out of it, is spelled out where the person actually says yes (POPIA s.11).
  if (c.state === 'sign-in') return <div className="join">
    <h2>Sign in to use {what}</h2>
    <p>It keeps the space safe for everyone in it. What you share is up to you.</p>
    <button className="btn-sunset block" onClick={() => { leaveFor(location.pathname + location.search); go('/you#account'); }}>Sign in</button>
  </div>;
  return <div className="join">
    <h2>Before you join in</h2>
    <ul>
      <li><EyeOff size={20} aria-hidden="true" />Requests are anonymous unless you choose to show your first name.</li>
      <li><Globe size={20} aria-hidden="true" />People see how many prayed and from which countries. Never who.</li>
      <li><Trash2 size={20} aria-hidden="true" />Posts are stored in Johannesburg. You can delete yours any time.</li>
      <li><Users size={20} aria-hidden="true" />Posting is for 13 and up. Reading is for everyone signed in.</li>
    </ul>
    <button className="btn-sunset block" onClick={() => { tap(); if (!logConsent('community', true)) { notify(NOT_KEPT); return; } setConsents({ ...consents, community: true }); }}>Turn on {what}</button>
    <p className="fine">You can switch it off again in You, under privacy. Community spaces are used at your own risk, as the Terms explain.</p>
  </div>;
}

/** Asked once: birth month and year stay private and only check the person is 13 or older (decision 20 Dec 2026). */
export function AgeSetup({ uid, onDone }: { uid: string; onDone: (p: Member) => void }) {
  const [name, setName] = useState(''); const [bm, setBm] = useState(0); const [by, setBy] = useState(''); const [busy, setBusy] = useState(false);
  const year = Number(by);
  const valid = name.trim() && bm && year > 1900 && year <= new Date().getFullYear();
  const young = valid ? ageOn({ by: year, bm }) < MIN_AGE : false;
  const save = async () => {
    if (!valid || young) return;
    if (!window.confirm(`Born ${new Date(2000, bm - 1).toLocaleString(undefined, { month: 'long' })} ${year}? You can't change this yourself later.`)) return;
    setBusy(true);
    const p = { by: year, bm, name: name.trim() };
    try { onDone(await createMember(uid, p)); } catch { notify(OFFLINE); setBusy(false); }
  };
  return <form className="glass set-card stack" onSubmit={(e) => { e.preventDefault(); save(); }}>
    <p className="hint">Before you post: two quick things, asked once. Your birth month and year stay private and only check you're 13 or older.</p>
    <label><span className="field-label">First name, shown only when you choose</span><input className="field2" value={name} maxLength={40} autoComplete="given-name" onChange={(e) => setName(e.target.value)} /></label>
    <fieldset><legend className="field-label">Birth month and year</legend><div className="book-range">
      <select className="field2" aria-label="Birth month" value={bm} onChange={(e) => setBm(Number(e.target.value))}><option value={0}>Month</option>
        {Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{new Date(2000, i).toLocaleString(undefined, { month: 'long' })}</option>)}</select>
      <input className="field2" aria-label="Birth year" inputMode="numeric" placeholder="Year" maxLength={4} value={by} onChange={(e) => setBy(e.target.value.replace(/\D/g, ''))} />
    </div></fieldset>
    {young && <p className="note-card" role="status">Posting opens at 13. Until then you can still read and pray for people. Nothing has been saved.</p>}
    <button className="btn-sunset block" disabled={!valid || busy || young}>Continue</button>
  </form>;
}

/** Where you are: your country for the wall and the prayer count, your region for when Needs opens. All optional, all self-described. */
export function PlaceSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [p, setP] = usePlace();
  const [list] = useState(countriesByName);
  const uid = useAccount()?.uid ?? '', [, setReleased] = usePersist<Release>('arena-release', NO_RELEASE), [, setQuiet] = usePersist(QUIET, false);
  // Turning it off here is what lets this person's player card go. A setting that is only missing never does (DISC-001).
  const discreet = (on: boolean) => {
    setQuiet(on); setP({ ...p, discreet: on }); setReleased(on ? NO_RELEASE : { uid });
    if (on && unsaved.has('connect-place')) notify('Discreet mode is on until you close the app. Your phone is out of space, so free some up and switch it on again.');
  };
  return <Sheet open={open} onClose={onClose} title="Where you are">
    <div className="stack">
      <p className="hint">Only what you type here, never your GPS. Your country tags your requests and adds to the count when you pray. Your region only shows how close Needs is to opening near you.</p>
      <label className="toggle-row"><input type="checkbox" checked={p.discreet} onChange={(e) => discreet(e.target.checked)} />
        <span>Discreet mode. <span className="row-sub">For places where following Jesus is dangerous. Nothing about where you are is shown or sent.</span></span></label>
      <fieldset disabled={p.discreet} className="stack">
        <label><span className="field-label">Country</span><select className="field2" value={p.cc} onChange={(e) => setP({ ...p, cc: e.target.value })}>
          <option value="">Not saying</option>{list.map((c) => <option key={c.cc} value={c.cc}>{c.name}</option>)}</select></label>
        <label><span className="field-label">Province, state or region</span><input className="field2" maxLength={60} value={p.region} onChange={(e) => setP({ ...p, region: e.target.value })} /></label>
      </fieldset>
      <button className="btn-sunset block" onClick={onClose}>Done</button>
    </div>
  </Sheet>;
}

/** Report anything on the wall or in Verse Drop (SAFE-001). The rules check the quote is the real post. */
export function ReportSheet({ target, uid, onClose }: { target: { path: string; text: string } | null; uid: string; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const send = async (reason: string) => {
    if (!target || busy) return;
    setBusy(true);
    try { await reportPost(uid, target.path, target.text, reason, URGENT_REASONS.includes(reason)); notify('Reported. A moderator will look at it, and they never see who sent it to the person.'); onClose(); }
    catch { notify(OFFLINE); } finally { setBusy(false); }
  };
  return <Sheet open={!!target} onClose={onClose} title="Report this" icon={Flag}>
    <div className="stack">
      <p className="hint">What's wrong with it? Someone on the Verse team will check.</p>
      {REPORT_REASONS.map((r) => <button key={r} className="btn-ghost block" disabled={busy} onClick={() => send(r)}>{r}</button>)}
      <p className="row-sub">If someone is in danger right now, call your local emergency number.</p>
    </div>
  </Sheet>;
}

export const ago = (t: number) => {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return 'just now'; if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60); if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24); return d === 1 ? 'yesterday' : d < 30 ? `${d} days ago` : new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
};
