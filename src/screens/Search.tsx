import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, BookOpen, Clapperboard, GraduationCap, Hand, House, Library, Puzzle, UserRound, CalendarHeart, Phone } from 'lucide-react';
import { SubHeader } from '../components/TopActions';
import { parseRef, refLabel } from '../lib/bible';
import { noticed } from '../lib/care/notice';
import { Row } from '../ui/kit';

// One search for the whole app: Bible references jump straight to the reader; everything else finds the right place.
export const PLACES: [string, string, string][] = [
  ['Today', '/today', 'verse of the day, check in, mood'],
  ['Bible', '/bible', 'read, versions, compare, listen, highlights'],
  ['Study', '/study', 'reading plans, timeline, maps, eras, notes'],
  ['Content', '/content', 'watch, listen, music, podcasts, sermons'],
  ['Prayer Wall', '/connect', 'pray, prayer requests, community'],
  ['Play', '/connect/play', 'games, quiz, trivia'],
  ['Notifications', '/notifications', 'alerts, reminders'],
  ['Sources', '/sources', 'credits, licences, where it comes from, copyright, reviewed'],
  ['You', '/you', 'profile, settings, theme, text size, sounds, privacy, delete my data, download my data'],
  ['Your week', '/today/week', 'check in, mood, feelings, sleep, energy, history, how i have been'],
  ['Get help now', '/help', 'helplines, crisis, emergency, suicide, self harm, abuse, depressed, anxious, talk to someone, counsellor'],
];
const ICONS = [House, BookOpen, GraduationCap, Clapperboard, Hand, Puzzle, Bell, Library, UserRound, CalendarHeart, Phone];
const TRY = ['Psalm 23', 'John 3:16', 'Romans 8', 'Genesis 1'];
const plain = (s: string) => s.toLowerCase().replace(/[-\u2010-\u2015\s]+/g, ' ').trim(); // self-harm is self harm
export function searchPlaces(q: string) {
  const t = plain(q); if (!t) return [];
  return PLACES.filter(([n, to, k]) => plain(n).includes(t) || plain(k).includes(t) || (to === '/help' && !!noticed(q)));
}

export default function Search() {
  const go = useNavigate();
  const [q, setQ] = useState('');
  const refs = useMemo(() => parseRef(q), [q]);
  const places = useMemo(() => searchPlaces(q), [q]);
  const submit = (e: React.FormEvent) => { e.preventDefault(); if (refs[0]) go(`/bible?ref=${encodeURIComponent(refLabel(refs[0]))}`); else if (places[0]) go(places[0][1]); };
  return <div className="page px bg-twilight" style={{ minHeight: '100dvh' }}><div className="page-inner">
    <SubHeader title="Search" />
    <form role="search" onSubmit={submit} className="glass search-all">
      <label className="sr-only" htmlFor="qa">Search Verse</label>
      <input id="qa" className="field" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="John 3:16, prayer, settings…" autoComplete="off" />
    </form>
    {!q.trim() && <div className="stack">
      <section aria-labelledby="try"><h2 id="try" className="set-title">Open a passage</h2>
        <div className="set-actions">{TRY.map((t) => <button key={t} className="chip" onClick={() => go(`/bible?ref=${encodeURIComponent(t)}`)}>{t}</button>)}</div></section>
      <section aria-labelledby="places"><h2 id="places" className="set-title">Go somewhere</h2>
        <div className="group tiles three">{PLACES.map(([n, to], i) => <Row key={to} icon={ICONS[i]} label={n} to={to} />)}</div></section>
    </div>}
    <ul className="note-list" aria-live="polite">
      {refs.map((r) => <li key={r.book}><button className="note" onClick={() => go(`/bible?ref=${encodeURIComponent(refLabel(r))}`)}><span className="set-label">{refLabel(r)}</span><span className="set-hint">Open in the Bible</span></button></li>)}
      {places.map(([n, to, k]) => <li key={to}><Link className="note" to={to}><span className="set-label">{n}</span><span className="set-hint">{k}</span></Link></li>)}
      {q.trim() && !refs.length && !places.length && <li className="set-hint" style={{ padding: 12 }}>Nothing found for “{q}”. Try a Bible reference like Psalm 23.</li>}
    </ul>
  </div></div>;
}
