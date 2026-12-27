// Turns what a phone heard into a verse or a command (ARC-008, BIB-033). Phones write "John three sixteen", "John 316",
// "first Corinthians 13 verses 4 to 7" or "acts to 38" for the same kind of thing; this reads all of them. Pure, unit tested.
import { BOOKS } from './bible';

const UNITS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
/** Words phones write when they mishear a number. Only read this way straight after a book or another number. */
const SOUNDS_LIKE: Record<string, number> = { won: 1, too: 2, tu: 2, tree: 3, free: 3, for: 4, fore: 4, ate: 8, oh: 0, o: 0 };
const ORDINAL: Record<string, string> = { first: '1', '1st': '1', one: '1', won: '1', i: '1', second: '2', '2nd': '2', two: '2', ii: '2', third: '3', '3rd': '3', three: '3', iii: '3' };
/** Other names for books, and what phones tend to write for them. */
const ALIAS: Record<string, string> = {
  psalm: 'Psalms', palms: 'Psalms', palm: 'Psalms', sam: 'Psalms', proverb: 'Proverbs', 'song of songs': 'Song of Solomon', 'songs of solomon': 'Song of Solomon', revelations: 'Revelation',
  jon: 'John', joan: 'John', johns: 'John', marc: 'Mark', marks: 'Mark', look: 'Luke', luc: 'Luke', axe: 'Acts', ax: 'Acts', act: 'Acts', roman: 'Romans', romance: 'Romans', jobe: 'Job', jobs: 'Job',
  mathew: 'Matthew', matthews: 'Matthew', philippines: 'Philippians', philippine: 'Philippians', filipinos: 'Philippians', collisions: 'Colossians', collosians: 'Colossians', effusions: 'Ephesians', galatian: 'Galatians',
  hebrew: 'Hebrews', phoebe: 'Philemon', isiah: 'Isaiah', 'i say a': 'Isaiah', genesys: 'Genesis', nahom: 'Nahum', 'hey guy': 'Haggai', jewel: 'Joel', rude: 'Jude',
};
const NAMES = new Map<string, string>([...BOOKS.map(([b]) => [b.toLowerCase(), b] as const), ...Object.entries(ALIAS)]);

/** How many letters differ, stopping early once it is more than `max`. */
function apart(a: string, b: string, max: number) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); row = next; }
  return row[b.length];
}
function bookFrom(words: string[]): string | null {
  if (words.slice(1).some((x) => /\d/.test(x))) return null; // a digit after the first word is a chapter, never part of a name
  const w = words.length > 1 && ORDINAL[words[0]] ? [ORDINAL[words[0]], ...words.slice(1)] : words, said = w.join(' ');
  if (NAMES.has(said)) return NAMES.get(said)!;
  const numbered = /^[123] /.test(said), max = said.length >= 8 ? 2 : said.length >= 6 ? 1 : 0;
  if (!max) return null;
  const near = BOOKS.map(([b]) => ({ b, d: /^[123] /.test(b) === numbered && (!numbered || b[0] === said[0]) ? apart(said, b.toLowerCase(), max) : 99 })).filter((x) => x.d <= max).sort((a, b) => a.d - b.d);
  return near.length && (near.length === 1 || near[0].d < near[1].d) ? near[0].b : null;
}

/** Reads the words after the book as groups of numbers: chapter, then verse, then end verse. Null if anything else is in there. */
function numbersFrom(words: string[]): { groups: number[][]; range: number[] | null } | null {
  const groups: number[][] = [[]]; let range: number[] | null = null;
  const into = () => range ?? groups[groups.length - 1];
  for (let i = 0; i < words.length; i++) {
    const w = words[i], t = TENS.indexOf(w), u = UNITS.indexOf(w), list = into();
    if (/^\d+$/.test(w)) list.push(+w);
    else if (t >= 0) { const n = UNITS.indexOf(words[i + 1] ?? ''); if (n >= 1 && n <= 9) { list.push((t + 2) * 10 + n); i++; } else list.push((t + 2) * 10); }
    else if (w === 'hundred' && list.length) { let n = list.pop()! * 100; if (words[i + 1] === 'and') i++; const rest = numbersFrom(words.slice(i + 1, i + 3)) ?? numbersFrom(words.slice(i + 1, i + 2)); const add = rest?.groups[0][0]; if (add && add < 100 && !rest.range) { n += add; i += TENS.includes(words[i + 1]) && add % 10 ? 2 : 1; } list.push(n); }
    else if (u >= 0) list.push(u);
    else if (w === 'a' && words[i + 1] === 'hundred') list.push(1);
    else if (['chapter', 'chapters', 'and'].includes(w)) continue;
    else if (['verse', 'verses', 'vs', 'v', ':'].includes(w)) { if (list.length && !range) groups.push([]); }
    else if (['to', 'through', 'thru', 'till', 'until', '-'].includes(w)) { if (list.length && words[i + 1]) range = []; else if (w === 'to') list.push(2); else return null; }
    else if (w in SOUNDS_LIKE) list.push(SOUNDS_LIKE[w]);
    else return null;
  }
  return { groups: groups.filter((g) => g.length), range: range?.length ? range : null };
}
const join = (n: number[]) => +n.join(''); // "one oh five" is 105

function place(book: string, groups: number[][], range: number[] | null): string | null {
  const most = BOOKS.find(([b]) => b === book)![1];
  let [chapter, verse]: (number | undefined)[] = groups.length > 1 ? [join(groups[0]), join(groups[1])] : [];
  if (groups.length === 1) {
    const g = groups[0];
    if (most === 1) [chapter, verse] = g.length > 1 ? [1, join(g.slice(1))] : [1, g[0] === 1 ? undefined : g[0]]; // Jude 3 is Jude 1:3
    else if (g.length > 1) {
      // "Psalm one nineteen" is 119, not 1:19: Psalm 1 has six verses.
      const cut = book === 'Psalms' && g[0] === 1 && (g[1] === 0 || g[1] > 6) ? (g[1] === 0 ? 3 : 2) : 1;
      chapter = join(g.slice(0, cut)); verse = g.length > cut ? join(g.slice(cut)) : undefined;
    } else if (g[0] <= most) chapter = g[0];
    else { // written as one number: "John 316"
      const s = String(g[0]), cuts = book === 'Psalms' ? [2, 3, 1] : [1, 2];
      const cut = cuts.find((c) => c < s.length && s[c] !== '0' && +s.slice(0, c) >= 1 && +s.slice(0, c) <= most && +s.slice(c) <= 176);
      if (cut) { chapter = +s.slice(0, cut); verse = +s.slice(cut); }
    }
  }
  if (!chapter || chapter > most || (verse !== undefined && (verse < 1 || verse > 176))) return null;
  const end = verse && range ? join(range) : 0;
  return `${book} ${chapter}${verse ? `:${verse}${end > verse && end <= 176 ? `-${end}` : ''}` : ''}`;
}

export const clean = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/(\d)\s*[:.]\s*(\d)/g, '$1 : $2').replace(/(\d)\s*[-–]\s*(\d)/g, '$1 - $2').replace(/[^a-z0-9:\s-]/g, '').replace(/([a-z])-([a-z])/g, '$1 $2').split(/\s+/).filter(Boolean);
const LEAD = /^(um|uh|er|please|okay|ok|hey|gabr|can you|could you|open|go to|turn to|take me to|read me|read|show me|show|find me|find|search for|search|look up|the book of|book of|the gospel of|gospel of|the|st|saint)\s+/;
const trimLead = (words: string[]) => { let s = words.join(' '); for (let p = ''; p !== s;) { p = s; s = s.replace(LEAD, ''); } return s.split(' ').filter(Boolean); };

/** "john three sixteen" becomes "John 3:16". Null when it isn't a passage, so it can be searched as words instead. */
export function spokenRef(said: string): string | null {
  const all = clean(said);
  for (const words of [trimLead(all), all]) for (let n = Math.min(4, words.length - 1); n >= 1; n--) {
    const book = bookFrom(words.slice(0, n)); if (!book) continue;
    const nums = numbersFrom(words.slice(n).filter((w) => w !== 'please')); if (!nums?.groups.length) continue;
    const ref = place(book, nums.groups, nums.range); if (ref) return ref;
  }
  return null;
}

/** Of the phone's guesses, the first that is a real passage; otherwise its best guess, tidied. */
export function bestHeard(guesses: string[]): string {
  for (const g of guesses) { const r = spokenRef(g); if (r) return r; }
  return (guesses[0] ?? '').trim().replace(/[.,!?]+$/, '');
}

export type Command = { go: string } | { sound: boolean } | { stop: true } | { say: string };
const PLACES: [RegExp, string][] = [[/^(today|home|my day)$/, '/today'], [/^(the )?bible$/, '/bible'], [/^(study|bible study)$/, '/study'], [/^(content|music|videos?|watch|podcasts?)$/, '/content'], [/^(play|games?)$/, '/connect/play'],
  [/^(connect|prayer|prayers|the prayer wall|prayer wall)$/, '/connect'], [/^(prayer room)$/, '/connect/room'], [/^(verse drop)$/, '/connect/drop'], [/^(search)$/, '/search'], [/^(settings|my profile|profile|you)$/, '/you'],
  [/^(get )?help now$|^get help$|^i need help$|^(talk to|i need to talk to) someone$|^helplines?$/, '/help']];
/** What a voice command asks for. Anything unknown is passed on for the open screen to try ("next chapter"). */
export function commandFor(said: string): Command {
  const s = clean(said).join(' '), bare = s.replace(/^(please |hey |gabr )+/, '').replace(/^(open|go to|go|show me|show|take me to)\s+/, '').replace(/\s+please$/, '');
  const sound = s.match(/\b(?:turn )?sounds? (on|off)\b|\bturn (on|off) (?:the )?sounds?\b/); if (sound) return { sound: (sound[1] ?? sound[2]) === 'on' };
  if (/^(stop|quiet|stop reading|stop talking|be quiet)$/.test(bare)) return { stop: true };
  const place = PLACES.find(([r]) => r.test(bare)); if (place) return { go: place[1] };
  const ref = spokenRef(said); if (ref) return { go: `/bible?ref=${encodeURIComponent(ref)}` };
  return { say: s };
}
