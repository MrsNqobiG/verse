import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { BarChart3 } from 'lucide-react';
import { usePersist } from '../lib/store';
import { dayKey } from '../lib/games/lots';
import { CONSENT_COPY, CONSENT_DEFAULTS, logConsent, type Consents } from '../lib/privacy';
import { USAGE_URL, count, flush, mayCount } from '../lib/usage/send';
import { crashOf, screenOf } from '../lib/usage/events';
import { Sheet } from '../ui/kit';

/** Counts screens, finished games, failed actions and crashes for people who said yes, and asks once (ARC-012, LEG-002). */
export default function UsageBoot() {
  const { pathname } = useLocation();
  const [consents, setConsents] = usePersist<Consents>('consents', CONSENT_DEFAULTS);
  const [asked, setAsked] = usePersist('usage-asked', false);
  const [days, setDays] = usePersist<string[]>('usage-days', []);
  const [last, setLast] = usePersist('usage-visit', ''); // the last day a visit was counted
  const [open, setOpen] = useState(false);
  const [crash, setCrash] = useState(false); // its own yes, never ticked for them (LEG-002)
  const here = useRef(pathname); here.current = pathname;
  const today = dayKey();

  // One visit a day at most, worked out here so nothing has to identify the phone.
  useEffect(() => {
    if (USAGE_URL && days.at(-1) !== today) setDays([...days, today].slice(-2));
  }, [today]);
  // Runs again the moment someone says yes, so that day counts too. "new" is the first visit this phone ever shared.
  useEffect(() => {
    if (!mayCount('visit') || last === today) return;
    count('visit', last ? 'back' : 'new');
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    if (nav?.domContentLoadedEventEnd) count('load', 'open', Math.min(120_000, Math.round(nav.domContentLoadedEventEnd)));
    setLast(today);
  }, [today, consents.usage]);
  useEffect(() => { count('view', screenOf(pathname)); }, [pathname]);
  useEffect(() => {
    const game = () => { const id = new URLSearchParams(location.search).get('game'); if (id) count('game', id); };
    const note = (e: Event) => { if (/Check your connection/.test(String((e as CustomEvent).detail))) count('fail', screenOf(here.current)); };
    const error = (e: ErrorEvent) => count('crash', crashOf(e.error)), reject = (e: PromiseRejectionEvent) => count('crash', crashOf(e.reason));
    const hide = () => { if (document.visibilityState === 'hidden') flush(); };
    window.addEventListener('verse-game-done', game); window.addEventListener('verse-note', note); window.addEventListener('error', error); window.addEventListener('unhandledrejection', reject); document.addEventListener('visibilitychange', hide);
    return () => { window.removeEventListener('verse-game-done', game); window.removeEventListener('verse-note', note); window.removeEventListener('error', error); window.removeEventListener('unhandledrejection', reject); document.removeEventListener('visibilitychange', hide); };
  }, []);
  // Asked on the second day, on Today, when they know what they're saying yes to. Never again after an answer.
  useEffect(() => {
    if (!USAGE_URL || asked || days.length < 2 || pathname !== '/today') return;
    const t = setTimeout(() => setOpen(true), 4000);
    return () => clearTimeout(t);
  }, [asked, days.length, pathname]);
  const answer = (yes: boolean) => {
    setAsked(true); setOpen(false);
    setConsents({ ...consents, usage: yes, crashReports: (yes && crash) || consents.crashReports });
    logConsent('usage', yes); if (yes && crash) logConsent('crashReports', true);
    if (yes) { count('view', screenOf(pathname)); }
  };
  return <Sheet open={open} onClose={() => { setOpen(false); setAsked(true); }} title="Help us fix things faster?" icon={BarChart3}>
    <div className="stack">
      <p>{CONSENT_COPY.usage[1]}</p>
      <label className="us-also"><input type="checkbox" checked={crash} onChange={(e) => setCrash(e.target.checked)} /><span>Also tell us when the app breaks: the kind of error and which line of our code tripped.</span></label>
      <div className="res-acts"><button className="btn-ghost" onClick={() => answer(false)}>No thanks</button><button className="btn-ghost" onClick={() => answer(true)}>Yes, share</button></div>
      <p className="row-sub">Everything works the same either way. Change your mind any time in You, under privacy.</p>
    </div>
  </Sheet>;
}
