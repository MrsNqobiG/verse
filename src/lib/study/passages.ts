// Hand-written study notes, one entry per chapter. Every chapter gets the automatic lenses
// (Meanwhile in the world from world.ts, Family from people.ts); these notes add what only a person can write.
// How to write them: docs/study-writing-guide.md. Everything here is DRAFT (PIPE-001) until reviewed (PIPE-003).

export type Status = 'draft' | 'live';
type Sourced = { status: Status; sources: string };
export type Point = [heading: string, text: string];

/** Culture, customs and practices behind the passage (History lens). */
export type Custom = { name: string; what: string; inPassage: string; refs: string };

export type StudyNotes = {
  book: string;
  chapter: number;
  title: string;
  focus?: { verse: number; word?: string; tip?: string };
  history?: Sourced & { title: string; points: Point[]; customs?: Custom[] };
  language?: Sourced & { title: string; points: Point[] };
  geography?: Sourced & { title: string; points: Point[]; climb?: boolean };
};

const LUKE_19: StudyNotes = {
  book: 'Luke', chapter: 19, title: 'Zacchaeus the tax collector',
  focus: { verse: 4, word: 'sycomore', tip: 'Greek · sykomorea' },
  history: {
    status: 'draft', title: 'Jericho · 1st-century Judea',
    sources: 'Sources to verify: Josephus, Antiquities 15 and 18 (Whiston) · Mishnah · studies of Roman tax collection in Judea',
    points: [
      ['Chief tax collector', 'Zacchaeus ran customs at Jericho, a wealthy trade gateway collecting tolls on balsam and caravans.'],
      ['Roman toll routes', 'Jericho was the last major stop before the climb through the Judean wilderness to Jerusalem.'],
    ],
    customs: [
      { name: 'Tax farming', refs: 'Luke 19:2', what: 'Rome sold the right to collect certain taxes and tolls. Collectors kept whatever they took above the agreed amount, and a chief collector oversaw others.', inPassage: 'It explains both his wealth and why the crowd called him a sinner.' },
      { name: 'Who you eat with', refs: 'Luke 19:5–7; Luke 15:2', what: 'Sharing a meal or staying in a home signalled acceptance and friendship. Your table said something about you.', inPassage: 'Jesus inviting himself to stay is a public statement, which is why the whole crowd murmured.' },
      { name: 'Paying back', refs: 'Leviticus 6:5; Exodus 22:1', what: 'The law of Moses set repayment for wrongs: the amount plus a fifth, and fourfold for a stolen sheep.', inPassage: 'Fourfold is the top of that scale, far more than the usual fifth.' },
      { name: 'Son of Abraham', refs: 'Luke 19:9; Luke 3:8', what: "Descent from Abraham was the heart of belonging to God's people.", inPassage: 'Jesus calls him a son of Abraham, the very belonging the crowd had written off.' },
    ],
  },
  language: {
    status: 'draft', title: 'Greek · συκομορέα (sykomorea)', sources: "Sources to verify: Strong's G4809",
    points: [['Word', 'The KJV renders it "sycomore", a fig-mulberry tree with low, wide branches, not the same as the fig tree. Tap the underlined word to see its Greek entry.']],
  },
  geography: {
    status: 'draft', title: "Jericho · on today's map", climb: true,
    sources: 'Sources to verify: survey maps of the Jordan Valley · excavation reports, Tulul Abu el-Alayiq',
    points: [
      ['Today', 'Jericho is a city in the West Bank, near the Jordan River, a few kilometres north of the Dead Sea.'],
      ["Herod's Jericho", "The Jericho Jesus walked through sat beside Wadi Qelt, where Herod's winter palaces have been excavated."],
      ['Below sea level', 'About 250 m below the sea, it is one of the lowest cities on earth: warm in winter, green with springs.'],
      ['The road up', 'Jerusalem is about 25 km west and roughly 1,000 m higher. Right after this story, Jesus starts that climb (Luke 19:28).'],
    ],
  },
};

const GENESIS_27: StudyNotes = {
  book: 'Genesis', chapter: 27, title: 'The stolen blessing',
  focus: { verse: 22 },
  history: {
    status: 'draft', title: 'Beersheba · a herding family',
    sources: 'Sources to verify: Bible dictionaries on patriarchal family law · studies of ancient Near Eastern inheritance and blessing customs',
    points: [
      ['Where they lived', 'Isaac had settled at Beersheba, on the dry southern edge of Canaan, where his servants dug wells (Genesis 26:23–33).'],
      ['A family split in two', 'Isaac loved Esau; Rebekah loved Jacob (Genesis 25:28). The whole chapter runs along that fault line.'],
    ],
    customs: [
      { name: 'Birthright and blessing', refs: 'Genesis 25:33; 27:36', what: "The birthright was the firstborn's inheritance; the father's blessing was a separate, spoken handing-on of hope and position.", inPassage: 'Esau had already sold the birthright. Now he loses the blessing too, and names both in one breath.' },
      { name: 'A word that binds', refs: 'Genesis 27:33, 37', what: 'A solemn spoken blessing, once given, was treated as done. It could not simply be taken back.', inPassage: 'That is why Isaac says "yea, and he shall be blessed" even after finding out.' },
      { name: 'The blessing meal', refs: 'Genesis 27:4', what: 'A meal came before the blessing, part of the solemn moment between father and son.', inPassage: 'The savoury meat is how the whole deception gets in the door.' },
      { name: 'Knowing by touch', refs: 'Genesis 27:11, 21–23', what: 'A man who could not see knew people by touch, smell and voice. Esau was known for his hairy skin.', inPassage: 'Goat skins on Jacob\'s hands and Esau\'s clothes are aimed at exactly those senses.' },
      { name: 'Marrying within the family', refs: 'Genesis 26:34–35; 27:46', what: 'Families sought wives from their own kin rather than from the peoples around them.', inPassage: "Esau's Hittite wives grieved his parents, and finding Jacob a wife becomes Rebekah's reason to send him away." },
    ],
  },
  geography: {
    status: 'draft', title: 'Beersheba to Haran',
    sources: 'Sources to verify: survey maps · Harran excavation reports',
    points: [
      ['Beersheba today', 'A city in the Negev desert in southern Israel.'],
      ['Haran today', "Harran, in south-east Türkiye near the Syrian border, where Rebekah's brother Laban lived."],
      ['The distance', 'More than 700 km as the crow flies, much further on foot. That is the "few days" Rebekah had in mind (Genesis 27:44).'],
    ],
  },
};

const NOTES = [LUKE_19, GENESIS_27];
export const notesFor = (book: string, chapter: number) => NOTES.find((n) => n.book === book && n.chapter === chapter);
/** Chapters that already have hand-written notes, for the "worked examples" list. */
export const NOTED = NOTES.map((n) => ({ book: n.book, chapter: n.chapter, title: n.title }));
