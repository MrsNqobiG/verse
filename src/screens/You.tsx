import { useEffect, useRef, useState } from 'react';
import { Avatar } from '../components/Avatar';
import { VibeShelf } from '../components/VibeShelf';
import { Link, useNavigate } from 'react-router-dom';
import { SubHeader } from '../components/TopActions';
import { usePersist } from '../lib/store';
import { onQuiet, quiet } from '../lib/quiet';
import { getSoundPrefs, play, setSoundPrefs } from '../lib/sound';
import { afterSignOut } from '../lib/sync';
import { cloudConfigured, deleteCloudAccount, googleSignIn, sendEmailLink, signOutCloud } from '../lib/cloud';
import { useAccount } from '../lib/useAccount';
import { wayBack } from '../lib/wayBack';
import { lastSynced } from '../lib/sync';
import { QUIET, USAGE_URL, shares, standing } from '../lib/usage/send';
import { peek, unsaved } from '../lib/pending';
import { CONSENT_COPY, CONSENT_DEFAULTS, NOT_KEPT, type Consents, eraseData, exportData, logConsent, storedSummary } from '../lib/privacy';
import { unfinished } from '../lib/study/leavingNotes';
import { Images } from 'lucide-react';
import { Fold, notify } from '../ui/kit';
import { Tip } from '../ui/Tip';
import { prepareNatural } from '../lib/naturalVoice';
import { stopSpeaking } from '../lib/a11y';
import { announceVoice, canHear, startVoice, stopVoice, TROUBLE, voiceActive } from '../lib/hearing';
import { NARRATORS } from '../lib/bible';
import { SKY_MOTIONS, type SkyMotion } from '../ui/sky/Sky';

type A11y = { dwell: boolean; big: boolean; theme: 'auto' | 'dark' | 'light' | 'sepia' };
const THEMES: [A11y['theme'], string][] = [['auto', 'Automatic'], ['dark', 'Twilight'], ['light', 'Cloudlight'], ['sepia', 'Parchment']];

function Toggle({ label, hint, tip, on, set, disabled }: { label: string; hint?: string; tip?: string; on: boolean; set: (v: boolean) => void; disabled?: boolean }) {
  return <div className="set-row">
    <div><div className="set-label">{label}{tip && <> <Tip about={label} text={tip} /></>}</div>{hint && <div className="set-hint">{hint}</div>}</div>
    <button role="switch" className="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => set(!on)}><span /></button>
  </div>;
}

/** You: profile, how Verse looks and sounds, and the privacy centre (POPIA access, consent, deletion). */
export default function You() {
  const go = useNavigate();
  const [name, setName] = usePersist('name', '');
  const [voiceOn, setVoiceOn] = useState(voiceActive());
  useEffect(() => { const on = (e: Event) => setVoiceOn((e as CustomEvent<boolean>).detail); window.addEventListener('verse-voice-state', on); return () => window.removeEventListener('verse-voice-state', on); }, []);
  const toggleVoice = (on: boolean) => { if (!on) stopVoice(); else if (!startVoice({ go, onState: announceVoice, onTrouble: (t) => notify(TROUBLE[t]), stopTalking: stopSpeaking })) notify('Voice control needs speech recognition. Try Chrome, Edge or Safari.'); };
  const [a11y, setA11y] = usePersist<A11y>('a11y', { dwell: false, big: false, theme: 'auto' });
  const [sky, setSky] = usePersist<SkyMotion>('sky', 'full');
  const [consents, setConsents] = usePersist<Consents>('consents', CONSENT_DEFAULTS), [, setQuiet] = usePersist(QUIET, false);
  const [sound, setSound] = useState(getSoundPrefs);
  const [confirm, setConfirm] = useState(false);
  const sum = storedSummary();
  // Reading voice: the natural voice runs on the phone. It's a one-time download, then it works offline.
  const [natural, setNatural] = usePersist('voice-natural', false);
  const [ready] = usePersist('voice-ready', false);
  const [dl, setDl] = useState<number | null>(null);
  const [narrator, setNarrator] = usePersist<string>('narrator', 'souer');
  const [human, setHuman] = usePersist('voice-human', false);
  const sample = useRef<HTMLAudioElement | null>(null);
  const hear = (n: string) => { quiet('reading'); setNarrator(n); sample.current?.pause(); const a = new Audio(`https://audio.bible.helloao.org/api/BSB/PSA/23/audio/${n}.mp3`); sample.current = a; a.play().catch(() => {}); setTimeout(() => a.pause(), 14000); };
  useEffect(() => () => sample.current?.pause(), []);
  useEffect(() => onQuiet('reading', () => sample.current?.pause()), []);
  const turnOnNatural = async (on: boolean) => {
    if (!on) { setNatural(false); return; }
    setNatural(true);
    if (ready) return;
    setDl(0);
    const ok = await prepareNatural((p) => setDl(p));
    setDl(null);
    if (ok) { notify('Natural voice is ready. It works offline now.'); play('achievement'); }
    else { setNatural(false); notify("The natural voice didn't download. Check your connection and try again."); }
  };
  const user = useAccount();
  // Someone sent here to sign in lands on the sign-in part, and goes back to where they were once it works.
  useEffect(() => {
    if (user === null) { if (location.hash === '#account') document.getElementById('h-account')?.scrollIntoView({ block: 'start' }); }
    else if (user) { const to = wayBack(); if (to) go(to, { replace: true }); }
  }, [user]);
  const [staff, setStaff] = useState(false);
  useEffect(() => { if (user) import('../lib/moderation').then((m) => m.roleOf(user.uid)).then((r) => setStaff(!!r)); else setStaff(false); }, [user]);
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState('');
  const [busy, setBusy] = useState(false);
  const [synced, setSynced] = useState(lastSynced);
  useEffect(() => {
    const onSync = () => setSynced(lastSynced());
    window.addEventListener('verse-sync', onSync);
    return () => { window.removeEventListener('verse-sync', onSync); };
  }, []);
  const attempt = async (fn: () => Promise<void>, fail: string) => {
    setBusy(true);
    try { await fn(); } catch (e) { const code = (e as { code?: string }).code ?? ''; if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') notify(fail); }
    finally { setBusy(false); }
  };
  const sendLink = (e: React.FormEvent) => {
    e.preventDefault();
    const addr = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr)) { notify('That email looks a little off. Check for a typo?'); return; }
    attempt(async () => { await sendEmailLink(addr); setSent(addr); }, 'The link could not be sent. Check your connection and try again.');
  };

  const setConsent = async (k: keyof Consents, v: boolean) => {
    if (k === 'chat' && v && !user) { notify('Sign in first, then partner chat is one tap away.'); return; }
    if (k === 'sync' && v && !user) { notify('Sign in first, then backup is one tap away.'); return; }
    if (k === 'reminders' && v && 'Notification' in window && Notification.permission !== 'granted') {
      const p = await Notification.requestPermission();
      if (p !== 'granted') { notify('Notifications are blocked for Verse in your browser settings, so reminders cannot show.'); return; }
    }
    if (!logConsent(k, v) && v) { notify(NOT_KEPT); return; } // written down first (LEG-002); turning something off always works
    const now = { ...consents, ...standing(), [k]: v };
    if (v && (k === 'usage' || k === 'crashReports') && !peek('connect-place', { discreet: false }).discreet) setQuiet(false); // a new yes on this phone
    setConsents(now);
    if (!v && unsaved.has('consents')) notify('Off for now. Your phone is out of space, so this may be on again next time you open the app. Free up some space, then switch it off again.');
  };
  const download = async () => {
    let text = exportData(user?.uid), partly = false;
    if (user) { // whether or not partner chat is on: switching it off doesn't delete what's already there (LEG-005)
      try { const chat = await (await import('../lib/chat')).exportChat(user.uid); partly = chat.parties.some((x) => 'missing' in x); const j = JSON.parse(text); j.chat = chat; text = JSON.stringify(j, null, 2); }
      catch { notify('Your chat data could not be fetched, so this file has only what is on this phone.'); }
    }
    if (user) {
      try { const arena = await (await import('../lib/arena/cloud')).exportArena(user.uid); if (arena) { const j = JSON.parse(text); j.arena = arena; text = JSON.stringify(j, null, 2); } }
      catch { notify('Your Arena data could not be fetched, so this file leaves it out.'); }
    }
    if (user && consents.community) {
      try { const connect = await (await import('../lib/connect/member')).exportConnect(user.uid); const j = JSON.parse(text); j.connect = connect; text = JSON.stringify(j, null, 2); }
      catch { notify('Your Prayer Wall data could not be fetched, so this file leaves it out.'); }
    }
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `verse-my-data-${new Date().toISOString().slice(0, 10)}.json` });
    a.click(); URL.revokeObjectURL(url); notify(partly ? 'Your data is downloading, but we couldn\'t get at every party. The file says which.' : 'Your data is downloading. All yours, as it should be.');
  };
  const erase = async () => {
    stopVoice();
    if (user) {
      try { await deleteCloudAccount(); }
      catch (e) {
        setConfirm(false);
        const { code, started } = e as { code?: string; started?: boolean };
        notify(started ? `We couldn't finish deleting your account, and some of it may already be gone. ${code === 'auth/requires-recent-login' ? 'Sign out, sign in again,' : 'Check your connection'} and tap delete again to finish.`
          : code === 'auth/requires-recent-login'
          ? 'For your safety, sign out and sign in again, then delete. Nothing was deleted.'
          : 'Your online backup could not be deleted. Check your connection and try again. Nothing was deleted.');
        return;
      }
    }
    eraseData(true, user?.uid); window.dispatchEvent(new CustomEvent('verse-store', { detail: '*' })); go('/welcome'); };
  const sounds = (s: typeof sound) => { setSound(s); setSoundPrefs(s); };

  return <div className="page px bg-twilight" style={{ minHeight: '100dvh' }}><div className="page-inner you">
    <SubHeader title="You" />

    <Link className="btn block help-link" to="/help">Get help now</Link>
    {staff && <button className="btn block staff-link" onClick={() => go('/admin')}>Open the moderation console</button>}
    <section className="glass set-card" aria-labelledby="h-profile">
      <h2 id="h-profile" className="set-title">Profile</h2>
      <div className="set-row">
        <Avatar size={64} />
        <label style={{ flex: 1 }}><span className="set-label">What do your friends call you?</span>
          <input className="field" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} autoComplete="given-name" /></label>
      </div>
    </section>

    <section className="glass set-card" aria-labelledby="h-look">
      <h2 id="h-look" className="set-title">Look and feel</h2>
      <div className="set-row col"><div className="set-label">Theme</div>
        <div className="seg" role="radiogroup" aria-label="Theme">{THEMES.map(([t, l]) =>
          <button key={t} role="radio" aria-checked={a11y.theme === t} onClick={() => setA11y({ ...a11y, theme: t })}>{l}</button>)}</div></div>
      <div className="set-row col"><div className="set-label">The sky <Tip about="the sky" text="The galaxies fade and drift, and the Earth turns. Still stops all of that." /></div>
        <div className="seg" role="radiogroup" aria-label="Sky motion">{SKY_MOTIONS.map(([m, l]) =>
          <button key={m} role="radio" aria-checked={(sky === 'full') === (m === 'full')} onClick={() => setSky(m)}>{l}</button>)}</div></div>
      <Toggle label="Larger text" tip="Makes reading text bigger across the app." on={a11y.big} set={(big) => setA11y({ ...a11y, big })} />
      <Toggle label="Voice control" hint={canHear() ? 'Say “open Bible”, “go to Study” or “sounds off”. Listens only while this is on. Your browser turns speech into text and may do that online.' : 'Needs speech recognition, which this browser doesn’t have. Try Chrome, Edge or Safari.'} on={voiceOn} set={toggleVoice} disabled={!canHear()} />
      <Toggle label="Dwell to click" tip="Rest the pointer on a button to press it. Helps if tapping is hard." on={a11y.dwell} set={(dwell) => setA11y({ ...a11y, dwell })} />
      <Toggle label="Sounds" tip="Soft sounds when you tap, and a reward when you finish something." on={sound.on} set={(on) => { sounds({ ...sound, on }); if (on) play('toggleOn'); }} />
      <Toggle label="Heart voice" hint={dl !== null ? `Downloading, ${Math.round(dl * 100)}%. Keep Verse open.` : ready ? 'One voice for everything in Verse. Runs on your phone and works offline.' : 'One voice for everything in Verse. Runs on your phone. One-time download of about 90 MB, best on Wi-Fi.'} on={(natural && ready) || dl !== null} set={turnOnNatural} disabled={dl !== null} />
      {dl !== null && <div className="dl-bar" role="progressbar" aria-label="Natural voice download" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(dl * 100)}><i style={{ transform: `scaleX(${dl})` }} /></div>}
      <Toggle label="Human narrators for the Bible" tip="Real people reading the KJV and BSB instead of Heart. Their voices sound different from the rest of Verse." on={human} set={setHuman} />
      {human && <div className="set-row col"><div className="set-label">Bible narrator</div>
        <div className="seg" role="radiogroup" aria-label="Bible narrator">{NARRATORS.map(([id, nm]) =>
          <button key={id} role="radio" aria-checked={narrator === id} onClick={() => hear(id)}>{nm.split(' ')[0]}</button>)}</div>
        <div className="set-hint">{NARRATORS.find(([id]) => id === narrator)?.[2]}. Real people reading, for the Berean Standard Bible. Tap a name to hear Psalm 23.</div></div>}
      <label className="set-row col"><span className="set-label">Sound volume</span>
        <input type="range" min={0} max={100} step={5} value={Math.round(sound.volume * 100)} disabled={!sound.on}
          onChange={(e) => sounds({ ...sound, volume: Number(e.target.value) / 100 })} onPointerUp={() => play('tap')} /></label>
    </section>

    {cloudConfigured() && <section className="glass set-card" aria-labelledby="h-account">
      <h2 id="h-account" className="set-title">Account</h2>
      {user === undefined ? <p className="set-hint">Checking…</p>
        : user ? <>
          <div className="set-row"><div><div className="set-label">Signed in</div><div className="set-hint">{user.email}</div></div>
            <button className="btn-ghost" disabled={busy} onClick={() => attempt(async () => { await signOutCloud(); afterSignOut(); }, 'Could not sign out. Try again.')}>Sign out</button></div>
          {consents.sync && <p className="set-hint" role="status">{synced ? `Backed up ${new Date(synced).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}.` : 'Backing up…'}</p>}
        </>
        : sent ? <p className="set-hint" role="status">We sent a sign-in link to {sent}. Open it on this device to finish. <button className="link-btn" onClick={() => setSent('')}>Use a different email</button></p>
        : <>
          <p className="set-hint">Totally optional. Sign in to back up your highlights, notes and plans and pick up on any device. Verse works fully without an account, no strings attached.</p>
          <form className="set-row col" onSubmit={sendLink}>
            <label><span className="set-label">Email</span>
              <input className="field" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
            <div className="set-actions"><button className="btn-ghost" type="submit" disabled={busy}>Email me a sign-in link</button>
              <button className="btn-ghost" type="button" disabled={busy} onClick={() => attempt(googleSignIn, 'Google sign-in did not work. Try again, or use the email link.')}>Continue with Google</button></div>
          </form>
        </>}
    </section>}

    <VibeShelf />

    <section className="glass set-card" aria-labelledby="h-privacy">
      <h2 id="h-privacy" className="set-title">Privacy</h2>
      <p className="set-hint" style={{ marginBottom: 8 }}>Everything Verse keeps is on this device: {sum.personal} saved settings and notes, and {sum.chapters} Bible chapters for offline reading (about {sum.kb} KB).{user && consents.sync ? ' A private copy of your settings and notes is backed up in Johannesburg.' : ''} You decide what else happens.</p>
      {(Object.keys(CONSENT_COPY) as (keyof Consents)[]).filter((k) => USAGE_URL || (k !== 'usage' && k !== 'crashReports')).map((k) => // no switch for something that can't send yet
        <Toggle key={k} label={CONSENT_COPY[k][0]} hint={CONSENT_COPY[k][1]} on={k === 'usage' || k === 'crashReports' ? shares(k) : consents[k]} set={(v) => setConsent(k, v)} disabled={(k === 'sync' || k === 'chat' || k === 'community') && !user && !consents[k]} />)}
      <div className="set-actions">
        <button className="btn-ghost" onClick={download}>Download my data</button>
        <button className="btn-ghost danger" onClick={() => setConfirm(true)}>Delete everything</button>
      </div>
      {confirm && <div className="confirm" role="alertdialog" aria-labelledby="del-t" aria-describedby="del-d">
        <h3 id="del-t">Delete everything Verse keeps?</h3>
        <p id="del-d">Your name, highlights, notes, prayers and settings will be erased from this device{user ? ', and your online backup and account will be deleted' : ''}. This can't be undone.</p>
        {user && <p>What you shared in Study together goes too, with other people's comments on it. A comment that's added in the very last moments may stay stored, but it won't show in the group's feed.</p>}
        {user && <p>If something you wrote was reported, our team keeps a copy with the report.</p>}{/* SAFE-002, LEG-005. LEGAL_REVIEW: how long */}
        {unfinished().some((x) => x.uid !== user?.uid) && <p>One small note stays on this phone: a reminder to finish deleting what {user ? 'someone else' : 'someone'} shared in a group they left. It has no names in it, and it goes once that's done.</p>}
        <div className="set-actions"><button className="btn-ghost danger" onClick={erase}>Yes, delete it all</button><button className="btn-ghost" onClick={() => setConfirm(false)}>Keep my data</button></div>
      </div>}
    </section>

    <section className="glass set-card" aria-labelledby="h-about">
      <h2 id="h-about" className="set-title">About</h2>
      <p className="set-hint">Verse is a non-profit Christian app. Bible text is public domain or openly licensed, served by the Free Use Bible API.</p>
      <div className="set-actions"><button className="btn-ghost" onClick={() => go('/sources')}>Where everything comes from</button></div>
      <p className="set-hint">Questions about your information: the information officer contact will be listed here before launch.</p>
      <Fold icon={Images} title="Picture credits">
        <p className="set-hint">The turning Earth uses day and night maps by Solar System Scope (CC BY 4.0), based on NASA imagery, recoloured and combined. Country positions and coastlines are from Natural Earth. Earth at night is a NASA Earth Observatory image by Robert Simmon, using Suomi NPP VIIRS data from Chris Elvidge (NOAA National Geophysical Data Center). The galaxies are recoloured from photographs by NASA/JPL-Caltech/ESA/Harvard-Smithsonian CfA (Messier 81), NASA, ESA and the Hubble Heritage Team, STScI/AURA (NGC 1300; Messier 83; Messier 106, with R. Gendler and G. Bacon) and NASA/STScI/AURA (the Sombrero). The exploded stars are the Crab Nebula by NASA/ESA/JPL/Arizona State University and Cassiopeia A by NASA/JPL-Caltech/STScI/CXC/SAO, recoloured. The Milky Way is NASA's Deep Star Maps 2020 (NASA/Goddard Space Flight Center Scientific Visualization Studio, with Gaia DR2 by ESA/Gaia/DPAC), recoloured. Star positions are from the XHIP catalogue and constellation figures from the IAU, both through d3-celestial, copyright 2015 Olaf Frohn (<a href="/licences/d3-celestial.txt">BSD licence</a>). Planet positions follow NASA JPL's orbital elements.</p>
      </Fold>
    </section>
  </div></div>;
}
