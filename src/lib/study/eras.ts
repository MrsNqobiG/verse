// "Where am I?" (STU-044): the nine stretches of the Bible's story, and which one a chapter sits in. Dates are the same
// rough ones the world timeline uses, and carry its sources line.
export type Era = { name: string; ref?: string; from: number; to: number; about: string };
export const ERAS: Era[] = [
  { name: 'Patriarchs', ref: 'Genesis 12', from: -2000, to: -1550, about: 'Abraham, Isaac, Jacob and their complicated families.' },
  { name: 'Exodus', ref: 'Exodus 3', from: -1450, to: -1200, about: 'Out of Egypt, through the wilderness and into the land.' },
  { name: 'Judges', ref: 'Judges 2', from: -1380, to: -1050, about: 'No king yet. Tribes, trouble and unlikely rescuers.' },
  { name: 'Kings', ref: '1 Samuel 16', from: -1050, to: -586, about: 'Saul, David, Solomon, then two kingdoms and the prophets who spoke to them.' },
  { name: 'Exile', ref: 'Daniel 1', from: -605, to: -538, about: 'Jerusalem falls and its people are carried off to Babylon.' },
  { name: 'Return', ref: 'Ezra 1', from: -538, to: -430, about: 'Home again, and rebuilding from rubble.' },
  { name: 'Between the Testaments', from: -430, to: -6, about: 'The years between Malachi and Matthew. Greece, then Rome, took over the region.' },
  { name: 'Jesus', ref: 'Luke 2', from: -6, to: 33, about: 'His birth, life, death and rising again.' },
  { name: 'Early Church', ref: 'Acts 2', from: 30, to: 100, about: 'The news leaves Jerusalem and keeps going.' },
];
const IN: Record<string, number> = {
  Genesis: 0, Exodus: 1, Leviticus: 1, Numbers: 1, Deuteronomy: 1, Joshua: 1, Judges: 2, Ruth: 2, Lamentations: 4, Ezekiel: 4, Daniel: 4, Obadiah: 4,
  Ezra: 5, Nehemiah: 5, Esther: 5, Haggai: 5, Zechariah: 5, Malachi: 5, Matthew: 7, Mark: 7, Luke: 7, John: 7,
  ...Object.fromEntries(['1 Samuel', '2 Samuel', '1 Kings', '2 Kings', '1 Chronicles', '2 Chronicles', 'Psalms', 'Proverbs', 'Ecclesiastes', 'Song of Solomon', 'Isaiah', 'Jeremiah', 'Hosea', 'Joel', 'Amos', 'Jonah', 'Micah', 'Nahum', 'Habakkuk', 'Zephaniah'].map((b) => [b, 3])),
};
/** The era a chapter belongs to, or null where nobody can place it (the first chapters of Genesis, and Job). */
export function eraOf(book: string, chapter: number): number | null {
  if (book === 'Job' || (book === 'Genesis' && chapter < 12) || (book === '1 Chronicles' && chapter < 10)) return null;
  if (book === '1 Samuel' && chapter < 9) return 2;
  return IN[book] ?? 8;
}
