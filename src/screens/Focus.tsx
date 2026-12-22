import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Coffee, EyeOff, Pause, Play, Square, Timer, Zap } from 'lucide-react';
import { usePersist } from '../lib/store';
import { play, haptic } from '../lib/sound';
import { BREAK_IDEAS, FOCUS_DEFAULT, clock, extend, left, lengthOf, next, pauseRun, resumeRun, startRun, totalMinutes, type FocusPrefs, type Run } from '../lib/study/focus';
import { fmtMin } from '../lib/study/plans';
import { Row, Seg, notify, tap, TitleBar } from '../ui/kit';

// Focus timer (STU-095) and Deep Study Day (STU-096). Nothing moves on by itself: when a round or break ends the
// timer waits for a tap (ACC-007: no interaction requires speed). The clock can be hidden (SUP-001 Calm), and while a
// focus round runs Verse holds its own pop-up messages until the break (focus mode).
const setFocusMode = (on: boolean) => { document.documentElement.dataset.focus = on ? 'on' : ''; if (!on) window.dispatchEvent(new CustomEvent('verse-focus-off')); };

export default function Focus() {
  const go = useNavigate();
  const [params] = useSearchParams();
  const [prefs, setPrefs] = usePersist<FocusPrefs>('focus-prefs', FOCUS_DEFAULT);
  const [run, setRun] = usePersist<Run | null>('focus-run', null);
  const [done, setDone] = usePersist<boolean>('focus-waiting', false);
  const [mode, setMode] = useState<'one' | 'deep'>(params.get('rounds') ? 'deep' : 'one');
  const [rounds, setRounds] = useState(Number(params.get('rounds')) || 4);
  const [extended, setExtended] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [idea] = useState(() => BREAK_IDEAS[Math.floor(Math.random() * BREAK_IDEAS.length)]);
  const preset = Number(params.get('min')) || 0;

  useEffect(() => { if (preset && !run) setPrefs((p) => ({ ...p, focus: preset })); }, []);
  // tick once a second; when the phase ends, stop and wait for the person
  useEffect(() => {
    if (!run || run.pausedLeft != null || done) return;
    const t = window.setInterval(() => {
      const n = Date.now(); setNow(n);
      if (n >= run.endsAt) { setDone(true); play('success'); haptic([30, 60, 30]); document.title = run.phase === 'focus' ? 'Round done · Verse' : 'Break over · Verse'; }
    }, 1000);
    return () => clearInterval(t);
  }, [run, done]);
  useEffect(() => { setFocusMode(!!run && run.phase === 'focus' && run.pausedLeft == null && !done); }, [run, done]);
  useEffect(() => () => { setFocusMode(false); document.title = 'Verse'; }, []);

  const begin = (focusMin = prefs.focus, n = mode === 'deep' ? rounds : 1) => { tap(); setDone(false); setExtended(false); setRun(startRun(prefs, n, Date.now(), focusMin)); setNow(Date.now()); };
  // Told once per finished round, when the person moves on from it, so "Five more minutes" counts once and in full.
  // Nothing leaves the phone from here: other parts of the app decide what to do with it, by the person's own choices.
  const finished = () => {
    if (run?.phase !== 'focus' || !(done || extended)) return;
    window.dispatchEvent(new CustomEvent('verse-study-done', { detail: { minutes: run.focusMin + (extended && done ? 5 : 0) } }));
  };
  const stop = () => { tap(); finished(); setRun(null); setDone(false); document.title = 'Verse'; };
  const advance = () => {
    if (!run) return; tap(); finished(); document.title = 'Verse';
    const n = next(run, prefs, Date.now());
    setExtended(false); setDone(false);
    if (!n) { setRun(null); notify(run.rounds > 1 ? `${run.rounds} rounds done. That was a proper deep study day.` : 'Round done. Well studied.'); return; }
    setRun(n); setNow(Date.now());
  };

  if (!run) return <div className="scr"><div className="scr-in">
    <TitleBar title="Focus timer" lead={<button className="ibtn" aria-label="Back" onClick={() => go(-1)}><ArrowLeft size={20} /></button>} />
    <p className="hint">Phone face down, Bible open. Verse holds its own pop-ups until your break.</p>
    <div className="stack">
      <Seg label="Kind of session" value={mode} onChange={setMode} options={[{ id: 'one', label: 'One round' }, { id: 'deep', label: 'Deep Study Day' }]} />
      <fieldset><legend className="field-label">Focus minutes</legend><div className="chip-row">{[10, 15, 25, 45, 50].map((m) =>
        <button key={m} className="chip" aria-pressed={prefs.focus === m} onClick={() => setPrefs({ ...prefs, focus: m })}>{m}</button>)}</div></fieldset>
      <fieldset><legend className="field-label">Break minutes</legend><div className="chip-row">{[3, 5, 10].map((m) =>
        <button key={m} className="chip" aria-pressed={prefs.brk === m} onClick={() => setPrefs({ ...prefs, brk: m })}>{m}</button>)}</div></fieldset>
      {mode === 'deep' && <>
        <fieldset><legend className="field-label">Rounds</legend><div className="chip-row">{[3, 4, 6, 8].map((n) =>
          <button key={n} className="chip" aria-pressed={rounds === n} onClick={() => setRounds(n)}>{n}</button>)}</div></fieldset>
        <fieldset><legend className="field-label">Long break after every fourth round</legend><div className="chip-row">{[15, 20, 30].map((m) =>
          <button key={m} className="chip" aria-pressed={prefs.longBrk === m} onClick={() => setPrefs({ ...prefs, longBrk: m })}>{m}</button>)}</div></fieldset>
        <p className="row-sub">About {fmtMin(totalMinutes(rounds, prefs))} all in, breaks included.</p>
      </>}
      <div className="group"><Row icon={EyeOff} label="Hide the clock" sw={{ on: prefs.hideClock, set: (hideClock) => setPrefs({ ...prefs, hideClock }) }} /></div>
    </div>
    <button className="btn-sunset block" onClick={() => begin()}><Play size={18} />Start {mode === 'deep' ? `${rounds} rounds` : `${prefs.focus} minutes`}</button>
    <button className="btn-ghost block" onClick={() => begin(2, 1)}><Zap size={16} />Just 2 minutes</button>
  </div></div>;

  const total = run.phase === 'focus' ? run.focusMin * 60_000 : lengthOf(run.phase, prefs);
  const remaining = done ? 0 : left(run, now);
  const frac = Math.min(1, 1 - remaining / total);
  const label = run.phase === 'focus' ? 'Focus' : run.phase === 'long' ? 'Long break' : 'Break';
  const roundText = run.rounds > 1 ? `Round ${run.round} of ${run.rounds}` : '';
  const R = 110, C = 2 * Math.PI * R;
  return <div className="scr"><div className="scr-in focus-scr">
    <TitleBar title={label} lead={<button className="ibtn" aria-label="Back" onClick={() => go(-1)}><ArrowLeft size={20} /></button>} />
    <div className={`focus-ring ${run.phase}`} role="timer" aria-label={`${label}${roundText ? `, ${roundText}` : ''}${prefs.hideClock ? '' : `, ${Math.ceil(remaining / 60_000)} minutes left`}`}>
      <svg viewBox="0 0 260 260" aria-hidden="true"><circle cx="130" cy="130" r={R} className="track" /><circle cx="130" cy="130" r={R} className="fill" strokeDasharray={C} strokeDashoffset={C * (1 - frac)} /></svg>
      <div className="focus-mid">
        {done ? <b>{run.phase === 'focus' ? 'Round done' : 'Break over'}</b> : prefs.hideClock ? <b>{frac < 0.5 ? 'Settling in' : frac < 0.9 ? 'Past halfway' : 'Nearly there'}</b> : <b className="tnum">{clock(remaining)}</b>}
        {roundText && <small>{roundText}</small>}
        {run.pausedLeft != null && !done && <small>Paused</small>}
      </div>
    </div>
    <p className="sr-only" aria-live="assertive">{done ? (run.phase === 'focus' ? 'Round done. Take your break when you are ready.' : 'Break over. Back to it when you are ready.') : ''}</p>

    {run.phase !== 'focus' && !done && <p className="note-card"><Coffee size={16} aria-hidden="true" />{idea}</p>}

    <div className="btn-row focus-actions">
      {done ? (run.phase === 'focus' ? <>
        <button className="btn-sunset" onClick={advance}>{run.round >= run.rounds ? 'Finish' : 'Take my break'}</button>
        {!extended && <button className="btn-ghost" onClick={() => { tap(); setExtended(true); setDone(false); setRun(extend(run, Date.now())); setNow(Date.now()); }}>Five more minutes</button>}
      </> : <button className="btn-sunset" onClick={advance}>Back to it</button>)
        : <>
          {run.pausedLeft != null ? <button className="btn" onClick={() => { tap(); setRun(resumeRun(run, Date.now())); }}><Play size={16} />Resume</button>
            : <button className="btn" onClick={() => { tap(); setRun(pauseRun(run, Date.now())); }}><Pause size={16} />Pause</button>}
          {run.phase !== 'focus' && <button className="btn-ghost" onClick={advance}><Timer size={16} />Skip break</button>}
        </>}
      <button className="btn-ghost" onClick={stop}><Square size={16} />Stop</button>
    </div>
    {extended && run.phase === 'focus' && <p className="row-sub center">Deep in it? Love that. After this, a proper break, promise.</p>}
  </div></div>;
}
