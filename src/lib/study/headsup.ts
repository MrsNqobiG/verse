// Heads-ups before hard passages (STU-122). Optional, and only ever a sentence about what's there: no detail, no verdict
// on whether to read it. The list is a draft made by reading the chapters; a reviewer should add to it.
type Kind = 'killing' | 'war' | 'rape' | 'suicide' | 'despair' | 'child' | 'abuse' | 'cruelty' | 'spirits' | 'images';
const SAY: Record<Kind, string> = {
  killing: 'someone is killed', war: 'war and mass killing', rape: 'rape or sexual violence', suicide: 'suicide', despair: 'someone who wants to die, or feels abandoned',
  child: 'children being harmed or killed', abuse: 'people being mistreated by someone with power over them', cruelty: 'torture or an execution', spirits: 'evil spirits', images: 'violent or sexual pictures used to make a point',
};
const LIST: Record<string, Record<number, Kind[]>> = {
  Genesis: { 4: ['killing'], 7: ['killing'], 16: ['abuse'], 19: ['rape', 'killing'], 21: ['despair', 'child'], 22: ['child'], 34: ['rape', 'killing'], 37: ['abuse'], 39: ['abuse'] },
  Exodus: { 1: ['child', 'abuse'], 12: ['child'], 32: ['killing'] },
  Numbers: { 25: ['killing'], 31: ['war', 'child'] }, Deuteronomy: { 20: ['war'], 22: ['rape'], 28: ['war', 'child'] },
  Joshua: { 6: ['war'], 7: ['killing', 'child'], 8: ['war'], 10: ['war'], 11: ['war'] },
  Judges: { 1: ['war', 'cruelty'], 3: ['killing'], 4: ['killing', 'war'], 5: ['killing'], 9: ['killing', 'suicide'], 11: ['child', 'war'], 16: ['cruelty', 'suicide'], 19: ['rape', 'killing'], 20: ['war', 'rape'], 21: ['war', 'abuse'] },
  '1 Samuel': { 15: ['war', 'child'], 16: ['spirits'], 18: ['abuse'], 22: ['killing'], 31: ['suicide', 'war'] },
  '2 Samuel': { 11: ['abuse', 'killing'], 12: ['child'], 13: ['rape', 'killing'], 17: ['suicide'], 18: ['killing'], 21: ['killing'] },
  '1 Kings': { 3: ['child'], 16: ['suicide', 'killing'], 19: ['despair'], 21: ['killing'] },
  '2 Kings': { 2: ['child'], 6: ['child', 'war'], 9: ['killing'], 10: ['killing', 'child'], 15: ['war', 'child'], 25: ['cruelty', 'war'] },
  Esther: { 7: ['cruelty'], 9: ['war'] }, Job: { 1: ['child', 'killing'], 2: ['despair'], 3: ['despair'], 7: ['despair'], 10: ['despair'] },
  Psalms: { 22: ['despair', 'cruelty'], 88: ['despair'], 137: ['child', 'war'] },
  Isaiah: { 13: ['war', 'child', 'rape'] }, Jeremiah: { 19: ['child', 'war'], 20: ['despair', 'cruelty'], 38: ['cruelty'], 39: ['war', 'cruelty'] },
  Lamentations: { 1: ['despair', 'war'], 2: ['child', 'war'], 3: ['despair'], 4: ['child', 'war'], 5: ['rape', 'war'] },
  Ezekiel: { 9: ['war', 'child'], 16: ['images', 'child'], 23: ['images', 'child'] }, Daniel: { 3: ['cruelty'], 6: ['cruelty'] },
  Hosea: { 2: ['images'], 13: ['war', 'child'] }, Jonah: { 4: ['despair'] }, Nahum: { 3: ['war', 'images', 'child'] }, Zechariah: { 14: ['war', 'rape'] },
  Matthew: { 2: ['child'], 8: ['spirits'], 14: ['killing'], 26: ['despair'], 27: ['cruelty', 'suicide'] },
  Mark: { 5: ['spirits'], 6: ['killing'], 9: ['spirits', 'child'], 15: ['cruelty'] },
  Luke: { 8: ['spirits'], 9: ['spirits'], 16: ['images'], 23: ['cruelty'] }, John: { 8: ['cruelty'], 19: ['cruelty'] },
  Acts: { 1: ['suicide'], 5: ['killing'], 7: ['killing'], 12: ['killing'], 16: ['suicide', 'spirits', 'cruelty'], 19: ['spirits'] },
  Revelation: { 6: ['war'], 9: ['war', 'spirits'], 12: ['spirits', 'child'], 14: ['images'], 16: ['war'], 17: ['images'], 18: ['images'], 19: ['war'] },
};
export const HEADS_UP_CHAPTERS = Object.entries(LIST).flatMap(([book, c]) => Object.keys(c).map((n) => ({ book, chapter: Number(n) })));
/** One plain sentence, or null when there's nothing to say. */
export function headsUp(book: string, chapter: number): string | null {
  const k = LIST[book]?.[chapter]; if (!k) return null;
  const parts = k.map((x) => SAY[x]), last = parts.pop()!;
  return `Heads-up: this chapter has ${parts.length ? `${parts.join('; ')}; and ${last}` : last}. Read it, skip it or save it for a day with company. All fine.`;
}
