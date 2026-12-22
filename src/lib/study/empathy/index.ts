// The Empathy lens (STU-043 and STU-070 as revised by the user on 22 Dec 2026): Bible people as human beings. For each
// one: what the text says, what had shaped them, one way it might have felt, another way to see it, and what it cost.
// "shaped", "textSays", "cost" and "chain" may only say what the cited verses say. Only "imagine" and "otherWay" imagine,
// and they are labelled that way on screen. How to write one: docs/study-writing-guide.md. All drafts (PIPE-001).
import { BEGINNINGS } from './beginnings';
import { JACOBS_HOUSE } from './jacob';
import { LATER } from './later';
import type { Story } from './types';
import { NOTED } from '../passages';

export type { Story, Soul, Told } from './types';
export const STORIES: Story[] = [...BEGINNINGS, ...JACOBS_HOUSE, ...LATER];
export const storyFor = (book: string, chapter: number) => STORIES.find((s) => s.book === book && s.chapter === chapter);
export const EMPATHY_SOURCES = 'What the text says: King James Version, at the verses shown. What it might have felt like: imagined for this app, not recorded. To be reviewed by theology and psychology reviewers before it goes live.';

/** Every piece of writing in a story with the references that must carry it, for the quote check. */
export function claims(s: Story): { where: string; text: string; refs: string }[] {
  const out: { where: string; text: string; refs: string }[] = [];
  for (const p of s.people) {
    const at = `${s.book} ${s.chapter} · ${p.who}`;
    out.push({ where: at, text: p.textSays, refs: p.refs });
    for (const t of [...p.shaped, ...p.cost]) out.push({ where: at, ...t });
    for (const t of [...p.imagine, ...(p.otherWay ? [p.otherWay] : [])]) {
      const inline = [...t.matchAll(/\(([1-3]? ?[A-Z][A-Za-z ]+ \d+:[\d:–, ]+)\)/g)].map((m) => m[1]);
      out.push({ where: `${at} (imagined)`, text: t, refs: [p.refs, ...inline].join('; ') });
    }
  }
  for (const l of s.chain?.links ?? []) out.push({ where: `${s.book} ${s.chapter} · chain`, ...l });
  return out;
}
/** Quotation marks are only ever used for the words of the Bible. */
export const quotes = (t: string) => [...t.matchAll(/"([^"]+)"/g)].map((m) => m[1]);

/** Chapters with something hand-written, in Bible order as listed: the full notes first, then the Empathy stories. */
export const WRITTEN = [...NOTED, ...STORIES.filter((s) => !NOTED.some((n) => n.book === s.book && n.chapter === s.chapter)).map(({ book, chapter, title }) => ({ book, chapter, title }))];
