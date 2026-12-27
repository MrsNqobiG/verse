import { useEffect, useRef, useState } from 'react';
import { Avatar } from '../components/Avatar';
import { Link, useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icons';
import { getChapter, quoteMatches, refLabel } from '../lib/bible';
import { speak, stopSpeaking } from '../lib/a11y';
import { chosenVoice } from '../lib/naturalVoice';
import { usePersist } from '../lib/store';
import { onQuiet, quiet } from '../lib/quiet';
import { haptic, play } from '../lib/sound';
import { QUIZZES, QUIZ_OF_THE_WEEK } from '../lib/vibe';
import { ABOUT, skyOfDay } from '../lib/sky/places';
import { verseOfDay } from '../lib/daily';
import { WORDS } from '../lib/checkin';
import CheckInMore, { HeavyWeeks, useCheckIns } from '../components/CheckInMore';
import { Tip } from '../ui/Tip';
import { Feather, HandHeart, Phone, Leaf } from 'lucide-react';

// Eight check-in words on a bezel: four sit on the golden line, slide along it (like turning a watch bezel) for the rest.
const MOODS = WORDS, N = MOODS.length;
const QUIZ_CARD: Record<string, string> = { character: 'Bible Character', trope: 'Church Trope', disciple: 'Disciple Energy', snack: 'Bible Snack', duo: 'Bible Duo' };
const hello = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; };
const BARS = [3, 5, 8, 4, 12, 18, 9, 22, 28, 14, 6, 10, 20, 26, 12, 5, 8, 16, 7, 4, 10, 14, 6, 3];

export default function Today() {
  const go = useNavigate();
  const [name] = usePersist('name', '');
  // Only a word someone picked is kept. Until then the marker rests on the first word, and nothing counts as chosen.
  const { today: checked, save: checkIn } = useCheckIns(), [more, setMore] = useState(false);
  const mood = checked?.word ? MOODS.indexOf(checked.word) : null, setMood = (i: number) => checkIn({ word: MOODS[i] });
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
  const [d] = useState(() => verseOfDay(new Date()));
  // Naming a feeling opens a few ways on. They are the same for every word: matching verses to feelings waits for a
  // mental-health professional's review (CHK-007).
  const [named, setNamed] = useState(false);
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
  useEffect(() => onQuiet('reading', () => { clip.current?.pause(); setPlaying(false); }), []);
  const listen = () => {
    if (playing) { stopSpeaking(); clip.current?.pause(); setPlaying(false); return; }
    quiet('reading');
    const aloud = () => setPlaying(speak(`${d.quote.replace(/\n/g, ' ')} ${d.label}.`, () => setPlaying(false)));
    if (!d.audio) { aloud(); return; }
    const voice = chosenVoice();
    const a = new Audio(`/audio/${d.audio}-${voice}.wav`); clip.current = a;
    a.onloadedmetadata = () => setSecs(Math.round(a.duration));
    a.onended = () => setPlaying(false);
    a.play().then(() => setPlaying(true)).catch((e: Error) => { if (e?.name !== 'AbortError') aloud(); }); // stopped before it began isn't a failure
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const next = ((mood ?? win) + (e.key === 'ArrowRight' ? 1 : -1) + N) % N;
    setMood(next); setNamed(true);
    if (!slots.includes(next)) setWin(e.key === 'ArrowRight' ? (next - 3 + N) % N : next);
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-mood="${next}"]`)?.focus());
  };
  // Where the four words sit on the world's edge. x: % of the dial's width, knob and label: down from its top, in cqw.
  const DIAL = [{ x: 14, knob: 11.7, label: 14.6 }, { x: 38, knob: 8.25, label: 11.2 }, { x: 62, knob: 8.25, label: 11.2 }, { x: 86, knob: 11.7, label: 14.6 }];
  const at = (x: number, ty: number) => ({ left: `${x}%`, ['--ty' as string]: ty });
  const sky = ABOUT[skyOfDay(new Date())];
  return (
    <div className="today">
      <section className="sky frame">
        <div className="wrap">
          <div className="greet-row top">
            <h1 className="greet">{hello()}{typeof name === 'string' && name.trim() ? `, ${name.trim().split(/\s+/)[0]}` : ''}</h1>
            <Tip about={`today's sky: ${sky.name}`} text={sky.text} />
            <button className="avatar-wrap avatar-btn" aria-label="You: profile and settings" onClick={() => go('/you')}><Avatar size={44} /></button>
          </div>
          <div className="main-col">
            <div className="verse-hero">
              {ok === false ? <p className="muted" style={{ margin: '30px 0' }}>Today's verse is getting a quick double-check. Back shortly.</p> :
                <blockquote>“{d.quote}”</blockquote>}
              <p className="cite">A verse for today, {d.label}</p>
              <button className="listen" onClick={listen} aria-pressed={playing}>
                <Icon n="play" /><span>{playing ? 'Stop' : 'Listen'}{d.audio && <span className="muted"> · 0:{String(secs ?? 5).padStart(2, '0')}</span>}</span>
                <span className="wave" aria-hidden="true">{BARS.map((h, i) => <i key={i} style={{ height: `${h * 3.5}%` }} />)}</span>
              </button>
            </div>
            <div className="checkin">
              <h2 id="ci">How are you today?</h2>
              <div className="dial bezel" role="radiogroup" aria-labelledby="ci" aria-describedby="ci-hint" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
                <span id="ci-hint" className="sr-only">Arrow keys move through all {N} words. On touch, slide along the line for more.</span>
                <span className="limb" aria-hidden="true" />
                {slots.includes(mood ?? 0) && <span className="knob" style={at(DIAL[slots.indexOf(mood ?? 0)].x, DIAL[slots.indexOf(mood ?? 0)].knob)} />}
                {slots.map((i, k) => (
                  <button key={`${k}-${i}`} className="bezel-word" role="radio" aria-checked={mood === i} data-mood={i} onKeyDown={onKey}
                    tabIndex={mood === i || (!slots.includes(mood ?? -1) && k === 0) ? 0 : -1}
                    style={at(DIAL[k].x, DIAL[k].label)} data-sound="none"
                    onClick={() => { if (drag.current?.moved) return; play('success'); haptic(12); setMood(i); setNamed(true); }}>{MOODS[i]}</button>
                ))}
                <span className="bezel-ticks" aria-hidden="true">{MOODS.map((m, i) => <i key={m} className={slots.includes(i) ? 'on' : ''} />)}</span>
              </div>
              {named && <nav className="ways" aria-label="Where to take that">
                <button onClick={() => go('/study/gentle')}><Leaf size={24} strokeWidth={1.5} aria-hidden="true" />Something gentle</button>
                <button onClick={() => go('/study/journals')}><Feather size={24} strokeWidth={1.5} aria-hidden="true" />Write it down</button>
                <button onClick={() => go('/connect')}><HandHeart size={24} strokeWidth={1.5} aria-hidden="true" />Pray</button>
                <Link to="/help"><Phone size={24} strokeWidth={1.5} aria-hidden="true" />Talk to someone</Link>
              </nav>}
              {(named || checked) && <div className="ci-next"><button onClick={() => setMore(true)}>Add a bit more</button><button onClick={() => go('/today/week')}>Your week</button></div>}
              <HeavyWeeks />
              <CheckInMore open={more} onClose={() => setMore(false)} />
            </div>
          </div>
          <div className="side-col">
            <div className="resume">
              <div style={{ flex: 1 }}>
                <div className="t1">{refLabel(pos)} <span>· {atVerse > 1 ? `verse ${atVerse}` : 'start'}</span></div>
                <div className="bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${pct}% through ${refLabel(pos)}`}><i style={{ width: `${Math.max(pct, 3)}%` }} /></div>
              </div>
              <button className="play-btn" onClick={goRead}><Icon n="play" />Read</button>
            </div>
            <div className="tonight">
              <button aria-label={`${QUIZ_CARD[QUIZ_OF_THE_WEEK]}, quiz of the week, ${QUIZZES[QUIZ_OF_THE_WEEK].minutes} min, solo or with friends`} onClick={() => go(`/connect/play?quiz=${QUIZ_OF_THE_WEEK}`)}><img src={`/img/quiz-${QUIZ_OF_THE_WEEK}.svg`} alt="" /><b>{QUIZ_CARD[QUIZ_OF_THE_WEEK]}</b></button>
              <button aria-label="Games: play alone, or pass one phone round" onClick={() => go('/connect/play')}><img src="/img/game-wolves.webp" alt="" /><b>Game night</b></button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
