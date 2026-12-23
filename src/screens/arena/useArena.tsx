// Who may play online: signed in, 13 or older, with a player card (GAM-001, decision 22 Dec 2026).
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Dices } from 'lucide-react';
import { cloudConfigured } from '../../lib/cloud';
import { useAccount } from '../../lib/useAccount';
import { ageOn } from '../../lib/chat';
import { MIN_AGE, getMember, type Member } from '../../lib/connect/member';
import { countriesByName } from '../../lib/connect/countries';
import { createCard, getCard, saveCard, type Card } from '../../lib/arena/cloud';
import { flag, handleName, newHandle } from '../../lib/arena/names';
import { AgeSetup, OFFLINE, usePlace } from '../connect/common';
import { notify, tap } from '../../ui/kit';

export type Arena =
  | { state: 'off' | 'loading' | 'sign-in' | 'young'; uid?: undefined }
  | { state: 'failed'; retry: () => void }
  | { state: 'age'; uid: string; setMember: (m: Member) => void }
  | { state: 'join'; uid: string; setCard: (c: Card) => void }
  | { state: 'ready'; uid: string; card: Card; setCard: (c: Card) => void };

export function useArena(): Arena {
  const user = useAccount();
  const [member, setMember] = useState<Member | null>(null);
  const [card, setCard] = useState<Card | null>(null);
  const [load, setLoad] = useState<'busy' | 'done' | 'failed'>('busy');
  const [tries, setTries] = useState(0);
  const uid = user?.uid;
  useEffect(() => {
    if (!uid) return;
    let live = true; setLoad('busy');
    Promise.all([getMember(uid), getCard(uid)]).then(([m, c]) => { if (live) { setMember(m); setCard(c); setLoad('done'); } }).catch(() => live && setLoad('failed'));
    return () => { live = false; };
  }, [uid, tries]);
  const retry = useCallback(() => setTries((n) => n + 1), []);
  if (!cloudConfigured()) return { state: 'off' };
  if (user === undefined) return { state: 'loading' };
  if (!uid) return { state: 'sign-in' };
  if (load !== 'done') return load === 'busy' ? { state: 'loading' } : { state: 'failed', retry };
  if (card) return { state: 'ready', uid, card, setCard };
  if (!member) return { state: 'age', uid, setMember };
  if (ageOn(member) < MIN_AGE) return { state: 'young' };
  return { state: 'join', uid, setCard };
}

/** What stands between this person and playing online. The computer never needs any of it. */
export function ArenaGate({ a, what }: { a: Arena; what: string }) {
  const go = useNavigate();
  if (a.state === 'ready') return null;
  if (a.state === 'loading') return <p className="hint" role="status">Loading…</p>;
  if (a.state === 'off') return <p className="hint">{what} needs the online part of the app, which isn't switched on in this build yet. The computer is always up for a game.</p>;
  if (a.state === 'failed') return <div className="glass ar-card" role="alert"><p>We couldn't reach the Arena. Check your signal, then try again.</p><button className="btn-ghost block" onClick={a.retry}>Try again</button></div>;
  if (a.state === 'young') return <p className="hint">Playing online opens at 13. The computer will play you at any age.</p>;
  if (a.state === 'sign-in') return <div className="glass ar-card"><p>{what} needs an account, so your points have somewhere to live.</p><button className="btn-sunset block" onClick={() => go('/you')}>Sign in</button></div>;
  if (a.state === 'age') return <AgeSetup uid={a.uid} onDone={a.setMember} />;
  return a.state === 'join' ? <Join uid={a.uid} onDone={a.setCard} /> : null;
}

/** The leaderboard is on unless you switch it off (the user's decision). So this screen says exactly what that shows. */
function Join({ uid, onDone }: { uid: string; onDone: (c: Card) => void }) {
  const [place, setPlace] = usePlace();
  const [h, setH] = useState(newHandle);
  const [board, setBoard] = useState(true);
  const [study, setStudy] = useState(true);
  const [busy, setBusy] = useState(false);
  const [list] = useState(countriesByName);
  const cc = place.discreet ? '' : place.cc;
  const join = async () => {
    setBusy(true);
    try { onDone(await createCard(uid, cc, h, board, study, place.discreet)); tap(12); } catch { notify(OFFLINE); setBusy(false); }
  };
  return <section className="glass ar-card" aria-labelledby="ar-join">
    <h2 id="ar-join" className="ar-h">Pick your arena name</h2>
    <p className="ar-name"><span aria-hidden="true">{flag(cc)}</span><b aria-live="polite">{handleName(h)}</b>
      <button className="ibtn" aria-label="Roll another name" onClick={() => { tap(); setH(newHandle()); }}><Dices size={22} /></button></p>
    <p className="row-sub">This is all anyone sees. Never your real name, your age or your email. Nobody can message you here.</p>
    <label><span className="field-label">Playing for</span><select className="field2" value={cc} disabled={place.discreet} onChange={(e) => setPlace({ ...place, cc: e.target.value })}>
      <option value="">Not saying</option>{list.map((c) => <option key={c.cc} value={c.cc}>{c.name}</option>)}</select></label>
    {place.discreet && <p className="row-sub">Discreet mode is on, so no country is shown or sent.</p>}
    <label className="toggle-row"><input type="checkbox" checked={board} onChange={(e) => setBoard(e.target.checked)} />
      <span>Put me on the leaderboard <span className="row-sub">Your arena name, country and game points, seen by other signed-in people. Untick to play without it.</span></span></label>
    <label className="toggle-row"><input type="checkbox" checked={study} onChange={(e) => setStudy(e.target.checked)} />
      <span>Count my focus minutes for my country <span className="row-sub">Only your country's total is ever shown. Your own minutes stay yours.</span></span></label>
    <button className="btn-sunset block" disabled={busy} onClick={join}>{busy ? 'Setting you up…' : 'Enter the Arena'}</button>
    <p className="row-sub">Change any of this later under your player card. Points and badges only, nothing to win or buy.</p>
  </section>;
}

/** My player card settings: name, country, boards. */
export function CardSettings({ uid, card, onChange }: { uid: string; card: Card; onChange: (c: Card) => void }) {
  const [place, setPlace] = usePlace();
  const [busy, setBusy] = useState(false);
  const [list] = useState(countriesByName);
  const save = async (change: Partial<Omit<Card, 'pid'>>, done: string) => {
    if (busy) return false;
    setBusy(true);
    let kept = false;
    try { onChange(await saveCard(uid, card, change, (c) => { kept = true; onChange(c); })); notify(done); return true; }
    catch { notify(kept ? "Saved, but the boards still show the old version. We'll finish the job when you're back online." : OFFLINE); return kept; }
    finally { setBusy(false); }
  };
  // Asks the server first: discreet mode may have come on, on another phone, since this card was loaded. Only a yes to the
  // question sends `hide: false`; without it the rules refuse the country (DISC-001).
  const pickCountry = async (cc: string) => {
    let change: Partial<Omit<Card, 'pid'>> = { cc };
    if (cc) {
      setBusy(true);
      const now = await getCard(uid).catch(() => null); setBusy(false);
      if (!now) { notify(OFFLINE); return; }
      if (now.hide) {
        if (!window.confirm('Discreet mode is on, on one of your phones. Show your country in the Arena anyway?')) { onChange(now); return; }
        change = { cc, hide: false };
      }
    }
    if (await save(change, 'Country changed. Points you already earned stay with your old country.')) setPlace((p) => ({ ...p, cc }));
  };
  return <div className="stack">
    <button className="btn-ghost block" disabled={busy} onClick={() => { const h = newHandle(); save(h, `You're ${handleName(h)} now.`); }}><Dices size={18} aria-hidden="true" /> Roll a new name</button>
    <label><span className="field-label">Playing for</span><select className="field2" value={card.cc} disabled={busy || place.discreet} onChange={(e) => { void pickCountry(e.target.value); }}>
      <option value="">Not saying</option>{list.map((c) => <option key={c.cc} value={c.cc}>{c.name}</option>)}</select></label>
    <label className="toggle-row"><input type="checkbox" checked={card.board} disabled={busy} onChange={(e) => {
      const on = e.target.checked;
      if (!on && !window.confirm('Leave the leaderboard? Your points come off every board, and they start from nothing if you come back.')) return;
      save({ board: on }, on ? "You're on the leaderboard." : "You're off the leaderboard, and your rows are gone.");
    }} /><span>Put me on the leaderboard</span></label>
    <label className="toggle-row"><input type="checkbox" checked={card.study} disabled={busy} onChange={(e) => save({ study: e.target.checked }, e.target.checked ? 'Your focus minutes count for your country.' : 'Your focus minutes stay out of it.')} /><span>Count my focus minutes for my country</span></label>
  </div>;
}
