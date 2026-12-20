// Party decks (GAM-042 to GAM-059). Prompts marked "A.x" are from the spec's Appendix A; the rest are DRAFT copy in
// the house voice (PIPE-001), awaiting review. Rules (GAM-006, GAM-091): humour from shared church life, never mocking a
// person; prompts invite stories, never confessions of sin; deep decks are adults-only and anonymous by default.
import type { Cite } from './facts';

export type Deck = { id: string; name: string; deep?: boolean; cards: string[] };

/** Never Have I Ever: Christian Edition (GAM-042, A.10). "Never have I ever…" + card. */
export const NHIE: Deck[] = [
  { id: 'church', name: 'Church Life', cards: [
    'pretended to know the new worship song', 'clapped on the wrong beat and fully committed', 'left during the altar call to beat the parking rush',
    "said \"I'll pray for you\" and forgot", 'fallen asleep during a sermon', 'muted the church WhatsApp group on the day I joined',
    'eaten the communion bread too early', 'Googled a verse mid-argument to win it',
    'sat in "someone\'s seat" and felt the stare', 'taken the last good biscuit at tea time', 'raised my hands in worship just to stretch',
    'volunteered for something just to escape small talk', 'bookmarked a verse and never found it again', 'sung the wrong words loudly and confidently',
  ] },
  { id: 'camp', name: 'Youth Camp', cards: [
    'stayed up all night at camp and regretted it by breakfast', 'lost a shoe at a church event', 'been in a skit I will never speak of',
    'cried at the last-night campfire', 'smuggled snacks into a dorm', 'been the camp counsellor who needed more sleep than the campers',
  ] },
  { id: 'worship', name: 'Worship Team', cards: [
    'started a song in the wrong key', 'forgotten the bridge mid-song', 'stood on stage with no idea what was coming next',
    'been asked to "just do one more chorus" five times', 'tripped over a mic cable', 'turned up to practice without learning the songs',
  ] },
  { id: 'group', name: 'Small Group', cards: [
    "come to small group only for the snacks", 'not done the reading and bluffed through it', 'hosted small group and hidden the mess in a cupboard',
    'answered "Jesus" to a question that was not about Jesus', 'been the only one who brought food', 'stayed two hours after small group ended, chatting in the driveway',
  ] },
  { id: 'deep', name: 'Faith Journey', deep: true, cards: [
    'doubted God was listening', 'felt lonely in a full church', 'forgiven someone who never apologised', 'had a prayer answered so exactly it scared me',
    'prayed for something for years', 'found God in a season I wanted to forget', 'been carried by someone else\'s faith when mine was low',
  ] },
];

/** Most Likely To: Church Edition (GAM-044). Affectionate only. */
export const MOST_LIKELY = [
  'bring a whole pot to the bring-and-share', 'know every word of every hymn', 'still be chatting in the car park an hour after church',
  'start a Bible study group chat and actually keep it going', 'cry at a baby dedication', 'volunteer before the announcement finishes',
  'arrive early to set up chairs', 'have the most highlighted Bible', 'organise the church picnic like a military operation',
  'make friends with every newcomer', 'find the best snacks at any church event', 'pray the longest grace before a meal',
  'turn up with coffee for the worship team', 'remember everyone\'s birthday', 'end up running the youth camp one day',
];

/** Church Announcements Improv (GAM-047): write the notice. */
export const ANNOUNCE = [
  'The urn has broken five minutes before tea time.', 'Someone has parked across three spaces in the church car park.',
  'The worship team needs a new drummer. Urgently. Very urgently.', 'The building fund has reached its goal after 14 years.',
  'There is a casserole dish in the kitchen that has been there since Easter.', 'The youth group wants to run the service next Sunday.',
  'The church cat has been seen in the baptism pool.', 'The projector is now showing only the word "Hallelujah".',
  'The bring-and-share is tomorrow and nobody has signed up for dessert.', "The pastor's sermon series is going to 'just a few more weeks'.",
];

/** Flock Mentality (GAM-052): answer like the group. */
export const FLOCK = [
  'Name a Bible animal.', 'Best church snack.', 'A book of the Bible with a short name.', 'Something you find in a church kitchen.',
  'A disciple.', 'A worship song everyone knows.', 'A Bible miracle.', 'Something people bring to Bible study.', 'A Bible city.',
  'A fruit you could find at the bring-and-share.', 'A word every sermon has.', 'A Bible hero.',
];

/** Martha or Mary (GAM-053, A.13): spectrums for guessing. */
export const SPECTRA: [string, string, string][] = [
  ['Your Sunday morning', 'Martha', 'Mary'],
  ['Your faith this week', 'Doubting Thomas', 'Peter stepping out of the boat'],
  ['Your prayer life', 'Quick text to God', 'Three-hour vigil'],
  ['Your church seating', 'Back row, near the exit', 'Front row, hands up'],
  ['Your small group snacks', 'A packet of crisps', 'A full feast'],
  ['Your worship singing', 'Mouthing the words', 'Harmonies nobody asked for'],
  ['Your Bible reading', 'Verse of the day', 'Leviticus in one sitting'],
  ['Your church WhatsApp energy', 'Muted forever', 'Replies to everything'],
  ['Your volunteering', 'Hiding from the rota', 'On every rota'],
  ['Your sermon notes', 'Nothing', 'Colour-coded essay'],
];

/** Connection Cards (GAM-059, A.12): light → real → deep. Free pass on every card. */
export const CONNECT = {
  light: ['Which Bible character would you go on holiday with?', 'What song would play when you walk into a room?', 'Best meal you have had at a church event?', 'Which Bible story did you love as a kid?', 'What is your go-to comfort snack?'],
  real: ['When did someone at church show up for you without being asked?', 'What is something you are learning about God lately?', 'Who has shaped your faith the most?', 'What made you smile this week?', 'What is a prayer God answered in a surprising way?'],
  deep: ["What's something you're believing God for that you haven't told anyone here?", 'When did you feel most far from God, and what brought you back?', 'What is a fear you are learning to hand over?', 'What would you want people here to pray for you?'],
} as const;
export const EDITIONS = ['Small group', 'Couples', 'Family', 'Reconnecting friends'] as const;

/** Hot Seat Blessing (GAM-058): starters for anonymous encouragement. */
export const BLESSING_STARTERS = ['I see God in you when…', 'You make this group better because…', 'I admire the way you…', 'A verse that makes me think of you is…', 'Thank you for the time you…'];

/** Testimony or Tall Tale (GAM-045): story starters. */
export const TALE_STARTERS = ['A time I got lost', 'My most awkward church moment', 'The strangest job I have had', 'A time I met someone famous', 'The worst holiday I have been on', 'Something I did as a kid that I am still proud of'];

/** Stranger in the Camp (GAM-054): one location for all but the bluffer. Each place cites where it is in the Bible. */
export type Place = Cite & { name: string };
export const PLACES: Place[] = [
  { name: "Noah's ark", ref: 'Genesis 7:7', quote: 'Noah went in, and his sons, and his wife' },
  { name: 'The walls of Jericho', ref: 'Joshua 6:20', quote: 'the wall fell down flat' },
  { name: "The lions' den", ref: 'Daniel 6:16', quote: 'cast him into the den of lions' },
  { name: 'The fiery furnace', ref: 'Daniel 3:23', quote: 'fell down bound into the midst of the burning fiery furnace' },
  { name: 'The upper room', ref: 'Mark 14:15', quote: 'a large upper room furnished and prepared' },
  { name: 'The garden of Eden', ref: 'Genesis 2:8', quote: 'the LORD God planted a garden eastward in Eden' },
  { name: 'The wedding at Cana', ref: 'John 2:1', quote: 'there was a marriage in Cana of Galilee' },
  { name: 'Mount Carmel', ref: '1 Kings 18:19', quote: 'unto mount Carmel' },
  { name: 'The pool of Bethesda', ref: 'John 5:2', quote: 'a pool, which is called in the Hebrew tongue Bethesda' },
  { name: 'The road to Emmaus', ref: 'Luke 24:13', quote: 'a village called Emmaus' },
  { name: 'The tower of Babel', ref: 'Genesis 11:9', quote: 'Therefore is the name of it called Babel' },
  { name: 'The Philippian jail', ref: 'Acts 16:24', quote: 'thrust them into the inner prison' },
  { name: 'The shipwreck on Melita', ref: 'Acts 28:1', quote: 'the island was called Melita' },
  { name: 'The belly of the great fish', ref: 'Jonah 1:17', quote: 'Jonah was in the belly of the fish' },
  { name: "Zacchaeus's sycomore tree", ref: 'Luke 19:4', quote: 'climbed up into a sycomore tree' },
  { name: 'The Red Sea crossing', ref: 'Exodus 14:22', quote: 'the children of Israel went into the midst of the sea upon the dry ground' },
];

/** Words to act or draw (Bible Charades GAM-056, Pictionary GAM-057, Broken Telephone GAM-046). */
export type Thing = Cite & { word: string; kids?: boolean };
export const THINGS: Thing[] = [
  { word: 'Burning bush', ref: 'Exodus 3:2', quote: 'the bush burned with fire', kids: true },
  { word: "Noah's ark", ref: 'Genesis 6:14', quote: 'Make thee an ark of gopher wood', kids: true },
  { word: "Jacob's ladder", ref: 'Genesis 28:12', quote: 'a ladder set up on the earth', kids: true },
  { word: 'Coat of many colours', ref: 'Genesis 37:3', quote: 'a coat of many colours', kids: true },
  { word: 'Parting the sea', ref: 'Exodus 14:21', quote: 'the waters were divided', kids: true },
  { word: 'Manna from heaven', ref: 'Exodus 16:15', quote: 'This is the bread which the LORD hath given you to eat', kids: true },
  { word: 'Walls of Jericho', ref: 'Joshua 6:20', quote: 'the wall fell down flat', kids: true },
  { word: 'David and Goliath', ref: '1 Samuel 17:49', quote: 'took thence a stone, and slang it', kids: true },
  { word: "Daniel in the lions' den", ref: 'Daniel 6:16', quote: 'the den of lions', kids: true },
  { word: 'Jonah and the great fish', ref: 'Jonah 1:17', quote: 'a great fish to swallow up Jonah', kids: true },
  { word: 'Five loaves and two fish', ref: 'Matthew 14:17', quote: 'five loaves, and two fishes', kids: true },
  { word: 'Walking on water', ref: 'Matthew 14:29', quote: 'he walked on the water', kids: true },
  { word: 'Zacchaeus in the tree', ref: 'Luke 19:4', quote: 'climbed up into a sycomore tree', kids: true },
  { word: 'Water into wine', ref: 'John 2:9', quote: 'the water that was made wine' },
  { word: "Balaam's talking donkey", ref: 'Numbers 22:28', quote: 'the LORD opened the mouth of the ass' },
  { word: "Gideon's fleece", ref: 'Judges 6:37', quote: 'a fleece of wool' },
  { word: "Samson's hair", ref: 'Judges 16:19', quote: 'the seven locks of his head' },
  { word: 'Elijah fed by ravens', ref: '1 Kings 17:6', quote: 'the ravens brought him bread and flesh' },
  { word: 'Chariot of fire', ref: '2 Kings 2:11', quote: 'a chariot of fire, and horses of fire' },
  { word: 'Writing on the wall', ref: 'Daniel 5:5', quote: 'came forth fingers of a man’s hand, and wrote' },
  { word: 'Paul shakes off a viper', ref: 'Acts 28:5', quote: 'he shook off the beast into the fire' },
  { word: 'Eutychus falls asleep', ref: 'Acts 20:9', quote: 'he sunk down with sleep' },
  { word: 'Rhoda forgets to open the gate', ref: 'Acts 12:14', quote: 'she opened not the gate for gladness' },
];
/** Parables for Broken Telephone (GAM-046). */
export const PARABLES: Thing[] = [
  { word: 'The lost sheep', ref: 'Luke 15:4', quote: 'go after that which is lost, until he find it' },
  { word: 'The prodigal son', ref: 'Luke 15:20', quote: 'his father saw him, and had compassion, and ran' },
  { word: 'The good Samaritan', ref: 'Luke 10:33', quote: 'a certain Samaritan, as he journeyed' },
  { word: 'The sower', ref: 'Matthew 13:3', quote: 'a sower went forth to sow' },
  { word: 'The mustard seed', ref: 'Matthew 13:31', quote: 'a grain of mustard seed' },
  { word: 'The wise and foolish builders', ref: 'Matthew 7:24', quote: 'a wise man, which built his house upon a rock' },
  { word: 'The pearl of great price', ref: 'Matthew 13:46', quote: 'one pearl of great price' },
  { word: 'The lost coin', ref: 'Luke 15:8', quote: 'if she lose one piece' },
  { word: 'The rich fool', ref: 'Luke 12:18', quote: 'I will pull down my barns, and build greater' },
  { word: 'The ten virgins', ref: 'Matthew 25:1', quote: 'ten virgins, which took their lamps' },
];

/** Party card game (GAM-020, A.2): prompts and answers. Church Culture and Bible decks. Bible answers cite their verse. */
export const PROMPTS = [
  'The real reason the sermon went 40 minutes over: ___.', 'What the aunties are actually discussing in the church WhatsApp group: ___.',
  'The bring-and-share dish nobody touches: ___.', 'Youth camp was cancelled because of ___.', "The worship leader's secret weapon: ___.",
  'New church rule, effective Sunday: no more ___.', "What's really in the church kitchen cupboard: ___.", 'The sound guy just muted ___.',
  'Next week\'s sermon series: "Lessons from ___."', 'The most underrated miracle: ___.', 'My testimony, in three words: ___.',
  'What Noah would complain about after 40 days: ___.', 'The 12th disciple applied with this CV: ___.',
];
export const ANSWERS_CHURCH = [
  'The three-hour service', 'The church WhatsApp group', 'The aunties at the back', "The worship leader's key change", 'Tupperware that never came back',
  'A fourth "in closing"', 'The urn on since 6 a.m.', 'Parking ministry in the rain', 'The building fund thermometer', 'Clapping on one and three',
  'A sermon with 17 points', 'Fellowship tea', 'The projector typo', 'Someone\'s phone ringing during prayer', 'Plastic chairs in neat rows',
  'A casserole of mysterious origin', 'The youth pastor\'s skinny jeans', 'The offering bag that goes round twice', 'Raising hands to stretch',
  'Small talk in the car park', 'The good biscuits, hidden', 'One more chorus', 'Choir robes in summer',
];
export type Answer = { text: string; cite?: Cite };
export const ANSWERS_BIBLE: Answer[] = [
  { text: 'The talking donkey', cite: { ref: 'Numbers 22:28', quote: 'the LORD opened the mouth of the ass' } },
  { text: 'Elijah mocking the prophets of Baal', cite: { ref: '1 Kings 18:27', quote: 'Elijah mocked them' } },
  { text: 'Ehud, the left-handed judge', cite: { ref: 'Judges 3:15', quote: 'a man lefthanded' } },
  { text: 'The 969-year-old', cite: { ref: 'Genesis 5:27', quote: 'nine hundred sixty and nine years' } },
  { text: "Absalom's very heavy hair", cite: { ref: '2 Samuel 14:26', quote: 'two hundred shekels' } },
  { text: 'Three hundred foxes', cite: { ref: 'Judges 15:4', quote: 'three hundred foxes' } },
  { text: 'An iron bed nine cubits long', cite: { ref: 'Deuteronomy 3:11', quote: 'a bedstead of iron' } },
  { text: 'Eutychus falling out of a window', cite: { ref: 'Acts 20:9', quote: 'fell down from the third loft' } },
  { text: 'Locusts and wild honey', cite: { ref: 'Matthew 3:4', quote: 'his meat was locusts and wild honey' } },
  { text: 'Two she bears', cite: { ref: '2 Kings 2:24', quote: 'two she bears out of the wood' } },
  { text: 'A coat of many colours', cite: { ref: 'Genesis 37:3', quote: 'a coat of many colours' } },
  { text: 'Peter\'s shadow', cite: { ref: 'Acts 5:15', quote: 'the shadow of Peter passing by' } },
  { text: 'Nebuchadnezzar eating grass', cite: { ref: 'Daniel 4:33', quote: 'did eat grass as oxen' } },
  { text: 'A gourd that died overnight', cite: { ref: 'Jonah 4:7', quote: 'it smote the gourd that it withered' } },
  { text: 'Six fingers on each hand', cite: { ref: '2 Samuel 21:20', quote: 'on every hand six fingers' } },
];
/** Expansion decks (GAM-020): seasonal prompts. */
export const EXPANSIONS: Record<string, string[]> = {
  Christmas: ['The nativity play went wrong because of ___.', "What the wise men forgot to pack: ___.", 'This year\'s church Christmas gift: ___.'],
  'Youth Camp': ['The real reason the camp bus was late: ___.', "Tonight's camp skit: ___.", 'Lights out was delayed by ___.'],
  'Wedding Season': ['The best man\'s speech included ___.', 'The wedding sermon was mostly about ___.', 'The reception ran out of ___.'],
};

/** Frogs & Locusts (GAM-048): funny plagues only. */
export const PLAGUE_CARDS = ['Frogs in your shoes', 'Locusts at the picnic', 'Flies in the fellowship tea', 'Darkness: the power went out mid-sermon'];
export const ACTION_CARDS: [name: string, text: string][] = [
  ['Pass it on', 'Skip your draw; the next player draws instead.'],
  ['Peek', 'Look at the top three cards of the pile.'],
  ['Shuffle', 'Shuffle the draw pile.'],
  ['Manna', 'Take a card from any player.'],
  ['Sabbath', 'End your turn without drawing.'],
];
