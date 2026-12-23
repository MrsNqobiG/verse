// Smart Memory Cards (STU-016). Three right in a row: offer to join the card to a related one, and the person writes the
// question that links them. Three wrong in a row: go deeper, or let it go. About 150 reviews a week, then a nudge towards
// understanding instead of more cards.
export type Day = string;
export type Card = { id: string; ref: string; front: string; due: Day; every: number; right: number; wrong: number; seen: number; joined?: string };
export const WEEK_CAP = 150;
export const newCard = (ref: string, today: Day, front = ''): Card => ({ id: `${ref}|${front}`, ref, front, due: today, every: 0, right: 0, wrong: 0, seen: 0 });
/** How a card names its verse. Every screen that adds one uses this, so the same verse is always the same card. */
export const cardRef = (r: { book: string; chapter: number; verse?: number; verseEnd?: number }) => `${r.book} ${r.chapter}${r.verse ? `:${r.verse}${r.verseEnd ? `-${r.verseEnd}` : ''}` : ''}`;
/** The deck with a verse added, or null when it's already there. */
export const withCard = (cards: Card[], ref: string, today: Day): Card[] | null => { const c = newCard(ref, today); return cards.some((x) => x.id === c.id) ? null : [...cards, c]; };
const add = (d: Day, n: number) => { const [y, m, k] = d.split('-').map(Number); const x = new Date(Date.UTC(y, m - 1, k + n)); return x.toISOString().slice(0, 10); };

/** Mark a card. Right: the gap grows (1, 3, 7, then about double, up to half a year). Not yet: back tomorrow. */
export function review(c: Card, ok: boolean, today: Day): Card {
  const every = ok ? (c.every < 1 ? 1 : c.every < 3 ? 3 : c.every < 7 ? 7 : Math.min(180, Math.round(c.every * 2.2))) : 0;
  return { ...c, every, due: add(today, Math.max(1, every)), right: ok ? c.right + 1 : 0, wrong: ok ? 0 : c.wrong + 1, seen: c.seen + 1 };
}
export const due = (cards: Card[], today: Day) => cards.filter((c) => c.due <= today).sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : a.every - b.every));
/** What to offer after an answer. */
export const suggestion = (c: Card): 'join' | 'deeper' | null => (c.wrong >= 3 && c.wrong % 3 === 0 ? 'deeper' : c.right >= 3 && c.right % 3 === 0 && !c.joined ? 'join' : null);
/** Two cards become one, held together by the question the person wrote. */
export function join(a: Card, b: Card, question: string, today: Day): Card {
  return { ...newCard(`${a.ref}; ${b.ref}`, today, question.trim()), every: Math.min(a.every, b.every), joined: `${a.id} + ${b.id}` };
}
/** Reviews done in the last seven days, today included. `log` maps a day to a count. */
export const thisWeek = (log: Record<Day, number>, today: Day) => Array.from({ length: 7 }, (_, i) => log[add(today, -i)] ?? 0).reduce((a, b) => a + b, 0);
/** The verse with some words hidden, so there's something to reach for. The first letter stays as a hint. */
export function hide(text: string, level: number): { word: string; hidden: boolean }[] {
  const step = level <= 0 ? 0 : level === 1 ? 4 : level === 2 ? 2 : 1;
  return text.split(/\s+/).filter(Boolean).map((word, i) => ({ word, hidden: step > 0 && i % step === step - 1 && /[A-Za-z]{2}/.test(word) }));
}
