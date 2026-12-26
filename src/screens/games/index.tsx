// The games in Play (GAM-001 to GAM-079). Each loads on demand so Play stays light.
// Names are working titles: every game name is LEGAL_REVIEW (GAM-010) and none uses a trademarked title or look.
import { Component, lazy, Suspense, useEffect, useState, type ComponentType, type LazyExoticComponent, type ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Club, Cpu, Fish, Home, Layers3, Copy, HandHeart, TrendingUp, Castle, Wheat, Bug, Link2, MapPin, ScanSearch, Sword, Mic2, Shield, Moon, LayoutGrid, Quote, Signpost } from 'lucide-react';
import { BookOpenCheck, Brain, CalendarDays, Grid3x3, ListOrdered, Mic, MessageSquareQuote, Search, Shuffle, Layers, Flame, Users, Lamp, Scale, Megaphone, Sheet, Tent, Heart, Drama, Brush, Phone, Map, BookUser, Waves } from 'lucide-react';
import { setAdults } from './kit';
import { GameArt } from './art';
import '../../styles/games.css';

type Props = { onExit: () => void };
export type Kind = 'daily' | 'solo' | 'party' | 'board' | 'big';
export const KINDS: [Kind, string][] = [['daily', 'Daily'], ['solo', 'Solo'], ['party', 'Party · one phone'], ['board', 'Board and cards'], ['big', 'Big games']];
export type GameDef = { id: string; gam: string; title: string; blurb: string; kind: Kind; icon: LucideIcon; C: Load };
type Load = () => LazyExoticComponent<ComponentType<Props>>;

const from = <K extends string>(load: () => Promise<Record<K, ComponentType<Props>>>, name: K): Load => () => lazy(() => load().then((m) => ({ default: m[name] })));
const solo = () => import('./solo');
const party = () => import('./party');
const party2 = () => import('./party2');
const spell = () => import('./spell');
const cards = () => import('./cards');
const boards = () => import('./boards');
const datag = () => import('./datagames');
const big = () => import('./biggames');
const pilgrim = () => import('./pilgrim');

export const GAMES: GameDef[] = [
  { id: 'versle', gam: 'GAM-060', title: 'Versle', blurb: "Today's five-letter Bible word", kind: 'daily', icon: CalendarDays, C: from(solo, 'Versle') },
  { id: 'tribes', gam: 'GAM-051', title: 'Tribes', blurb: '16 words, 4 groups, 1 day', kind: 'daily', icon: Grid3x3, C: from(solo, 'Tribes') },
  { id: 'quiz', gam: 'GAM-064', title: 'Tiered Quiz', blurb: 'Seed to Cedar', kind: 'solo', icon: Brain, C: from(solo, 'TieredQuiz') },
  { id: 'who-said', gam: 'GAM-068', title: 'Who Said It?', blurb: 'Famous lines, who said them', kind: 'solo', icon: MessageSquareQuote, C: from(solo, 'WhoSaidIt') },
  { id: 'verse-builder', gam: 'GAM-061', title: 'Verse Builder', blurb: 'Learn a verse by heart', kind: 'solo', icon: Layers, C: from(solo, 'VerseBuilder') },
  { id: 'speak-it', gam: 'GAM-062', title: 'Speak It', blurb: 'Say a verse from memory', kind: 'solo', icon: Mic, C: from(solo, 'SpeakIt') },
  { id: 'book-order', gam: 'GAM-063', title: 'Book Order', blurb: 'Genesis to Revelation, in order', kind: 'solo', icon: ListOrdered, C: from(solo, 'BookOrder') },
  { id: 'timeline', gam: 'GAM-069', title: 'Timeline Sort', blurb: 'What happened first?', kind: 'solo', icon: Shuffle, C: from(solo, 'TimelineSort') },
  { id: 'spot-diff', gam: 'GAM-067', title: 'Spot the Difference', blurb: 'One verse, three translations', kind: 'solo', icon: Search, C: from(solo, 'SpotDifference') },
  { id: 'spell', gam: 'Spell or Sink', title: 'Spell or Sink', blurb: 'Spell it before Peter sinks. Solo or together', kind: 'solo', icon: Waves, C: from(spell, 'SpellOrSink') },
  { id: 'nhie', gam: 'GAM-042', title: 'Never Have I Ever', blurb: 'Lamps of oil, stories not confessions', kind: 'party', icon: Lamp, C: from(party, 'NeverHaveI') },
  { id: 'two-truths', gam: 'GAM-043', title: 'Two Truths and a Lie', blurb: 'Obscure Bible facts, plus Bluff Mode', kind: 'party', icon: Scale, C: from(party, 'TwoTruths') },
  { id: 'most-likely', gam: 'GAM-044', title: 'Most Likely To', blurb: 'Church edition, affectionate only', kind: 'party', icon: Users, C: from(party, 'MostLikely') },
  { id: 'tall-tale', gam: 'GAM-045', title: 'Testimony or Tall Tale', blurb: 'Spot the made-up story', kind: 'party', icon: BookUser, C: from(party, 'TallTale') },
  { id: 'telephone', gam: 'GAM-046', title: 'Broken Telephone', blurb: 'Parables: draw, describe, draw', kind: 'party', icon: Phone, C: from(party2, 'Telephone') },
  { id: 'announce', gam: 'GAM-047', title: 'Announcements Improv', blurb: 'Write the church notice', kind: 'party', icon: Megaphone, C: from(party, 'Announcements') },
  { id: 'spies', gam: 'GAM-050', title: 'Spies of Canaan', blurb: 'Two teams, one-word clues', kind: 'party', icon: Map, C: from(party2, 'Spies') },
  { id: 'flock', gam: 'GAM-052', title: 'Flock Mentality', blurb: 'Answer like the group', kind: 'party', icon: Sheet, C: from(party, 'Flock') },
  { id: 'martha-mary', gam: 'GAM-053', title: 'Martha or Mary', blurb: 'Guess the spot on the spectrum', kind: 'party', icon: Scale, C: from(party, 'MarthaMary') },
  { id: 'stranger', gam: 'GAM-054', title: 'Stranger in the Camp', blurb: 'One of you is bluffing', kind: 'party', icon: Tent, C: from(party, 'Stranger') },
  { id: 'charades', gam: 'GAM-056', title: 'Bible Charades', blurb: 'Phone on your forehead', kind: 'party', icon: Drama, C: from(party2, 'Charades') },
  { id: 'pictionary', gam: 'GAM-057', title: 'Bible Pictionary', blurb: 'Draw it, or describe it', kind: 'party', icon: Brush, C: from(party2, 'Pictionary') },
  { id: 'hot-seat', gam: 'GAM-058', title: 'Hot Seat Blessing', blurb: 'Anonymous encouragement', kind: 'party', icon: Flame, C: from(party, 'HotSeat') },
  { id: 'connection', gam: 'GAM-059', title: 'Connection Cards', blurb: 'Light, real, deep', kind: 'party', icon: Heart, C: from(party, 'Connection') },
  { id: 'patience', gam: 'GAM-079', title: 'Patience of Job', blurb: 'Solitaire, with a daily deal', kind: 'board', icon: Club, C: from(cards, 'PatienceOfJob') },
  { id: 'snap', gam: 'GAM-077', title: 'Bible Snap', blurb: 'Two the same? Snap first', kind: 'board', icon: Copy, C: from(cards, 'BibleSnap') },
  { id: 'pairs', gam: 'GAM-078', title: 'Pairs', blurb: 'Who goes with whom', kind: 'board', icon: Layers3, C: from(cards, 'Pairs') },
  { id: 'fishers', gam: 'GAM-075', title: 'Fishers of Men', blurb: 'Collect the sets. Go fishing', kind: 'board', icon: Fish, C: from(cards, 'FishersOfMen') },
  { id: 'families', gam: 'GAM-076', title: 'Bible Families', blurb: 'Collect whole households', kind: 'board', icon: Home, C: from(cards, 'BibleFamilies') },
  { id: 'amen', gam: 'GAM-074', title: 'Amen!', blurb: 'Match colours. Say Amen at one', kind: 'board', icon: HandHeart, C: from(cards, 'AmenGame') },
  { id: 'serpents', gam: 'GAM-041', title: 'Serpents & Ladders', blurb: 'Climb high, mind the serpents', kind: 'board', icon: TrendingUp, C: from(boards, 'SerpentsLadders') },
  { id: 'refuge', gam: 'GAM-040', title: 'City of Refuge', blurb: 'Camp to Tabernacle, bump and forgive', kind: 'board', icon: Castle, C: from(boards, 'CityOfRefuge') },
  { id: 'pilgrim', gam: 'GAM-027', title: "Pilgrim's Road", blurb: 'A whole life, one step at a time. Everyone gets Home', kind: 'board', icon: Signpost, C: from(pilgrim, 'PilgrimsRoad') },
  { id: 'manna', gam: 'GAM-073', title: 'Manna', blurb: 'Gather, or push your luck', kind: 'board', icon: Wheat, C: from(boards, 'Manna') },
  { id: 'frogs', gam: 'GAM-048', title: 'Frogs & Locusts', blurb: 'Dodge the plagues. Keep your staff', kind: 'board', icon: Bug, C: from(boards, 'FrogsLocusts') },
  { id: 'connect-verses', gam: 'GAM-065', title: 'Connect the Verses', blurb: 'Find the three real cross references', kind: 'solo', icon: Link2, C: from(datag, 'ConnectVerses') },
  { id: 'where', gam: 'GAM-055', title: 'Where in the Bible?', blurb: 'Drop a pin on the Bible lands', kind: 'solo', icon: MapPin, C: from(datag, 'WhereInBible') },
  { id: 'word-detective', gam: 'GAM-066', title: 'Word Detective', blurb: 'Follow one Hebrew or Greek word', kind: 'solo', icon: ScanSearch, C: from(datag, 'WordDetective') },
  { id: 'sword', gam: 'GAM-049', title: 'Sword Drill', blurb: 'Find the verse first', kind: 'solo', icon: Sword, C: from(datag, 'SwordDrill') },
  { id: 'quiz-night', gam: 'GAM-024', title: 'Bible Quiz Night', blurb: 'Pub quiz rounds, jokers and a final wager', kind: 'board', icon: Mic2, C: from(big, 'QuizNight') },
  { id: 'bingo', gam: 'GAM-025', title: 'Bible Bingo', blurb: 'Clues, not numbers. Shout Amen', kind: 'board', icon: LayoutGrid, C: from(big, 'BibleBingo') },
  { id: 'armour', gam: 'GAM-022', title: 'Armour of God', blurb: 'Six categories, six pieces', kind: 'board', icon: Shield, C: from(big, 'ArmourOfGod') },
  { id: 'wolves', gam: 'GAM-023', title: "Wolves in Sheep's Clothing", blurb: 'Find the wolves. Five or more', kind: 'board', icon: Moon, C: from(big, 'WolvesGame') },
  { id: 'holy-moly', gam: 'GAM-020', title: 'Holy Moly', blurb: 'Fill the blank, win the judge', kind: 'board', icon: Quote, C: from(big, 'HolyMoly') },
];
/** Games with a computer opponent. It runs on the phone: free, and it works with no signal. */
export const VS_COMPUTER = new Set(['snap', 'pairs', 'fishers', 'families', 'amen', 'serpents', 'refuge', 'manna', 'frogs', 'pilgrim']);
export const BookIcon = BookOpenCheck;

/** A game that could not load (no signal, or a new version went out while this one was open) says so and offers a way on. */
class LoadGuard extends Component<{ title: string; onExit: () => void; onRetry: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    const { title, onExit, onRetry } = this.props;
    return <div className="page px bg-twilight quizpg gamepg" style={{ minHeight: '100dvh' }}><section className="glass pass" role="alert">
      <h1 className="quiz-title">{title} didn't load</h1>
      <p className="res-note">{navigator.onLine ? 'Something tripped on the way in. Try it again.' : "You're offline, and this game hasn't been opened on this phone before. Find some signal, then try again."}</p>
      <button className="btn-sunset lobby-btn" onClick={onRetry}>Try again</button>
      <button className="btn-ghost lobby-btn" onClick={onExit}>Back to Play</button>
    </section></div>;
  }
}

export function GameHost({ id, onExit }: { id: string; onExit: () => void }) {
  const g = GAMES.find((x) => x.id === id);
  // React remembers a failed load, so every try makes a new one.
  const [load, setLoad] = useState(() => ({ id, tries: 0, C: g?.C() }));
  if (load.id !== id) setLoad({ id, tries: 0, C: g?.C() });
  useEffect(() => { setAdults(false); return () => setAdults(false); }, [id]); // GAM-006: ask each group again
  // A second failure with signal means this page is older than the site: reload it.
  const retry = () => { if (load.tries && navigator.onLine) location.reload(); else setLoad({ id, tries: load.tries + 1, C: g?.C() }); };
  if (!g || !load.C) return <div className="page px bg-twilight quizpg gamepg" style={{ minHeight: '100dvh' }}><p className="res-note">That game isn't here (yet).</p><button className="btn-ghost lobby-btn" onClick={onExit}>Back to Play</button></div>;
  return <LoadGuard key={`${id}-${load.tries}`} title={g.title} onExit={onExit} onRetry={retry}><Suspense fallback={<div className="page px bg-twilight quizpg gamepg" style={{ minHeight: '100dvh' }}><p className="res-note" role="status">Setting up {g.title}…</p></div>}><load.C onExit={onExit} /></Suspense></LoadGuard>;
}

const about = (g: GameDef) => `${g.blurb}${VS_COMPUTER.has(g.id) ? '. Plays the computer' : ''}`;
/** The games on the Play page, grouped. */
export function GameShelf({ onOpen }: { onOpen: (id: string) => void }) {
  return <div className="shelf">{KINDS.map(([k, name]) => { const gs = GAMES.filter((g) => g.kind === k); if (!gs.length) return null;
    return <section key={k} aria-labelledby={`shelf-${k}`}><h2 id={`shelf-${k}`}>{name}</h2>
      <div className="shelf-grid">{gs.map((g) => <button key={g.id} className="shelf-card" title={about(g)} aria-label={`${g.title}. ${about(g)}`} onClick={() => onOpen(g.id)}><GameArt id={g.id} icon={g.icon} /><b>{g.title}</b>{VS_COMPUTER.has(g.id) && <em className="vs"><Cpu size={15} aria-hidden="true" /></em>}</button>)}</div>
    </section>; })}</div>;
}
