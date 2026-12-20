// The games in Play (GAM-001 to GAM-079). Each loads on demand so Play stays light.
// Names are working titles: every game name is LEGAL_REVIEW (GAM-010) and none uses a trademarked title or look.
import { lazy, Suspense, type ComponentType, type LazyExoticComponent } from 'react';
import type { LucideIcon } from 'lucide-react';
import { BookOpenCheck, Brain, CalendarDays, Grid3x3, ListOrdered, Mic, MessageSquareQuote, Search, Shuffle, Layers } from 'lucide-react';
import '../../styles/games.css';

type Props = { onExit: () => void };
export type Kind = 'daily' | 'solo' | 'party' | 'board' | 'big';
export const KINDS: [Kind, string][] = [['daily', 'Daily'], ['solo', 'Solo'], ['party', 'Party · one phone'], ['board', 'Board and cards'], ['big', 'Big games']];
export type GameDef = { id: string; gam: string; title: string; blurb: string; kind: Kind; icon: LucideIcon; C: LazyExoticComponent<ComponentType<Props>> };

const from = <K extends string>(load: () => Promise<Record<K, ComponentType<Props>>>, name: K) => lazy(() => load().then((m) => ({ default: m[name] })));
const solo = () => import('./solo');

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
];
export const BookIcon = BookOpenCheck;

export function GameHost({ id, onExit }: { id: string; onExit: () => void }) {
  const g = GAMES.find((x) => x.id === id);
  if (!g) return <div className="page px bg-twilight quizpg gamepg" style={{ minHeight: '100dvh' }}><p className="res-note">That game isn't here (yet).</p><button className="btn-ghost lobby-btn" onClick={onExit}>Back to Play</button></div>;
  return <Suspense fallback={<div className="page px bg-twilight quizpg gamepg" style={{ minHeight: '100dvh' }}><p className="res-note" role="status">Setting up {g.title}…</p></div>}><g.C onExit={onExit} /></Suspense>;
}

/** The games on the Play page, grouped. */
export function GameShelf({ onOpen }: { onOpen: (id: string) => void }) {
  return <div className="shelf">{KINDS.map(([k, name]) => { const gs = GAMES.filter((g) => g.kind === k); if (!gs.length) return null;
    return <section key={k} aria-labelledby={`shelf-${k}`}><h2 id={`shelf-${k}`}>{name}</h2>
      <div className="shelf-grid">{gs.map((g) => <button key={g.id} className="glass shelf-card" onClick={() => onOpen(g.id)}><g.icon size={22} aria-hidden="true" /><b>{g.title}</b><span>{g.blurb}</span></button>)}</div>
    </section>; })}</div>;
}
