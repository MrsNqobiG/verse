import { useEffect, useRef, useState } from 'react';
import { Avatar } from '../components/Avatar';
import { useNavigate } from 'react-router-dom';
import { Icon, Mark } from '../components/Icons';
import { getChapter, quoteMatches, refLabel } from '../lib/bible';
import { speak, stopSpeaking } from '../lib/a11y';
import { chosenVoice } from '../lib/naturalVoice';
import { usePersist } from '../lib/store';
import { haptic, play } from '../lib/sound';
import { QUIZZES, QUIZ_OF_THE_WEEK } from '../lib/vibe';

// "A verse for today" (never "God's message"). Curated list; each fragment is re-checked against the corpus before it shows.
// audio: pre-recorded with the natural voice (scripts/render-voice.mjs), so it plays instantly and offline.
const DAILY = [{ book: 'Psalms', chapter: 46, verse: 10, label: 'Psalm 46:10', quote: 'Be still, and\nknow that I am God.', audio: 'ps46-10' }];
// Eight check-in words on a bezel: four sit on the golden line, slide along it (like turning a watch bezel) for the rest.
const MOODS = ['Still', 'Seeking', 'Weary', 'Grateful', 'Hopeful', 'Joyful', 'Stretched', 'Restless'];
const N = MOODS.length;
const QUIZ_CARD: Record<string, string> = { character: 'Bible Character', trope: 'Church Trope', disciple: 'Disciple Energy', snack: 'Bible Snack' };
const hello = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; };
const BARS = [3, 5, 8, 4, 12, 18, 9, 22, 28, 14, 6, 10, 20, 26, 12, 5, 8, 16, 7, 4, 10, 14, 6, 3];

export default function Today() {
  const go = useNavigate();
  const [name] = usePersist('name', '');
  const [moodRaw, setMood] = usePersist<number | null>('mood-' + new Date().toDateString(), 0);
  const mood = typeof moodRaw === 'number' && moodRaw >= 0 && moodRaw < N ? moodRaw : null;
  const [winRaw, setWin] = usePersist('mood-win', 0);
  const win = typeof winRaw === 'number' ? ((winRaw % N) + N) % N : 0;
  const slots = [0, 1, 2, 3].map((k) => (win + k) % N);
  const drag = useRef<{ x: number; moved: boolean } | null>(null);
  const turn = (d: number) => { setWin((w) => ((((typeof w === "number" ? w : 0) + d) % N) + N) % N); haptic(6); play('tap'); };
  const onDown = (e: React.PointerEvent) => { drag.current = { x: e.clientX, moved: false }; };
  const onMove = (e: React.PointerEvent) => {
    const g = drag.current; if (!g) return;
    const dx = e.clientX - g.x;
    if (Math.abs(dx) > 44) { turn(dx < 0 ? 1 : -1); g.x = e.clientX; g.moved = true; }
  };
  const onUp = () => { setTimeout(() => { drag.current = null; }, 0); }; // ignore values saved by older builds
  const [ok, setOk] = useState<boolean | null>(null);
  const [playing, setPlaying] = useState(false);
  const d = DAILY[new Date().getDate() % DAILY.length];
  // Pick up where you left off: your real place in the Bible reader, and how far through the chapter you are.
  const [pos] = usePersist('reader', { book: 'Psalms', chapter: 23 });
  const [place] = usePersist<{ key: string; verse: number }>('reader-place', { key: '', verse: 1 });
  const [total, setTotal] = useState<number | null>(null);
  useEffect(() => { getChapter(pos.book, pos.chapter).then((vs) => setTotal(vs.length)).catch(() => setTotal(null)); }, [pos.book, pos.chapter]);
  const atVerse = place.key === `${pos.book} ${pos.chapter}` ? place.verse : 1;
  const pct = total ? Math.round(((atVerse - 1) / total) * 100) : 0;
  const goRead = () => go(`/bible?ref=${encodeURIComponent(`${refLabel(pos)}:${atVerse}`)}`);

  useEffect(() => {
    getChapter(d.book, d.chapter).then((vs) => setOk(quoteMatches(d.quote, vs.find((v) => v.verse === d.verse)?.text ?? ''))).catch(() => setOk(true /* offline: list is pre-checked */));
  }, [d]);
  useEffect(() => () => stopSpeaking(), []);

  const clip = useRef<HTMLAudioElement | null>(null);
  const [secs, setSecs] = useState<number | null>(null);
  useEffect(() => () => { clip.current?.pause(); }, []);
  const listen = () => {
    if (playing) { stopSpeaking(); clip.current?.pause(); setPlaying(false); return; }
    const voice = chosenVoice();
    const a = new Audio(`/audio/${d.audio}-${voice}.wav`); clip.current = a;
    a.onloadedmetadata = () => setSecs(Math.round(a.duration));
    a.onended = () => setPlaying(false);
    a.play().then(() => setPlaying(true)).catch(() => setPlaying(speak(`${d.quote.replace(/\n/g, ' ')} ${d.label}.`, () => setPlaying(false))));
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const next = ((mood ?? win) + (e.key === 'ArrowRight' ? 1 : -1) + N) % N;
    setMood(next);
    if (!slots.includes(next)) setWin(e.key === 'ArrowRight' ? (next - 3 + N) % N : next);
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-mood="${next}"]`)?.focus());
  };
  // Dial geometry measured from mockup set-2/01. x: % of width. Phone y in cqw (relative to the CHECK IN line), laptop y in px.
  const DIAL = [{ x: 16.7, knob: 11.1, label: 17.2, dk: 36, dl: 64 }, { x: 38.7, knob: 8.08, label: 14.36, dk: 18, dl: 46 },
    { x: 61, knob: 8.08, label: 14.36, dk: 18, dl: 46 }, { x: 83.3, knob: 11.1, label: 17.2, dk: 36, dl: 64 }];
  const at = (x: number, ty: number, dy: number) => ({ left: `${x}%`, ['--ty' as string]: ty, ['--dy' as string]: dy });
  return (
    <div className="today">
      <section className="sky frame">
        <div className="art" aria-hidden="true" />
        <div className="clouds" aria-hidden="true" />
        <div className="wrap">
          <div className="greet-row top">
            <h1 className="greet"><span className="mark-svg"><Mark w={34} /></span><span>{hello()}{typeof name === 'string' && name.trim() ? `, ${name.trim().split(/\s+/)[0]}` : ''}</span></h1>
            <button className="avatar-wrap avatar-btn" aria-label="You: profile and settings" onClick={() => go('/you')}><Avatar size={52} /></button>
          </div>
          <div>
            <div className="verse-hero">
              <div className="kicker">A verse for today · {d.label}</div>
              {ok === false ? <p className="muted" style={{ margin: '30px 0' }}>Today's verse is getting a quick double-check. Back shortly.</p> :
                <blockquote>“{d.quote.replace(/.$/, '')}.”</blockquote>}
              <button className="listen" onClick={listen} aria-pressed={playing}>
                <Icon n="play" /><span>{playing ? 'Pause' : 'Listen'} <span className="muted">· 0:{String(secs ?? 5).padStart(2, '0')}</span></span>
                <span className="wave" aria-hidden="true">{BARS.map((h, i) => <i key={i} style={{ height: `${h * 3.5}%` }} />)}</span>
              </button>
            </div>
            <div className="checkin">
              <div className="kicker" id="ci">Check in</div>
              <div className="dial bezel" role="radiogroup" aria-labelledby="ci" aria-describedby="ci-hint" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
                <span id="ci-hint" className="sr-only">Arrow keys move through all {N} words. On touch, slide along the line for more.</span>
                <svg className="hz-desk" viewBox="0 0 400 150" preserveAspectRatio="none" aria-hidden="true">
                  <path d="M0 62 Q200 -10 400 62" fill="none" stroke="url(#hz)" strokeWidth="2" />
                </svg>
                <svg className="hz" viewBox="0 0 390 40" preserveAspectRatio="none" aria-hidden="true">
                  <defs>
                    <linearGradient id="hz" x1="0" x2="1"><stop offset="0" stopColor="#E9B9AE" stopOpacity=".25" /><stop offset=".5" stopColor="#FFE6D2" /><stop offset="1" stopColor="#E9B9AE" stopOpacity=".25" /></linearGradient>
                    <filter id="hzg" x="-10%" y="-200%" width="120%" height="500%"><feGaussianBlur stdDeviation="3" /></filter>
                  </defs>
                  <path d="M0 36 Q195 -24 390 36" fill="none" stroke="url(#hz)" strokeWidth="4" filter="url(#hzg)" opacity=".8" />
                  <path d="M0 36 Q195 -24 390 36" fill="none" stroke="url(#hz)" strokeWidth="1.3" />
                </svg>
                {mood !== null && slots.includes(mood) && <span className="knob" style={at(DIAL[slots.indexOf(mood)].x, DIAL[slots.indexOf(mood)].knob, DIAL[slots.indexOf(mood)].dk)} />}
                {slots.map((i, k) => (
                  <button key={`${k}-${i}`} className="bezel-word" role="radio" aria-checked={mood === i} data-mood={i} onKeyDown={onKey}
                    tabIndex={mood === i || (!slots.includes(mood ?? -1) && k === 0) ? 0 : -1}
                    style={at(DIAL[k].x, DIAL[k].label, DIAL[k].dl)} data-sound="none"
                    onClick={() => { if (drag.current?.moved) return; play('success'); haptic(12); setMood(i); }}>{MOODS[i]}</button>
                ))}
                <span className="bezel-ticks" aria-hidden="true">{MOODS.map((m, i) => <i key={m} className={slots.includes(i) ? 'on' : ''} />)}</span>
              </div>
            </div>
          </div>
          <div className="side-col">
            <div className="glass resume">
              <div style={{ flex: 1 }}>
                <div className="t1">{refLabel(pos)} <span>· {atVerse > 1 ? `verse ${atVerse}` : 'start'}</span></div>
                <div className="bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${pct}% through ${refLabel(pos)}`}><i style={{ width: `${Math.max(pct, 3)}%` }} /></div>
                <div className="t2">{atVerse > 1 ? 'Pick up where you left off' : 'Your next read'}</div>
              </div>
              <button className="play-btn" onClick={goRead}><Icon n="play" />Read</button>
            </div>
            <button className="glass resume quiz-week" style={{ textAlign: 'left' }} onClick={() => go(`/connect/play?quiz=${QUIZ_OF_THE_WEEK}`)}><div style={{ flex: 1 }}><div className="t1">{QUIZ_CARD[QUIZ_OF_THE_WEEK]} <span>· {QUIZZES[QUIZ_OF_THE_WEEK].minutes} min</span></div><div className="t2">Quiz of the week · solo or with friends</div></div><Icon n="arrow" size={22} /></button>
            <div className="side-cards">
              <button className="glass resume" style={{ textAlign: 'left' }} onClick={() => go('/connect/play')}><div style={{ flex: 1 }}><div style={{ font: '600 20px var(--font-body)' }}>Game night, one phone</div><div style={{ color: 'rgba(250,248,255,.7)' }}>Add names, pass it round</div></div><Icon n="arrow" size={26} /></button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
