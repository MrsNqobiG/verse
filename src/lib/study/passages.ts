// Hand-written study notes, one entry per chapter. Every chapter gets the automatic lenses
// (Meanwhile in the world from world.ts, Family from people.ts); these notes add what only a person can write.
// How to write them: docs/study-writing-guide.md. Everything here is DRAFT (PIPE-001) until reviewed (PIPE-003).

export type Status = 'draft' | 'live';
type Sourced = { status: Status; sources: string };
export type Point = [heading: string, text: string];

/** Culture, customs and practices behind the passage (History lens). */
export type Custom = { name: string; what: string; inPassage: string; refs: string };

/** Imagined perspectives (Human lens, STU-043 as revised 2026-12-18): what events might have done to each person,
 *  mentally, emotionally and socially. Labelled as imagination, tied to what the text says, often paired with another reading. */
export type Perspective = { who: string; role: string; textSays: string; refs: string; imagine: string[]; otherWay?: string };

export type StudyNotes = {
  book: string;
  chapter: number;
  title: string;
  focus?: { verse: number; word?: string; tip?: string };
  history?: Sourced & { title: string; points: Point[]; customs?: Custom[] };
  language?: Sourced & { title: string; points: Point[] };
  human?: Sourced & { people: Perspective[] };
  geography?: Sourced & { title: string; points: Point[]; climb?: boolean };
};

const HUMAN_SOURCES = 'Imagined, not recorded. Reviewed by theology and psychology reviewers before it goes live.';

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
  human: {
    status: 'draft', sources: HUMAN_SOURCES,
    people: [
      {
        who: 'Zacchaeus', role: 'Chief tax collector, rich', refs: 'Luke 19:3–8',
        textSays: 'He was short, so he ran ahead and climbed a sycomore tree to see Jesus. Called down by name, he hurried and welcomed him joyfully, then promised half his goods to the poor and fourfold back to anyone he had cheated.',
        imagine: [
          "Picture being the richest man in Jericho and still having to climb a tree to see. Maybe he'd spent years being looked past in that crowd, or looked at in exactly the wrong way.",
          "Being called by name, in public, before he'd said a word, might have landed harder than any telling-off. Fourfold is a big number. People don't usually overpay when they feel cornered. It sounds more like relief that has finally found somewhere to go.",
        ],
        otherWay: 'Or he was a careful man doing the maths out loud, making it right in front of witnesses so no one could doubt him later.',
      },
      {
        who: 'The neighbours', role: 'The crowd in Jericho', refs: 'Luke 19:7',
        textSays: 'When they saw it, they all murmured that Jesus had gone to be the guest of a man that is a sinner.',
        imagine: [
          "If he'd overcharged your family, \"guest of a sinner\" isn't gossip, it's a wound. Watching the teacher walk past you and into that house might have felt like being forgotten.",
          'Then came the promise to pay back fourfold. Some would believe it when the money actually arrived. Trust in a small town is rebuilt one repayment at a time.',
        ],
      },
      {
        who: 'His household', role: 'Family and servants', refs: 'Luke 19:9',
        textSays: 'Jesus said salvation had come to "this house".',
        imagine: [
          'The text says "this house", not just "this man". Picture a home where an unexpected guest is suddenly at the table, the neighbours are talking outside, and half the wealth is about to walk out the door.',
          'Pride, worry about money, relief, embarrassment: quite possibly all at the same dinner. Change in one person rearranges everyone around them.',
        ],
      },
    ],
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
  human: {
    status: 'draft', sources: HUMAN_SOURCES,
    people: [
      {
        who: 'Isaac', role: 'The father, old and blind', refs: 'Genesis 27:1–4, 27:33',
        textSays: 'Old and unable to see, he planned to bless Esau. When he realised what had happened, he trembled very exceedingly, and still said the blessing would stand.',
        imagine: [
          'Picture realising, in the dark, that the two people closest to you planned this together. Not just your son. Your wife.',
          '"Trembled very exceedingly" is strong language. Shock, grief, the fear of an old man who has lost control of his own house. And yet he says "he shall be blessed". Maybe something bigger than his own plan just came into view.',
        ],
        otherWay: 'Or he remembered what God said before the twins were born, that the elder would serve the younger (Genesis 25:23), and the trembling was the moment he stopped resisting it.',
      },
      {
        who: 'Rebekah', role: 'The mother', refs: 'Genesis 27:5–17, 27:42–45',
        textSays: 'She overheard Isaac, planned the deception, dressed Jacob in Esau\'s clothes and said, "Upon me be thy curse, my son." Later she sent Jacob to her brother for "a few days".',
        imagine: [
          "She had carried a promise since before the twins were born (Genesis 25:23). Perhaps she felt she was helping God's word along, or protecting the son she loved most. Probably both.",
          '"A few days" became years. The story never shows Rebekah and Jacob together again. Picture winning the argument and losing your son\'s company for the rest of your life.',
        ],
        otherWay: '"Upon me be thy curse" sounds like someone who knew there would be one. Maybe she had stopped trusting Isaac to do what was right and decided to carry the cost herself.',
      },
      {
        who: 'Jacob', role: 'The younger twin', refs: 'Genesis 27:11–24, 27:43',
        textSays: 'His worry was being caught, not whether it was right. He told his father "I am Esau thy firstborn", even said the LORD had helped him, then had to flee.',
        imagine: [
          'He got everything he wanted and had to run for his life the same week. A blessing in his pocket and nowhere he could stay.',
          'Years later his uncle Laban switched a bride on him in the dark (Genesis 29:25). Picture Jacob lying awake that night, finally knowing how it feels from the other side.',
        ],
      },
      {
        who: 'Esau', role: 'The older twin', refs: 'Genesis 27:30–41',
        textSays: 'He cried with a great and exceeding bitter cry: "Bless me, even me also, O my father." Then he hated Jacob and planned to kill him once their father had died.',
        imagine: [
          "Picture coming in from the hunt, proud of what you've cooked, and finding out the moment already happened without you.",
          '"Hast thou but one blessing, my father?" is a grown man asking if there is anything left for him. Rage often sits right on top of grief.',
          "Twenty years later he ran to meet Jacob and kissed him (Genesis 33:4). Whatever he carried, he didn't carry it forever.",
        ],
        otherWay: 'Or part of the pain was knowing he had already traded the birthright for a bowl of stew (Genesis 25:34). Losses hurt more when some of it was your own doing.',
      },
      {
        who: 'The family', role: 'What it did to them all', refs: 'Genesis 25:28; 27:41–28:9',
        textSays: 'Esau plans murder, Jacob is sent away, and Esau marries again, apparently hoping to please his father.',
        imagine: [
          'Two teams under one roof: Isaac and Esau, Rebekah and Jacob. Favourites never stay private for long.',
          'After this day the house is quieter: one son gone, one son seething, a husband and wife who know exactly what the other did. Families can live a long time in that kind of silence.',
        ],
      },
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
export const WRITTEN = NOTES.map((n) => ({ book: n.book, chapter: n.chapter, title: n.title }));
