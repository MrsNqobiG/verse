import { themeFor } from '../lib/theme';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useEffect, useRef, useState } from 'react';
import { Icon, Logo } from './Icons';
import { setDwell, stopSpeaking } from '../lib/a11y';
import { announceVoice, startVoice, stopVoice, TROUBLE, voiceActive } from '../lib/hearing';
import { usePersist } from '../lib/store';
import { getSoundPrefs, play, setSoundPrefs } from '../lib/sound';
import { installSoundWiring } from '../lib/soundWiring';
import { notify, Toaster } from '../ui/kit';
import PodBar from './PodBar';
import { onQuiet } from '../lib/quiet';
import { Mic } from 'lucide-react';

const TABS = [['/today', 'Today', 'home'], ['/bible', 'Bible', 'book'], ['/study', 'Study', 'open'], ['/content', 'Content', 'content'], ['/connect', 'Connect', 'people']] as const;

function Tabs() {
  return <>{TABS.map(([to, label, ic]) => (
    <NavLink key={to} to={to} className="tab" aria-label={label}><Icon n={ic} /><span>{label}</span></NavLink>
  ))}</>;
}

/** Phone: floating 5-tab capsule. Laptop/desktop (>=1024px): left rail with the persistent accessibility quick-toggle. */
export default function Shell() {
  const go = useNavigate();
  const { pathname } = useLocation();
  const [prefs, setPrefs] = usePersist('a11y', { dwell: false, big: false, theme: 'auto' as 'auto' | 'dark' | 'light' | 'sepia' });
  const [voiceOn, setVoiceOn] = useState(voiceActive);
  const [sound, setSound] = useState(getSoundPrefs);
  const firstPath = useRef(true);

  useEffect(() => installSoundWiring(), []);
  useEffect(() => { const on = (e: Event) => setSoundPrefs({ ...getSoundPrefs(), on: (e as CustomEvent).detail }); window.addEventListener('verse-voice-sound', on); return () => window.removeEventListener('verse-voice-sound', on); }, []);
  useEffect(() => { const on = (e: Event) => setSound((e as CustomEvent).detail); window.addEventListener('verse-sound-prefs', on); return () => window.removeEventListener('verse-sound-prefs', on); }, []);
  // Soft transition on every page change after the first.
  useEffect(() => { if (firstPath.current) { firstPath.current = false; return; } play('nav'); }, [pathname]);

  useEffect(() => { setDwell(prefs.dwell); }, [prefs.dwell]);
  useEffect(() => { document.documentElement.dataset.big = String(prefs.big); }, [prefs.big]);
  // Bible reader is Cloudlight by default (mockup set-1/03); user theme overrides everywhere.
  useEffect(() => {
    const t = themeFor(prefs.theme, pathname);
    document.documentElement.dataset.theme = t === 'dark' ? '' : t;
  }, [prefs.theme, pathname]);
  useEffect(() => { document.getElementById('main')?.focus({ preventScroll: true }); window.scrollTo(0, 0); }, [pathname]);

  useEffect(() => { const on = (e: Event) => setVoiceOn((e as CustomEvent<boolean>).detail); window.addEventListener('verse-voice-state', on); return () => window.removeEventListener('verse-voice-state', on); }, []);
  // Leaving for a screen without the Voice button switches the microphone off: it is never on with nothing to show it.
  // The microphone would hear a podcast and take it for commands, so it goes off, and we say so (MED-030).
  useEffect(() => onQuiet('microphone', (who) => { if (who === 'podcast' && voiceActive()) { stopVoice(); notify('Voice control is off so it doesn’t hear the podcast. Turn it on again when you’re done.'); } }), []);
  useEffect(() => () => stopVoice(), []);
  const toggleVoice = () => {
    if (voiceActive()) { stopVoice(); return; }
    if (!startVoice({ go, onState: announceVoice, onTrouble: (t) => notify(TROUBLE[t]), stopTalking: stopSpeaking })) notify('Voice control needs a browser with speech recognition (Chrome, Edge, Safari). The mobile app uses the phone\'s own.');
  };
  const themes = ['auto', 'dark', 'light', 'sepia'] as const;
  return (
    <div className="app">
      <a className="skip" href="#main">Skip to content</a>
      <aside className="rail" aria-label="Main">
        <div>
          <div className="row"><Logo size={26} color="currentColor" /></div>
          <nav className="tabs"><Tabs /></nav>
        </div>
        <div>
          <div className="qa-title">ACCESSIBILITY</div>
          <div className="qa">
            <button aria-pressed={voiceOn} onClick={toggleVoice}>Voice</button>
            <button aria-pressed={prefs.dwell} onClick={() => setPrefs({ ...prefs, dwell: !prefs.dwell })}>Dwell</button>
            <button onClick={() => setPrefs({ ...prefs, theme: themes[(themes.indexOf(prefs.theme) + 1) % 4] })}>Theme · {prefs.theme}</button>
            <button aria-pressed={prefs.big} onClick={() => setPrefs({ ...prefs, big: !prefs.big })}>Aa</button>
            <button aria-pressed={sound.on} data-sound="none" onClick={() => { const on = !sound.on; setSoundPrefs({ ...sound, on }); if (on) play('toggleOn'); }}>Sounds</button>
          </div>
          <label className="qa-vol">Sound volume
            <input type="range" min={0} max={100} step={5} value={Math.round(sound.volume * 100)} disabled={!sound.on}
              onChange={(e) => setSoundPrefs({ ...sound, volume: Number(e.target.value) / 100 })} onPointerUp={() => play('tap')} onKeyUp={() => play('tap')} />
          </label>
        </div>
      </aside>
      <main id="main" tabIndex={-1} style={{ flex: 1, minWidth: 0, outline: 'none' }}><Outlet /></main>
      {/* Phones have no Voice button in view, so a live microphone always says so here, with the way to stop it. */}
      {voiceOn && <button className="mic-on" onClick={stopVoice}><Mic size={18} aria-hidden="true" />Listening. Tap to stop</button>}
      <div className="dock-fade" aria-hidden="true" />
      <nav className="dock" aria-label="Main"><Tabs /></nav>
      <PodBar />
      <Toaster />
    </div>
  );
}
