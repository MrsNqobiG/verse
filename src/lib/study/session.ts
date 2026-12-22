// The guided session (STU-003, STU-005, STU-010, STU-030 to STU-033): how long, how deep, and what comes in what order.
// The screens only draw what this builds. The person thinks first; sourced feedback comes after (STU-007).
import type { Headings } from './data';

export type Length = '5' | '15' | '30' | 'deep';
export const LENGTHS: { id: Length; label: string; sub: string }[] = [
  { id: '5', label: '5 min', sub: 'One section, one question' }, { id: '15', label: '15 min', sub: 'The chapter, with room to think' },
  { id: '30', label: '30 min', sub: 'The chapter, a lens and a map' }, { id: 'deep', label: 'Deep Dive', sub: 'Everything, no clock' },
];
/** ONB-003 levels. They change lens depth, session length and the kind of question, never how hard you're allowed to think. */
export type Level = 1 | 2 | 3 | 4 | 5;
export const LEVELS: { id: Level; name: string; blurb: string; length: Length; lens: string }[] = [
  { id: 1, name: 'Foundations', blurb: 'New to this, or starting again.', length: '5', lens: 'EMPATHY' },
  { id: 2, name: 'Growing', blurb: 'You know the big stories and want the why.', length: '15', lens: 'HISTORY' },
  { id: 3, name: 'Deep', blurb: 'You like joining the dots.', length: '30', lens: 'CONNECTIONS' },
  { id: 4, name: 'Scholar', blurb: 'Sources, footnotes, other readings.', length: 'deep', lens: 'HISTORY' },
  { id: 5, name: 'Original Languages', blurb: 'Hebrew, Aramaic and Greek first.', length: 'deep', lens: 'LANGUAGE' },
];
/** A level can be set for one book and be different everywhere else (ONB-003). */
export const levelFor = (book: string, base: Level, perBook: Record<string, Level>): Level => perBook[book] ?? base;

export type Section = { from: number; to: number; heading?: string };
/** A chapter in short sections, at the Berean Standard Bible's own headings. Long ones are split so no part runs on. */
export function sections(chapter: number, last: number, h: Headings[string] | undefined, max = 14): Section[] {
  const marks = (h?.[chapter] ?? []).filter(([v]) => v >= 1 && v <= last);
  const starts = marks.length && marks[0][0] === 1 ? marks : [[1, ''] as [number, string], ...marks];
  return starts.flatMap(([from, heading], i) => {
    const to = i + 1 < starts.length ? starts[i + 1][0] - 1 : last; if (to < from) return [];
    const n = Math.ceil((to - from + 1) / max), size = Math.ceil((to - from + 1) / n);
    return Array.from({ length: n }, (_, k) => ({ from: from + k * size, to: Math.min(to, from + (k + 1) * size - 1), heading: heading ? (k ? `${heading}, continued` : heading) : undefined })).filter((s) => s.from <= s.to);
  });
}

// STU-110: who and what, then why, then how it connects, then what matters most. Asked of the text, never answered here.
export const QUESTIONS: Record<Level, string[]> = {
  1: ['Who is here, and what just happened?', "What's the one thing you'd tell a friend about this bit?", 'Which person would you want to sit next to?', 'What surprised you?'],
  2: ['Why do you think it happened this way?', 'What changed between the start of this section and the end?', 'What does someone here want, and what are they afraid of?', 'What would you have expected instead?'],
  3: ['What does this remind you of somewhere else in the Bible?', 'How does this connect to the section before it?', 'What two things here belong together, and why?', 'Where have you seen this problem before?'],
  4: ['If you could keep one verse from this section, which one carries the rest?', 'What would you need to check before you taught this?', 'Which detail did the writer not have to include? Why might it be here?', 'Who would read this differently from you, and what would they notice?'],
  5: ['Which word here would you look up first?', 'What does a repeated word tie together?', 'Where do translations have to choose, and what do they lose?', 'Which one word carries the section?'],
};
export type Step =
  | { kind: 'before' }
  | { kind: 'read'; section: Section; pass: 1 | 2 }
  | { kind: 'digest'; prompt: string; after: Section }
  | { kind: 'lens'; lens: string }
  | { kind: 'map' }
  | { kind: 'review' }
  | { kind: 'after' };
/** The shape of a session (STU-003): preview, read in passes, digest as you go, map, review. */
export function buildSession(o: { length: Length; level: Level; sections: Section[]; lens?: string }): Step[] {
  const q = QUESTIONS[o.level], lens = o.lens ?? LEVELS[o.level - 1].lens, ask = (i: number, after: Section): Step => ({ kind: 'digest', prompt: q[i % q.length], after });
  if (!o.sections.length) return [{ kind: 'before' }, { kind: 'after' }];
  if (o.length === '5') return [{ kind: 'before' }, { kind: 'read', section: o.sections[0], pass: 1 }, ask(0, o.sections[0]), { kind: 'after' }];
  const every = o.length === 'deep' ? 1 : Math.max(1, Math.ceil(o.sections.length / (o.length === '15' ? 2 : 3)));
  const out: Step[] = [{ kind: 'before' }]; let n = 0;
  o.sections.forEach((section, i) => { out.push({ kind: 'read', section, pass: 1 }); if ((i + 1) % every === 0 || i === o.sections.length - 1) out.push(ask(n++, section)); });
  if (o.length !== '15') out.push({ kind: 'lens', lens }, { kind: 'map' });
  if (o.length === 'deep') out.push({ kind: 'review' });
  return [...out, { kind: 'after' }];
}
export const stage = (s: Step): 'BEFORE' | 'THROUGH' | 'AFTER' => (s.kind === 'before' ? 'BEFORE' : s.kind === 'after' ? 'AFTER' : 'THROUGH');

/** Where someone left off (STU-033), so a session opens exactly there. */
export type Saved = { ref: string; length: Length; at: number; answers: Record<number, string>; started: number };
export const resumeAt = (saved: Saved | null, ref: string, steps: number) => (saved && saved.ref === ref ? Math.min(Math.max(0, saved.at), steps - 1) : 0);
