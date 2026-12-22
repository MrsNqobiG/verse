// "Meanwhile in the world" for any chapter (STU-041, STU-044): when the chapter is set, and who ruled and what
// else was happening across the world at the time. Years are negative for BC. All dates are approximate and DRAFT
// (PIPE-001) until checked against the sources below; where scholars disagree the range is widened and said so.
export const WORLD_SOURCES = 'Sources to verify: Cambridge Ancient History · Oxford Bible Atlas · standard Bible dictionaries on dating';

export type Band = { label: string; from: number; to: number; note: string };
export type Lane = { name: string; bands: Band[] };

export const LANES: Lane[] = [
  { name: 'Israel', bands: [
    { label: 'Saul', from: -1050, to: -1010, note: 'First king of Israel.' },
    { label: 'David', from: -1010, to: -970, note: 'King of Israel; Jerusalem becomes the capital.' },
    { label: 'Solomon', from: -970, to: -931, note: 'King; builds the first Temple.' },
    { label: 'Two kingdoms', from: -931, to: -722, note: 'Israel in the north, Judah in the south. Assyria destroys Israel in 722 BC.' },
    { label: 'Judah alone', from: -722, to: -586, note: 'Judah survives until Babylon destroys Jerusalem in 586 BC.' },
    { label: 'Exile', from: -586, to: -538, note: 'Many of Judah\'s people live in Babylon.' },
    { label: 'Second Temple', from: -538, to: -167, note: 'Exiles return under Persian rule and rebuild the Temple.' },
    { label: 'Maccabees', from: -167, to: -63, note: 'Jewish revolt and the Hasmonean kings.' },
    { label: 'Herod the Great', from: -37, to: -4, note: 'King of Judea under Rome; rebuilds the Temple.' },
    { label: 'Roman Judea', from: 6, to: 66, note: 'Ruled by Roman governors, including Pontius Pilate (AD 26–36).' },
    { label: 'Revolt', from: 66, to: 73, note: 'War with Rome; the Temple is destroyed in AD 70.' },
  ] },
  { name: 'Egypt', bands: [
    { label: 'Middle Kingdom', from: -2050, to: -1650, note: 'A strong, united Egypt; a classic age of its literature and art.' },
    { label: 'Hyksos', from: -1650, to: -1550, note: 'Rulers from Canaan and further east control northern Egypt.' },
    { label: 'New Kingdom', from: -1550, to: -1070, note: 'Egypt\'s empire age: Hatshepsut, Thutmose III, Akhenaten, Ramesses II.' },
    { label: 'Divided Egypt', from: -1070, to: -664, note: 'Egypt splits; for a time, kings from Kush rule it.' },
    { label: 'Late Period', from: -664, to: -332, note: 'Native kings, then Persian rule.' },
    { label: 'Ptolemies', from: -305, to: -30, note: 'Greek kings after Alexander, ending with Cleopatra.' },
  ] },
  { name: 'Empires', bands: [
    { label: 'Hammurabi', from: -1792, to: -1750, note: 'King of Babylon, famous for his law code carved in stone.' },
    { label: 'Assyria', from: -911, to: -609, note: 'The Assyrian empire, capital Nineveh.' },
    { label: 'Babylon', from: -626, to: -539, note: 'Nebuchadnezzar\'s empire.' },
    { label: 'Persia', from: -550, to: -330, note: 'From Cyrus the Great to Darius III.' },
    { label: 'Alexander', from: -336, to: -323, note: 'Alexander the Great conquers from Greece to India.' },
    { label: 'Seleucids', from: -312, to: -63, note: 'Greek kings ruling Syria and, for a time, Judea.' },
  ] },
  { name: 'Rome', bands: [
    { label: 'Republic', from: -509, to: -27, note: 'Rome governed by consuls and the Senate.' },
    { label: 'Augustus', from: -27, to: 14, note: 'First emperor. Luke 2:1 dates the birth of Jesus to his decree.' },
    { label: 'Tiberius', from: 14, to: 37, note: 'Emperor during the ministry of Jesus (Luke 3:1).' },
    { label: 'Caligula', from: 37, to: 41, note: 'Emperor.' },
    { label: 'Claudius', from: 41, to: 54, note: 'Emperor. Acts 11:28 and 18:2 mention events in his reign.' },
    { label: 'Nero', from: 54, to: 68, note: 'Emperor. Rome burns in AD 64.' },
    { label: 'Vespasian', from: 69, to: 79, note: 'Emperor; his son Titus takes Jerusalem in AD 70.' },
    { label: 'Domitian', from: 81, to: 96, note: 'Emperor.' },
  ] },
  { name: 'Greece', bands: [
    { label: 'Minoan Crete', from: -1900, to: -1450, note: 'Palace centres such as Knossos.' },
    { label: 'Mycenae', from: -1600, to: -1100, note: 'The world of the later Trojan War stories.' },
    { label: 'Classical Greece', from: -480, to: -323, note: 'Athens, Socrates, Plato, Aristotle.' },
  ] },
  { name: 'Africa', bands: [
    { label: 'Kush', from: -900, to: -300, note: 'Kingdom on the Nile in today\'s Sudan, capital Napata.' },
    { label: 'Meroë', from: -300, to: 100, note: 'Kush\'s later capital. The Ethiopian official in Acts 8:27 served its queen, the Candace.' },
  ] },
  { name: 'China', bands: [
    { label: 'Erlitou', from: -1900, to: -1600, note: 'Early Bronze Age culture, often linked with the Xia.' },
    { label: 'Shang', from: -1600, to: -1046, note: 'Earliest Chinese writing, on oracle bones.' },
    { label: 'Zhou', from: -1046, to: -256, note: 'The age of Confucius (about 551–479 BC).' },
    { label: 'Qin', from: -221, to: -206, note: 'First emperor unites China.' },
    { label: 'Han', from: -206, to: 220, note: 'Long-lasting dynasty; the Silk Road opens.' },
  ] },
  { name: 'S. Asia', bands: [
    { label: 'Indus cities fade', from: -1900, to: -1300, note: 'The great Indus Valley cities such as Mohenjo-daro decline.' },
    { label: 'Ashoka', from: -268, to: -232, note: 'Mauryan emperor across most of India.' },
  ] },
  { name: 'Americas', bands: [
    { label: 'Olmec', from: -1200, to: -400, note: 'Early civilisation of Mexico\'s Gulf Coast, known for colossal stone heads.' },
  ] },
];

/** Fixed points to measure against when little else lines up. */
const ANCHORS: [number, string][] = [
  [-2560, 'The Great Pyramid of Giza was built'], [-1754, "Hammurabi's law code was carved"], [-776, 'The first Olympic Games were held'],
  [-753, 'Rome was founded, by tradition'], [-447, 'Work began on the Parthenon in Athens'], [-323, 'Alexander the Great died'],
  [-44, 'Julius Caesar was killed'], [-4, 'Jesus was born, around this year'], [70, 'The Temple in Jerusalem was destroyed'], [313, 'Rome legalised Christianity'],
];

/** When each part of the Bible is set: [book, first chapter, last chapter, from, to, note]. Later rows win for overlaps. */
type Setting = [string, number, number, number, number, string?];
const SET: Setting[] = [
  ['Genesis', 12, 50, -2000, -1550, 'Scholars date Abraham to Joseph anywhere from about 2000 to 1550 BC, and some doubt these stories can be dated at all.'],
  ['Exodus', 1, 40, -1450, -1200, 'The Exodus is dated either around 1446 BC or around 1260 BC, depending on the scholar.'],
  ['Leviticus', 1, 27, -1450, -1200, 'Set at Mount Sinai, after the Exodus (dated around 1446 or 1260 BC).'],
  ['Numbers', 1, 36, -1450, -1200, 'The wilderness years; dates follow the Exodus debate.'],
  ['Deuteronomy', 1, 34, -1410, -1200, 'Moses\' last speeches; dates follow the Exodus debate.'],
  ['Joshua', 1, 24, -1400, -1180, 'Entering Canaan; dates follow the Exodus debate.'],
  ['Judges', 1, 21, -1380, -1050], ['Ruth', 1, 4, -1150, -1050],
  ['1 Samuel', 1, 31, -1100, -1010], ['2 Samuel', 1, 24, -1010, -970], ['1 Kings', 1, 11, -970, -931], ['1 Kings', 12, 22, -931, -850],
  ['2 Kings', 1, 17, -850, -722], ['2 Kings', 18, 25, -722, -561], ['1 Chronicles', 10, 29, -1010, -970], ['2 Chronicles', 1, 9, -970, -931],
  ['2 Chronicles', 10, 36, -931, -538], ['Ezra', 1, 10, -538, -458], ['Nehemiah', 1, 13, -445, -430], ['Esther', 1, 10, -483, -473],
  ['Psalms', 1, 150, -1000, -500, 'Written over several centuries, many linked with David.'], ['Proverbs', 1, 31, -970, -700],
  ['Ecclesiastes', 1, 12, -970, -300, 'Traditionally linked with Solomon; many scholars date it much later.'],
  ['Song of Solomon', 1, 8, -970, -300, 'Traditionally linked with Solomon; dating is debated.'],
  ['Isaiah', 1, 66, -740, -680, 'Isaiah\'s ministry; many scholars date chapters 40–66 later, around the exile.'],
  ['Jeremiah', 1, 52, -627, -580], ['Lamentations', 1, 5, -586, -580], ['Ezekiel', 1, 48, -593, -571], ['Daniel', 1, 12, -605, -536, 'Set in Babylon; the date it was written is debated.'],
  ['Hosea', 1, 14, -755, -715], ['Amos', 1, 9, -765, -750], ['Jonah', 1, 4, -785, -750], ['Micah', 1, 7, -740, -700], ['Nahum', 1, 3, -663, -612],
  ['Habakkuk', 1, 3, -609, -598], ['Zephaniah', 1, 3, -640, -609], ['Haggai', 1, 2, -520, -520], ['Zechariah', 1, 14, -520, -480], ['Malachi', 1, 4, -460, -430],
  ['Obadiah', 1, 1, -586, -550, 'Dating is debated; most link it to the fall of Jerusalem.'], ['Joel', 1, 3, -835, -400, 'Dating is widely debated.'],
  ['Matthew', 1, 2, -6, -4], ['Matthew', 3, 28, 27, 33], ['Mark', 1, 16, 27, 33], ['Luke', 1, 2, -6, -4], ['Luke', 3, 24, 27, 33], ['John', 1, 21, 27, 33],
  ['Acts', 1, 12, 30, 44], ['Acts', 13, 28, 46, 62], ['Romans', 1, 16, 56, 58], ['1 Corinthians', 1, 16, 53, 55], ['2 Corinthians', 1, 13, 55, 57],
  ['Galatians', 1, 6, 48, 55], ['Ephesians', 1, 6, 60, 62], ['Philippians', 1, 4, 60, 62], ['Colossians', 1, 4, 60, 62], ['Philemon', 1, 1, 60, 62],
  ['1 Thessalonians', 1, 5, 50, 51], ['2 Thessalonians', 1, 3, 50, 52], ['1 Timothy', 1, 6, 62, 64], ['Titus', 1, 3, 62, 64], ['2 Timothy', 1, 4, 64, 67],
  ['Hebrews', 1, 13, 60, 70], ['James', 1, 5, 45, 62], ['1 Peter', 1, 5, 62, 64], ['2 Peter', 1, 3, 64, 68], ['1 John', 1, 5, 85, 95],
  ['2 John', 1, 1, 85, 95], ['3 John', 1, 1, 85, 95], ['Jude', 1, 1, 65, 80], ['Revelation', 1, 22, 68, 96, 'Dated either around AD 68 or around AD 95, depending on the scholar.'],
];
const SAME = 'Ministry of Jesus, roughly AD 27 to 33. Scholars differ by a few years.';
const UNDATED: Record<string, string> = {
  Genesis: 'Genesis 1–11 is set before recorded history, so there is nothing to line it up against.',
  Job: 'Job gives no clues to its date, and scholars place it anywhere from the time of Abraham to after the exile.',
  '1 Chronicles': 'These chapters are family lists spanning many centuries.',
};

export type Meanwhile = { here: [number, number]; window: [number, number]; note: string; lanes: Lane[]; anchors: { years: number; text: string }[] };

export function meanwhileFor(book: string, chapter: number): Meanwhile | { none: string } {
  const s = [...SET].reverse().find(([b, c1, c2]) => b === book && chapter >= c1 && chapter <= c2);
  if (!s) return { none: UNDATED[book] ?? 'No date has been set for this chapter yet.' };
  const [, , , from, to, note] = s;
  const gospel = ['Matthew', 'Mark', 'Luke', 'John'].includes(book) && from === 27;
  return worldAt(from, to, note ?? (gospel ? SAME : `Set roughly ${from === to ? yr(from) : `${yr(from)} to ${yr(to)}`}.`));
}
/** The same picture for any stretch of years (the eras in STU-044 use it). */
export function worldAt(from: number, to: number, note: string): Meanwhile {
  const pad = Math.max(25, Math.round((to - from) * 0.6));
  const window: [number, number] = [from - pad, to + pad];
  const lanes = LANES.map((l) => ({ ...l, bands: l.bands.filter((b) => b.to > window[0] && b.from < window[1]) })).filter((l) => l.bands.length);
  const mid = (from + to) / 2;
  const round = (n: number) => (Math.abs(n) < 100 ? Math.round(n / 5) * 5 : Math.round(n / 50) * 50);
  const anchors = ANCHORS.filter(([y]) => y < from - 10 || y > to + 10)
    .sort((a, b) => Math.abs(a[0] - mid) - Math.abs(b[0] - mid)).slice(0, 4).sort((a, b) => a[0] - b[0])
    .map(([y, t]) => ({ years: round(y - mid), text: `${t} in ${yr(y)}.` }));
  return { here: [from, to], window, lanes, anchors, note };
}

export const pct = (year: number, [a, b]: [number, number]) => Math.max(0, Math.min(100, ((year - a) / (b - a)) * 100));
export const tickStep = ([a, b]: [number, number]) => [10, 20, 25, 50, 100, 200, 250, 500].find((s) => (b - a) / s <= 4) ?? 1000;
export const yr = (y: number) => (y < 0 ? `${-y} BC` : `AD ${y}`);
