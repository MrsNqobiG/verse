import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { BarChart3 } from 'lucide-react';
import { usePersist } from '../lib/store';
import { dayKey } from '../lib/games/lots';
import { peek } from '../lib/pending';
import { NO_PLACE } from '../lib/connect/wall';
import { CONSENT_COPY, CONSENT_DEFAULTS, NOT_KEPT, logConsent, type Consents } from '../lib/privacy';
import { QUIET, USAGE_URL, count, flush, mayCount, standing } from '../lib/usage/send';
import { crashOf, screenOf, uncounted } from '../lib/usage/events';
import { Sheet, notify } from '../ui/kit';

/** Counts screens, finished games, failed actions and crashes for people who said yes, and asks once (ARC-012, LEG-002). */
export default function UsageBoot() {
  const { pathname } = useLocation();
  const [consents, setConsents] = usePersist<Consents>('consents', CONSENT_DEFAULTS);
  const [asked, setAsked] = usePersist('usage-asked', false);
  const [days, setDays] = usePersist<string[]>('usage-days', []);
  const [, setLast] = usePersist('usage-visit', ''); // the last day a visit was counted
  const [place] = usePersist('connect-place', { ...NO_PLACE, discreet: false }), [quiet, setQuiet] = usePersist(QUIET, false);
  const [open, setOpen] = useState(false);
  const [crash, setCrash] = useState(false); // its own yes, never ticked for them (LEG-002)
  const here = useRef(pathname); here.current = pathname;
  const opened = useRef(pathname); // the page the app was opened on
  const today = dayKey();

  // One visit a day at most, worked out here so nothing has to identify the phone.
  useEffect(() => {
    if (USAGE_URL && !uncounted(pathname) && days.at(-1) !== today) setDays([...days, today].slice(-2)); // nor does opening Get help make it a day of use (SUP-009)
  }, [today, pathname]);
  // Discreet mode from a backup counts here too, and outlasts signing out (DISC-001).
  useEffect(() => { if (place.discreet) setQuiet(true); }, [place.discreet]);
  // Runs again the moment someone says yes or leaves discreet mode, so that day counts too. "new" is the first visit this phone ever shared.
  useEffect(() => {
    const last = peek('usage-visit', ''); // read now: another tab may have counted today already
    // Opening Get help is never a visit (SUP-009). Going somewhere else afterwards is, without how long that opening took.
    if (uncounted(pathname) || !mayCount('visit') || last === today) return;
    count('visit', last ? 'back' : 'new');
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    if (nav?.domContentLoadedEventEnd && !uncounted(opened.current)) count('load', 'open', Math.min(120_000, Math.round(nav.domContentLoadedEventEnd)));
    setLast(today);
  }, [today, consents.usage, place.discreet, quiet, pathname]);
  useEffect(() => { if (!uncounted(pathname)) count('view', screenOf(pathname)); }, [pathname]);
  useEffect(() => {
    const game = () => { const id = new URLSearchParams(location.search).get('game'); if (id) count('game', id); };
    const note = (e: Event) => { if (!uncounted(here.current) && /Check your connection/.test(String((e as CustomEvent).detail))) count('fail', screenOf(here.current)); };
    const broke = (e: unknown) => { if (!uncounted(here.current)) count('crash', crashOf(e)); };
    const error = (e: ErrorEvent) => broke(e.error), reject = (e: PromiseRejectionEvent) => broke(e.reason);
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
    // Written down before it's acted on (LEG-002). A yes the phone can't write down doesn't count.
    const ok = logConsent('usage', yes) && yes, crashes = yes && crash && logConsent('crashReports', true);
    const before = standing().crashReports;
    if (ok && !place.discreet) setQuiet(false);
    setConsents({ ...consents, usage: ok, crashReports: crashes || before });
    if (yes && !ok) notify(NOT_KEPT);
    if (ok && !uncounted(pathname)) { count('view', screenOf(pathname)); }
  };
  return <Sheet open={open} onClose={() => { setOpen(false); setAsked(true); }} title="Help us fix things faster?" icon={BarChart3}>
    <div className="stack">
      <p>{CONSENT_COPY.usage[1]}</p>
      <label className="us-also"><input type="checkbox" checked={crash} onChange={(e) => setCrash(e.target.checked)} /><span>Also tell us when the app breaks: the kind of error and which line of our code tripped, with your city and country.</span></label>
      <div className="res-acts"><button className="btn-ghost" onClick={() => answer(false)}>No thanks</button><button className="btn-ghost" onClick={() => answer(true)}>Yes, share</button></div>
      <p className="row-sub">Everything works the same either way. Change your mind any time in You, under privacy.</p>
    </div>
  </Sheet>;
}
