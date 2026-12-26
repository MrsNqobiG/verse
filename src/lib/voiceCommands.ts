// What someone asked for by voice, given what is on the screen (ACC-003). Any control answers to its own name, so a new
// screen needs no list of commands. Pure, so every phrase on the help sheet is tested. The page itself is read in
// voiceScreen.ts, and places and verses in spoken.ts.
import { clean, commandFor } from './spoken';

/** A control as voice sees it: what it can be called, and whether its bare name is enough to press it. */
export type Named = { names: string[]; seen: boolean; on?: boolean };
export type Screen = { controls: Named[]; /** Which controls are the answers to the question on screen, in order. */ answers: number[]; /** Numbers now showing, in order. */ numbered: number[] | null };
export type Act = { press: number } | { choose: number[] } | { number: true } | { numbers: false } | { scroll: 'up' | 'down' | 'top' | 'bottom' } | { back: true } | { help: true } | { off: true }
  | { type: string } | { untype: true } | { go: string } | { say: string };

const DIGITS: Record<string, string> = { one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10', eleven: '11', twelve: '12' };
/** One spelling for what is heard and what is written, so "Let's play 2 rounds" and "lets play two rounds" match. */
export const flat = (s: string) => clean(s.replace(/&/g, ' and ').replace(/['’]/g, '')).map((w) => DIGITS[w] ?? w).filter((w) => w !== ':' && w !== '-').join(' ');

/** Talk nearby can match a one-word button. These do things that are hard to undo, that other people see, or that agree to something, so they need "press" first. */
const CAREFUL = /\b(delete|remove|leave|block|report|sign (in|out)|log out|clear|erase|send|post|submit|withdraw|end|call|confirm|publish|reset|start over|join|turn (on|off)|ban|suspend|share (to|with)|yes|agree|accept|allow|approve|continue)\b/;
/** What phones write for a letter said by itself. */
const LETTER: Record<string, number> = { a: 0, ay: 0, eh: 0, hey: 0, b: 1, be: 1, bee: 1, c: 2, see: 2, sea: 2, d: 3, dee: 3, e: 4, f: 5, '1': 0, '2': 1, to: 1, too: 1, '3': 2, '4': 3, for: 3, '5': 4, '6': 5 };
const NUMBER: Record<string, number> = { won: 1, to: 2, too: 2, tree: 3, free: 3, for: 4, fore: 4, ate: 8 };
const numberIn = (w: string) => /^\d+$/.test(w) ? Number(w) : NUMBER[w] ?? 0;

/** Places with no tab of their own. The tabs, Search and the rest are in spoken.ts. */
const ROOMS: [RegExp, string][] = [[/^(my )?journals?$/, '/study/journals'], [/^(my )?(memory )?cards$/, '/study/cards'], [/^(my )?(reading )?plans?$/, '/study/plans'], [/^(my )?planner$/, '/study/planner'],
  [/^(my )?sermon notes?$/, '/study/sermon'], [/^(my )?partners?$/, '/connect/partners'], [/^(the )?arena$/, '/connect/arena'], [/^(my )?notifications?$/, '/notifications']];
const TO = /^(open|go to|go|show me|show|take me to) /;

/** Ordinary words for buttons whose names differ from screen to screen. */
const ALSO: [RegExp, RegExp][] = [
  [/^draw (a |the )?lots?$/, /\bdraw\b.*\blots?\b/], [/^share( (this|it))?$/, /^share\b(?! (to|with)\b)/], [/^(i prayed|pray for (this|it|them)|pray)$/, /^(i prayed|pray$|pray for)/],
  [/^(listen|read (this |it )?(aloud|out loud|to me))$/, /^listen( to .+)?$/], [/^next( one)?$/, /^next\b/], [/^(previous|previous one)$/, /^previous\b/],
];

const FIXED: [RegExp, Act][] = [
  [/^(what can i say|voice commands|show commands|voice help)$/, { help: true }],
  [/^(voice (control )?off|(turn|switch) off voice( control)?|(turn|switch) voice( control)? off|stop voice control|(mic|microphone) off)$/, { off: true }],
  [/^(show )?numbers( on)?$/, { number: true }], [/^((hide|clear) (the )?numbers|numbers off)$/, { numbers: false }],
  [/^(scroll|page) down$/, { scroll: 'down' }], [/^(scroll|page) up$/, { scroll: 'up' }], [/^(scroll |go )?to (the )?top$/, { scroll: 'top' }], [/^(scroll |go )?to (the )?bottom$/, { scroll: 'bottom' }],
  [/^scratch that$/, { untype: true }],
];
const PRESS = /^(press|tap|click|choose|pick|select|push|tick|open|(?:turn|switch) (?:on|off)) (?:on )?(?:the )?(.+)$/;
const KIND = / (button|link|switch|tab|box|field)$/;

const pick = (found: number[]): Act | null => found.length === 1 ? { press: found[0] } : found.length ? { choose: found } : null;
const called = (screen: Screen, test: (name: string) => boolean, seen: boolean) => screen.controls.flatMap((c, i) => (!seen || c.seen) && c.names.some(test) ? [i] : []);

/** Finds what a name belongs to: the whole name first, then how it starts, then words inside it. What is on screen beats what is further down. */
function find(screen: Screen, name: string): number[] {
  const safe = (n: string) => !CAREFUL.test(n) || CAREFUL.test(name); // "press account" is not enough for "Delete my account"
  const starts = (n: string) => n.startsWith(`${name} `) && safe(n), within = (n: string) => ` ${n} `.includes(` ${name} `) && !CAREFUL.test(n);
  for (const test of [(n: string) => n === name, starts, within]) for (const seen of [true, false]) { const f = called(screen, test, seen); if (f.length) return f; }
  return [];
}

/**
 * Turns the phone's guesses at what was said into one act, or null when it was a place, a verse or just talk.
 * Clear requests are tried on every guess before looser ones, so a poor first guess can't beat a good second one.
 */
export function understand(guesses: string[], screen: Screen): Act | null {
  const said = guesses.map((g) => ({ raw: g.trim(), s: flat(g).replace(/^(please |hey )+/, '').replace(/ please$/, '') })).filter((g) => g.s);
  const first = (f: (g: { raw: string; s: string }) => Act | null) => { for (const g of said) { const a = f(g); if (a) return a; } return null; };
  const elsewhere = (s: string) => TO.test(s) && !('say' in commandFor(s));
  return first(({ s }) => FIXED.find(([r]) => r.test(s))?.[1] ?? null)
    ?? first(({ raw }) => { const m = raw.match(/^type[,:]?\s+(.+)$/i); return m ? { type: m[1] } : null; })
    ?? first(({ s }) => { const m = s.match(/^(?:answer|option|letter) (?:number |letter )?(\w+)$/); if (!m || !(m[1] in LETTER)) return null;
      const at = screen.answers[LETTER[m[1]]]; return at === undefined ? { say: screen.answers.length ? 'That answer isn’t here.' : 'There’s no question to answer on this screen.' } : { press: at }; })
    ?? first(({ s }) => {
      const m = s.match(/^(number |press |press number )?(\w+)$/); if (!m || !screen.numbered) return null;
      // By itself, only a plain number counts: "to" and "for" are in every other sentence.
      const n = m[1] ? numberIn(m[2]) : /^\d+$/.test(m[2]) ? Number(m[2]) : 0, at = screen.numbered[n - 1]; if (at === undefined) return null;
      return !m[1] && screen.controls[at]?.names.some((x) => CAREFUL.test(x)) ? { say: `To press that one, say “number ${n}”.` } : { press: at };
    })
    // A bare name presses only what can be seen, and only when it is the whole of what was said.
    ?? first(({ s }) => { if (elsewhere(s)) return null; const f = called(screen, (n) => n === s, true); if (!f.length) return null; return CAREFUL.test(s) ? { say: `To press “${s}”, say “press ${s}”.` } : pick(f); })
    ?? first(({ s }) => /^(go )?back$/.test(s) ? pick(called(screen, (n) => n === 'back', false)) ?? { back: true } : null)
    ?? first(({ s }) => { const to = s.replace(TO, ''), r = ROOMS.find(([x]) => x.test(to)); return r && to !== s ? { go: r[1] } : null; })
    ?? first(({ s }) => { const a = ALSO.find(([x]) => x.test(s)); return a ? pick(called(screen, (n) => a[1].test(n), true)) ?? pick(called(screen, (n) => n === s, false)) ?? pick(called(screen, (n) => a[1].test(n), false)) : null; })
    ?? first(({ s }) => {
      const m = s.match(PRESS); if (!m || elsewhere(s) || 'sound' in commandFor(s)) return null;
      const whole = find(screen, m[2]), f = whole.length ? whole : find(screen, m[2].replace(KIND, '')); if (!f.length) return null;
      const want = /^(turn|switch) (on|off)$/.exec(m[1])?.[2]; if (!want) return pick(f);
      const sw = f.filter((i) => screen.controls[i].on !== undefined); if (!sw.length) return null; const change = sw.filter((i) => screen.controls[i].on !== (want === 'on'));
      return change.length ? pick(change) : { say: `That’s already ${want}.` };
    })
    // Asked for by name and not here: say so. "Open" is left out, since people say it about other things.
    ?? first(({ s }) => { const m = s.match(PRESS); return m && !/^(open|turn|switch|pick|push)/.test(m[1]) && m[2].split(' ').length < 6 ? { say: `Nothing here is called “${m[2]}”. Say “show numbers” to pick by number.` } : null; });
}

/** The help sheet. The test says every one of these to understand() or commandFor(), so nothing here can be untrue. */
export const SAYINGS: { title: string; say: [string, string][] }[] = [
  { title: 'Press anything', say: [['the name of a button', 'Presses it, if you can see it'], ['press share', 'Finds it anywhere on the screen'], ['show numbers', 'Puts a number on everything you can press'], ['number three', 'Presses that one'], ['turn on larger text', 'Works for any switch']] },
  { title: 'Get around', say: [['go to Bible', 'Or Today, Study, Content, Connect, Search, Settings'], ['open journal', 'Or plans, planner, cards, sermon notes, partners, arena'], ['go back', 'One screen back'], ['scroll down', 'Or scroll up, to the top, to the bottom'], ['close', 'Shuts what’s open']] },
  { title: 'Read the Bible', say: [['Romans eight twenty eight', 'Opens any verse'], ['next chapter', 'Or previous chapter'], ['next verse', 'Or previous verse'], ['verse twelve', 'Goes to it in this chapter'], ['listen', 'Reads the chapter out loud'], ['stop', 'Stops anything playing']] },
  { title: 'Play and pray', say: [['answer B', 'Or the answer itself'], ['draw a lot', 'In games that use lots'], ['pray for this', 'On the Prayer Wall'], ['share', 'Shares what’s on screen']] },
  { title: 'Write', say: [['type Lord, thank you for today', 'Writes in the box you’re in'], ['scratch that', 'Takes back the last thing you typed']] },
  { title: 'Finish', say: [['sounds off', 'Or sounds on'], ['voice off', 'Turns the microphone off. Turning it on again takes a tap'], ['what can I say', 'Opens this list']] },
];
