// Verse lookups for game content (GAM-007). kjv-cited.json holds exactly the KJV verses the content cites; it is
// rebuilt by `node scripts/game-verses.mjs` whenever content changes, and the tests fail if anything is missing.
import CITED from './kjv-cited.json';
import { quoteMatches } from '../bible';
const KJV = CITED as Record<string, string>;
/** "Judges 3:15" or "Acts 20:9–10" → the verse texts, or [] if a verse is missing. */
export function versesOf(ref: string): string[] {
  const m = ref.match(/^(.+) (\d+):(\d+)(?:–(\d+))?$/);
  if (!m) return [];
  const out: string[] = [];
  for (let v = +m[3]; v <= +(m[4] ?? m[3]); v++) { const t = KJV[`${m[1]} ${m[2]}:${v}`]; if (!t) return []; out.push(t); }
  return out;
}
export const textOf = (ref: string) => versesOf(ref).join(' ');
/** Does the quote appear in the cited verse(s)? */
export const quoteOk = (ref: string, quote: string) => { const t = textOf(ref); return !!t && quoteMatches(quote, t); };
/** Bible reader link for a reference. */
export const readHref = (ref: string) => `/bible?ref=${encodeURIComponent(ref.replace(/–\d+$/, ''))}`;
