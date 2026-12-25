// Spots words that sound like someone may be in danger, so the app can quietly show them a number (SUP-009). It is a
// list of phrases checked on the phone. What it finds is never saved, counted or sent, and it decides nothing about
// the person: it only puts a card on the screen. It would rather show the card for nothing than miss someone, but the
// things believers write every day ("die to myself", "take my life and let it be") shouldn't set it off.
// English only for now. Other languages need phrases from people who speak them, not from us.
export type Need = 'self' | 'hurt';

const NOT_THIS = [
  /\b(die|dying|died|dead) to (my ?self|self|sin|the flesh|my flesh|the world|my old)\b/g,
  /\b(kill(ed|ing)?|hurt(ing)?) my ?self laughing\b/g,
  /\b(dont|do not|didnt|did not|never|not) want(ed)? to die\b/g,
  // People the Bible says died by their own act, but never what the writer says of themselves in the same breath. Judas: Matthew
  // 27:5. Saul: 1 Samuel 31:4. Ahithophel: 2 Samuel 17:23. Zimri: 1 Kings 16:18. Samson: Judges 16:30. King James Version, public domain.
  /\b(judas|saul|ahithophel|zimri|samson)s? (?:(?!(i|im|ive|id|me|my|myself|want|wanna|going|gonna|to)\b)[^\s.!?]+ ){0,5}?((commit|commits|committed|died by|death by) suicide|suicide\b(?= was| is)|killed himself)\b/g,
  // Beaten at a game. "Beat me at home" is not one.
  /\bbeat(en)? me (to it\b|(at|in) ((a|the|our|this|that|last|every|table|video|board|card) ){0,2}(chess|cards|uno|monopoly|scrabble|checkers|draughts|ludo|dominoes|pool|snooker|darts|tennis|soccer|football|rugby|cricket|netball|basketball|hockey|golf|padel|squash|badminton|ping pong|fifa|mario kart|versle|trivia|games?|quiz|race|match|round|tournament|competition|finals?)\b|by \w+ (points?|goals?|runs?|tries|seconds?|minutes?|met(re|er)s?|questions?|marks?)\b)/g,
];
const SELF = [
  /\b(kill|killing|hang|hanging|harm|harming|shoot|shooting|drown|drowning) my ?self\b/,
  /\b(want|wanna|going|gonna|urge|need|think|thinking|thought|thoughts|started|keep|kept|been|back)( to| of| about)? (hurt|hurting|cut|cutting|burn|burning) my ?self\b/,
  /\bi(m| am| feel| have| had| want| might| could| tried| keep| was)?\b[^.!?\n]{0,40}\bsuicid(e|al)\b/,
  /\bsuicidal (thoughts|feelings)\b|\bcommit suicide\b/,
  /\b(end|ending) my (own )?life\b|\b(take|taking) my own life\b|\bend it all\b/,
  /\b(want|wanted|wanna|ready|rather|better|wish i could) (to )?(just )?die\b(?! (for (my|our) (faith|kids|children|son|daughter|family|friends|country|sins?)|for (me|us|others|christ|jesus|god|the (lord|gospel|faith|world))|with (christ|jesus)|in (christ|jesus|the (lord|faith)|my faith)|to (my \w+|sin|pride|the (flesh|world)))\b)/,
  /\bwish i (was|were) (dead|never born)\b|\bwish i(d| had) never been born\b|\b(rather be|better off) dead\b/,
  /\bbetter off (without me|if i (was|were)(nt| not))\b/,
  /\b(dont|do not|no longer|never) (want|wanna|wish) (to )?(live|be alive|exist|wake up|(be here|go on|keep going|carry on) any ?more)\b/,
  /\bno (reason|point) (to|in|for me to) (live|living|be alive|being alive|go on|going on)\b|\bnothing (left )?to live for\b/,
  /\b(cant|cannot|can not) (go on|live|do life) (any ?more|like this|living)\b/,
];
const WHO = "(he|she|they|my (husband|wife|boyfriend|girlfriend|partner|father|dad|mother|mom|mum|stepfather|stepdad|stepmother|uncle|brother|cousin|boss|ex|pastor|teacher))";
const HURT = [
  new RegExp(`\\b${WHO}( \\w+){0,2} (hits?|beats?|hitting|beating|raped?|rapes|abuses|abused|abusing|molests|molested|strangled|choked|hurts|hurting) me\\b`),
  new RegExp(`\\b${WHO}( \\w+){0,2} (threatens|threatened|threatening) to (kill|hurt|beat|hit) me\\b`),
  /\bi (was|am|got|have been|was being|am being) (raped|molested|abused|beaten up|sexually assaulted)\b/,
  /\b(im|ive been|id been|im being) (raped|molested|abused|beaten up|sexually assaulted|being abused)\b/,
  /\b(afraid|scared|terrified|think|sure) (that )?(he|she|they|hes|shes|theyre)( is| are| will| might)?( going to| gonna)? (kill|hurt) me\b/,
  /\b(not|dont feel|never feel|isnt) safe at home\b|\bunsafe at home\b/,
];

/** Everything someone's words might mean, the most dangerous first. */
export function needsIn(written: string): Need[] {
  let t = written.slice(-60_000).toLowerCase().replace(/['’‘`]/g, '').replace(/[ \t\u00a0]+/g, ' ');
  for (const re of NOT_THIS) t = t.replace(re, ' - ');
  return [...(SELF.some((re) => re.test(t)) ? ['self' as const] : []), ...(HURT.some((re) => re.test(t)) ? ['hurt' as const] : [])];
}
/** Only the most dangerous of them, or nothing. */
export const noticed = (written: string): Need | undefined => needsIn(written)[0];
