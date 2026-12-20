// Card and board game content (GAM-040, GAM-041, GAM-048, GAM-073 to GAM-078). Every name and story line is tied
// to a verse that holds it, checked against the KJV in content.test.ts (GAM-007). Card names are original (GAM-010).
import type { Cite } from './facts';

/** Pairs (GAM-078): famous pairs, then the unlikely duos bonus round. Both names sit in the cited verse. */
export type Pair = Cite & { a: string; b: string; odd?: boolean };
export const PAIRS: Pair[] = [
  { a: 'David', b: 'Jonathan', ref: '1 Samuel 18:1', quote: 'the soul of Jonathan was knit with the soul of David' },
  { a: 'Ruth', b: 'Naomi', ref: 'Ruth 1:22', quote: 'So Naomi returned, and Ruth the Moabitess' },
  { a: 'Paul', b: 'Silas', ref: 'Acts 16:25', quote: 'at midnight Paul and Silas prayed, and sang praises unto God' },
  { a: 'Mary', b: 'Martha', ref: 'John 11:1', quote: 'the town of Mary and her sister Martha' },
  { a: 'Elijah', b: 'Elisha', ref: '2 Kings 2:1', quote: 'Elijah went with Elisha from Gilgal' },
  { a: 'Aquila', b: 'Priscilla', ref: 'Acts 18:2', quote: 'a certain Jew named Aquila' },
  { a: 'Adam', b: 'Eve', ref: 'Genesis 3:20', quote: "Adam called his wife's name Eve" },
  { a: 'Moses', b: 'Aaron', ref: 'Exodus 4:14', quote: 'Is not Aaron the Levite thy brother?' },
  { a: 'Elijah', b: 'the ravens', odd: true, ref: '1 Kings 17:1–6', quote: 'the ravens brought him bread and flesh in the morning' },
  { a: 'Balaam', b: 'the donkey', odd: true, ref: 'Numbers 22:28', quote: 'the LORD opened the mouth of the ass' },
  { a: 'Jonah', b: 'the great fish', odd: true, ref: 'Jonah 1:17', quote: 'a great fish to swallow up Jonah' },
  { a: 'Daniel', b: 'the lions', odd: true, ref: 'Daniel 6:21–22', quote: "shut the lions' mouths" },
];

/** A set of four cards for Fishers of Men (GAM-075) and Bible Families (GAM-076). */
export type CardSet = Cite & { id: string; name: string; cards: [string, string, string, string]; gasp?: string };

/** Fishers of Men (GAM-075): the Twelve in the order of Matthew 10:2–4, the Gospels, and two more book sets. */
export const FISH_SETS: CardSet[] = [
  { id: 'twelve-a', name: 'The Twelve, first four', cards: ['Simon Peter', 'Andrew', 'James', 'John'], ref: 'Matthew 10:2', quote: 'The first, Simon, who is called Peter, and Andrew his brother; James the son of Zebedee, and John his brother' },
  { id: 'twelve-b', name: 'The Twelve, next four', cards: ['Philip', 'Bartholomew', 'Thomas', 'Matthew'], ref: 'Matthew 10:3', quote: 'Philip, and Bartholomew; Thomas, and Matthew the publican' },
  { id: 'twelve-c', name: 'The Twelve, last four', cards: ['James son of Alphaeus', 'Thaddaeus', 'Simon the Canaanite', 'Judas Iscariot'], gasp: 'Judas Iscariot', ref: 'Matthew 10:3–4', quote: 'Simon the Canaanite, and Judas Iscariot, who also betrayed him' },
  { id: 'gospels', name: 'The Gospels', cards: ['Matthew', 'Mark', 'Luke', 'John'], ref: 'Mark 1:1', quote: 'The beginning of the gospel of Jesus Christ' },
  { id: 'law', name: 'The Law, first four books', cards: ['Genesis', 'Exodus', 'Leviticus', 'Numbers'], ref: 'Luke 24:44', quote: 'written in the law of Moses' },
  { id: 'prophets', name: 'The big four prophets', cards: ['Isaiah', 'Jeremiah', 'Ezekiel', 'Daniel'], ref: 'Matthew 24:15', quote: 'spoken of by Daniel the prophet' },
];

/** Bible Families (GAM-076): every member is named in the cited verses. */
export const FAMILIES: CardSet[] = [
  { id: 'noah', name: "Noah's house", cards: ['Noah', 'Shem', 'Ham', 'Japheth'], ref: 'Genesis 6:10', quote: 'Noah begat three sons, Shem, Ham, and Japheth' },
  { id: 'leah', name: "Jacob's eldest sons", cards: ['Reuben', 'Simeon', 'Levi', 'Judah'], ref: 'Genesis 35:23', quote: "Reuben, Jacob's firstborn, and Simeon, and Levi, and Judah" },
  { id: 'rachel', name: "Rachel's boys and Jacob", cards: ['Jacob', 'Rachel', 'Joseph', 'Benjamin'], ref: 'Genesis 35:23–24', quote: 'The sons of Rachel; Joseph, and Benjamin' },
  { id: 'adam', name: 'The first family', cards: ['Adam', 'Eve', 'Cain', 'Abel'], ref: 'Genesis 4:1–2', quote: 'And Adam knew Eve his wife; and she conceived, and bare Cain' },
  { id: 'zebedee', name: "Zebedee's fishing firm", cards: ['Zebedee', 'James', 'John', 'the hired servants'], ref: 'Mark 1:19–20', quote: 'James the son of Zebedee, and John his brother' },
  { id: 'bethany', name: 'The Bethany household', cards: ['Martha', 'Mary', 'Lazarus', 'Jesus their friend'], ref: 'John 11:1–5', quote: 'Now Jesus loved Martha, and her sister, and Lazarus' },
];

/** Serpents & Ladders (GAM-041, Appendix A.9): climbs, falls, and Paul's viper. Squares are 1 to 100. */
export type Jump = Cite & { from: number; to: number; name: string; line: string };
export const CLIMBS: Jump[] = [
  { from: 4, to: 25, name: "Jacob's ladder", line: 'Jacob dreams of a ladder to heaven. Up you go.', ref: 'Genesis 28:12', quote: 'a ladder set up on the earth, and the top of it reached to heaven' },
  { from: 21, to: 42, name: 'The bronze serpent', line: 'The one serpent that lifts you. Look up and live.', ref: 'Numbers 21:9', quote: 'when he beheld the serpent of brass, he lived' },
  { from: 33, to: 49, name: "Zacchaeus's sycamore", line: 'Short man, tall tree. A small climb.', ref: 'Luke 19:4', quote: 'climbed up into a sycomore tree to see him' },
  { from: 50, to: 91, name: "Elijah's whirlwind", line: 'A chariot of fire and a whirlwind. The big one.', ref: '2 Kings 2:11', quote: 'Elijah went up by a whirlwind into heaven' },
  { from: 63, to: 81, name: "Jacob's ladder", line: 'Angels going up and down. You are going up.', ref: 'Genesis 28:12', quote: 'the angels of God ascending and descending on it' },
];
export const FALLS: Jump[] = [
  { from: 98, to: 28, name: 'The Eden serpent', line: 'So close. The serpent was more subtil than you.', ref: 'Genesis 3:1', quote: 'the serpent was more subtil than any beast of the field' },
  { from: 47, to: 26, name: "The magicians' serpents", line: "Pharaoh's magicians copy the trick. Slide down.", ref: 'Exodus 7:12', quote: 'they cast down every man his rod, and they became serpents' },
  { from: 74, to: 53, name: "The magicians' serpents", line: 'Another staff, another snake. Down a row or two.', ref: 'Exodus 7:11', quote: 'they also did in like manner with their enchantments' },
  { from: 87, to: 57, name: 'The fiery serpents', line: 'The murmuring got loud and the snakes got bitey.', ref: 'Numbers 21:6', quote: 'the LORD sent fiery serpents among the people' },
];
export const VIPER: Jump & { square: number } = { square: 38, from: 38, to: 38, name: "Paul's viper", line: 'Shake it off. Your next serpent cannot touch you.', ref: 'Acts 28:5', quote: 'he shook off the beast into the fire, and felt no harm' };

/** City of Refuge (GAM-040): the cities of Num 35 are safe squares; Jordan crossings slide you on. */
export const REFUGE: Record<'cities' | 'overboard' | 'seventy' | 'jordan', Cite> = {
  cities: { ref: 'Numbers 35:11', quote: 'ye shall appoint you cities to be cities of refuge for you' },
  overboard: { ref: 'Jonah 1:15', quote: 'they took up Jonah, and cast him forth into the sea' },
  seventy: { ref: 'Matthew 18:22', quote: 'Until seventy times seven' },
  jordan: { ref: 'Joshua 3:17', quote: 'all the Israelites passed over on dry ground' },
};

/** Manna (GAM-073, Appendix A.17). */
export const MANNA: Record<'bust' | 'quail' | 'murmur' | 'cap', Cite> = {
  bust: { ref: 'Exodus 16:20', quote: 'it bred worms, and stank' },
  quail: { ref: 'Exodus 16:13', quote: 'at even the quails came up, and covered the camp' },
  murmur: { ref: 'Exodus 16:2', quote: 'the whole congregation of the children of Israel murmured' },
  cap: { ref: 'Exodus 16:18', quote: 'he that gathered much had nothing over' },
};

/** Amen! (GAM-074, Appendix A.18): the four colours of the tabernacle cloth, each with a shape for colour-blind play. */
export const AMEN: Record<'colours' | 'double' | 'wind' | 'last', Cite> = {
  colours: { ref: 'Exodus 28:5', quote: 'they shall take gold, and blue, and purple, and scarlet' },
  double: { ref: '2 Kings 2:9', quote: 'let a double portion of thy spirit be upon me' },
  wind: { ref: 'John 3:8', quote: 'The wind bloweth where it listeth' },
  last: { ref: 'Matthew 20:16', quote: 'the last shall be first, and the first last' },
};

/** Frogs & Locusts (GAM-048): the staff that defuses a plague. */
export const STAFF: Cite = { ref: 'Exodus 8:5', quote: 'Stretch forth thine hand with thy rod over the streams' };

/** Patience of Job (GAM-079). */
export const JOB: Cite = { ref: 'James 5:11', quote: 'Ye have heard of the patience of Job' };

/** Sword Drill (GAM-049). */
export const SWORD: Cite = { ref: 'Hebrews 4:12', quote: 'sharper than any twoedged sword' };

/** Armour of God (GAM-022) and Wolves in Sheep's Clothing (GAM-023). */
export const ARMOUR_CITE: Cite = { ref: 'Ephesians 6:14–17', quote: 'having on the breastplate of righteousness' };
export const WOLVES_CITE: Cite = { ref: 'Matthew 7:15', quote: "which come to you in sheep's clothing" };
