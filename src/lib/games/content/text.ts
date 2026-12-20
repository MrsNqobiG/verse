// Content for the solo Bible-text games: Who Said It? (GAM-068), Timeline Sort (GAM-069), Verse Builder and Speak It
// (GAM-061, GAM-062), Versle (GAM-060), Tribes (GAM-051) and Book Order (GAM-063). Every item cites the KJV and is
// checked by content.test.ts (GAM-007). Speakers must be named in the cited verses (or in `whoRef`).
import type { Cite } from './facts';

export type Said = Cite & { line: string; who: string; name: string; wrong: [string, string, string]; whoRef?: string; whoQuote?: string };
export const SAID: Said[] = [
  { line: 'Whither thou goest, I will go.', who: 'Ruth', name: 'Ruth', wrong: ['Naomi', 'Esther', 'Hannah'], ref: 'Ruth 1:16', quote: 'whither thou goest, I will go' },
  { line: "Am I my brother's keeper?", who: 'Cain', name: 'Cain', wrong: ['Esau', 'Joseph', 'Abel'], ref: 'Genesis 4:9', quote: "Am I my brother's keeper?" },
  { line: 'Let my people go.', who: 'Moses and Aaron, to Pharaoh', name: 'Moses', wrong: ['Joshua', 'Elijah', 'Samuel'], ref: 'Exodus 5:1', quote: 'Let my people go' },
  { line: 'Speak; for thy servant heareth.', who: 'Samuel', name: 'Samuel', wrong: ['Eli', 'David', 'Isaiah'], ref: '1 Samuel 3:10', quote: 'Speak; for thy servant heareth' },
  { line: 'If I perish, I perish.', who: 'Esther', name: 'Esther', wrong: ['Ruth', 'Deborah', 'Mordecai'], ref: 'Esther 4:15–16', quote: 'if I perish, I perish' },
  { line: 'Who knoweth whether thou art come to the kingdom for such a time as this?', who: 'Mordecai', name: 'Mordecai', wrong: ['Haman', 'Esther', 'Nehemiah'], ref: 'Esther 4:13–14', quote: 'who knoweth whether thou art come to the kingdom for such a time as this' },
  { line: 'The LORD gave, and the LORD hath taken away; blessed be the name of the LORD.', who: 'Job', name: 'Job', wrong: ['David', 'Solomon', 'Jeremiah'], ref: 'Job 1:20–21', quote: 'the LORD gave, and the LORD hath taken away; blessed be the name of the LORD' },
  { line: 'What is truth?', who: 'Pilate', name: 'Pilate', wrong: ['Herod', 'Caiaphas', 'Agrippa'], ref: 'John 18:38', quote: 'What is truth?' },
  { line: 'My Lord and my God.', who: 'Thomas', name: 'Thomas', wrong: ['Peter', 'John', 'Andrew'], ref: 'John 20:28', quote: 'My Lord and my God' },
  { line: 'Lord, to whom shall we go? thou hast the words of eternal life.', who: 'Simon Peter', name: 'Peter', wrong: ['John', 'Andrew', 'Philip'], ref: 'John 6:68', quote: 'Lord, to whom shall we go? thou hast the words of eternal life' },
  { line: 'Almost thou persuadest me to be a Christian.', who: 'King Agrippa', name: 'Agrippa', wrong: ['Felix', 'Festus', 'Pilate'], ref: 'Acts 26:28', quote: 'Almost thou persuadest me to be a Christian' },
  { line: 'Silver and gold have I none; but such as I have give I thee.', who: 'Peter', name: 'Peter', wrong: ['Paul', 'John', 'Barnabas'], ref: 'Acts 3:6', quote: 'Silver and gold have I none; but such as I have give I thee' },
  { line: 'How long halt ye between two opinions?', who: 'Elijah', name: 'Elijah', wrong: ['Elisha', 'Samuel', 'Joshua'], ref: '1 Kings 18:21', quote: 'How long halt ye between two opinions?' },
  { line: 'Thou art the man.', who: 'Nathan, to David', name: 'Nathan', wrong: ['Samuel', 'Gad', 'Joab'], ref: '2 Samuel 12:7', quote: 'Thou art the man' },
  { line: 'Lord, I believe; help thou mine unbelief.', who: "The boy's father", name: 'father of the child', wrong: ['Thomas', 'Nicodemus', 'Jairus'], ref: 'Mark 9:24', quote: 'Lord, I believe; help thou mine unbelief' },
  { line: 'Can there any good thing come out of Nazareth?', who: 'Nathanael', name: 'Nathanael', wrong: ['Philip', 'Thomas', 'Nicodemus'], ref: 'John 1:46', quote: 'Can there any good thing come out of Nazareth?' },
  { line: 'Behold the Lamb of God, which taketh away the sin of the world.', who: 'John the Baptist', name: 'John', wrong: ['Simeon', 'Peter', 'Andrew'], ref: 'John 1:29', quote: 'Behold the Lamb of God, which taketh away the sin of the world' },
  { line: 'Let me die with the Philistines.', who: 'Samson', name: 'Samson', wrong: ['Saul', 'Jonathan', 'Gideon'], ref: 'Judges 16:30', quote: 'Let me die with the Philistines' },
  { line: 'As for me and my house, we will serve the LORD.', who: 'Joshua', name: 'Joshua', wrong: ['Moses', 'Caleb', 'Samuel'], ref: 'Joshua 24:15', quote: 'as for me and my house, we will serve the LORD', whoRef: 'Joshua 24:2', whoQuote: 'And Joshua said unto all the people' },
  { line: 'I have fought a good fight, I have finished my course, I have kept the faith.', who: 'Paul', name: 'Paul', wrong: ['Peter', 'Timothy', 'Barnabas'], ref: '2 Timothy 4:7', quote: 'I have fought a good fight, I have finished my course, I have kept the faith', whoRef: '2 Timothy 1:1', whoQuote: 'Paul, an apostle of Jesus Christ' },
  { line: 'Rabboni.', who: 'Mary Magdalene', name: 'Mary', wrong: ['Martha', 'Salome', 'Joanna'], ref: 'John 20:16', quote: 'Rabboni' },
  { line: 'Behold the handmaid of the Lord.', who: 'Mary, mother of Jesus', name: 'Mary', wrong: ['Elisabeth', 'Anna', 'Hannah'], ref: 'Luke 1:38', quote: 'Behold the handmaid of the Lord' },
  { line: 'Here am I; send me.', who: 'Isaiah', name: 'Isaiah', wrong: ['Jeremiah', 'Jonah', 'Ezekiel'], ref: 'Isaiah 6:8', quote: 'Here am I; send me', whoRef: 'Isaiah 1:1', whoQuote: 'The vision of Isaiah the son of Amoz' },
  { line: 'Lord, now lettest thou thy servant depart in peace.', who: 'Simeon', name: 'Simeon', wrong: ['Zacharias', 'Joseph', 'Anna'], ref: 'Luke 2:29', quote: 'Lord, now lettest thou thy servant depart in peace', whoRef: 'Luke 2:25', whoQuote: 'whose name was Simeon' },
];

/** Timeline Sort: each set comes from one book, so the order the Bible tells them is checkable from the references. */
export type Event = Cite & { label: string };
export type EventSet = { id: string; title: string; events: Event[] };
export const EVENTS: EventSet[] = [
  { id: 'genesis', title: 'Genesis', events: [
    { label: 'God creates the heavens and the earth', ref: 'Genesis 1:1', quote: 'In the beginning God created the heaven and the earth' },
    { label: 'Adam names the animals', ref: 'Genesis 2:20', quote: 'Adam gave names to all cattle' },
    { label: 'Forty days of rain', ref: 'Genesis 7:12', quote: 'forty days and forty nights' },
    { label: 'The tower of Babel', ref: 'Genesis 11:9', quote: 'Therefore is the name of it called Babel' },
    { label: 'Abram is told to leave home', ref: 'Genesis 12:1', quote: 'Get thee out of thy country' },
    { label: 'Isaac is born', ref: 'Genesis 21:5', quote: 'when his son Isaac was born unto him' },
    { label: 'Esau trades his birthright for stew', ref: 'Genesis 25:34', quote: 'Jacob gave Esau bread and pottage of lentiles' },
    { label: "Jacob's ladder dream", ref: 'Genesis 28:12', quote: 'behold a ladder set up on the earth' },
    { label: 'Joseph gets the coat', ref: 'Genesis 37:3', quote: 'a coat of many colours' },
    { label: 'Joseph tells his brothers who he is', ref: 'Genesis 45:3', quote: 'I am Joseph' },
  ] },
  { id: 'exodus', title: 'Exodus', events: [
    { label: 'A baby in a basket of bulrushes', ref: 'Exodus 2:3', quote: 'she took for him an ark of bulrushes' },
    { label: 'The burning bush', ref: 'Exodus 3:2', quote: 'the bush burned with fire, and the bush was not consumed' },
    { label: '"Let my people go"', ref: 'Exodus 5:1', quote: 'Let my people go' },
    { label: 'Frogs everywhere', ref: 'Exodus 8:6', quote: 'the frogs came up' },
    { label: 'The first Passover', ref: 'Exodus 12:13', quote: 'when I see the blood, I will pass over you' },
    { label: 'The sea is divided', ref: 'Exodus 14:21', quote: 'the waters were divided' },
    { label: 'Manna in the morning', ref: 'Exodus 16:31', quote: 'called the name thereof Manna' },
    { label: 'The Ten Commandments', ref: 'Exodus 20:3', quote: 'Thou shalt have no other gods before me' },
    { label: 'The golden calf', ref: 'Exodus 32:4', quote: 'made it a molten calf' },
  ] },
  { id: 'judges', title: 'Judges', events: [
    { label: 'Ehud, the left-handed judge', ref: 'Judges 3:15', quote: 'a man lefthanded' },
    { label: 'Deborah judges Israel', ref: 'Judges 4:4', quote: 'Deborah, a prophetess' },
    { label: "Gideon's fleece", ref: 'Judges 6:37', quote: 'I will put a fleece of wool in the floor' },
    { label: "Gideon's 300", ref: 'Judges 7:7', quote: 'By the three hundred men that lapped will I save you' },
    { label: 'Samson and the lion', ref: 'Judges 14:6', quote: 'he rent him as he would have rent a kid' },
    { label: 'Three hundred foxes', ref: 'Judges 15:4', quote: 'caught three hundred foxes' },
    { label: 'Samson loses his hair', ref: 'Judges 16:19', quote: 'shave off the seven locks of his head' },
    { label: "Samson's last stand", ref: 'Judges 16:30', quote: 'Let me die with the Philistines' },
  ] },
  { id: 'samuel', title: '1 Samuel', events: [
    { label: 'Hannah prays in tears', ref: '1 Samuel 1:10', quote: 'prayed unto the LORD, and wept sore' },
    { label: 'Samuel hears his name at night', ref: '1 Samuel 3:10', quote: 'Speak; for thy servant heareth' },
    { label: 'Saul is anointed', ref: '1 Samuel 10:1', quote: 'Samuel took a vial of oil, and poured it upon his head' },
    { label: 'David is anointed', ref: '1 Samuel 16:13', quote: 'Samuel took the horn of oil, and anointed him' },
    { label: 'One stone, one giant', ref: '1 Samuel 17:49', quote: 'took thence a stone, and slang it' },
    { label: 'David and Jonathan become friends', ref: '1 Samuel 18:1', quote: 'the soul of Jonathan was knit with the soul of David' },
    { label: "David cuts Saul's robe in the cave", ref: '1 Samuel 24:4', quote: "cut off the skirt of Saul's robe privily" },
  ] },
  { id: 'luke', title: 'Luke', events: [
    { label: 'Gabriel is sent to Mary', ref: 'Luke 1:26', quote: 'the angel Gabriel was sent from God' },
    { label: 'Jesus is laid in a manger', ref: 'Luke 2:7', quote: 'laid him in a manger' },
    { label: 'Found in the temple at twelve', ref: 'Luke 2:46', quote: 'they found him in the temple' },
    { label: 'The Spirit descends like a dove', ref: 'Luke 3:22', quote: 'in a bodily shape like a dove' },
    { label: 'The good Samaritan story', ref: 'Luke 10:33', quote: 'a certain Samaritan, as he journeyed' },
    { label: 'The father runs to his lost son', ref: 'Luke 15:20', quote: 'his father saw him, and had compassion, and ran' },
    { label: 'Zacchaeus up a tree', ref: 'Luke 19:4', quote: 'climbed up into a sycomore tree' },
    { label: 'The road to Emmaus', ref: 'Luke 24:13', quote: 'a village called Emmaus' },
  ] },
  { id: 'acts', title: 'Acts', events: [
    { label: 'Tongues like fire at Pentecost', ref: 'Acts 2:3', quote: 'cloven tongues like as of fire' },
    { label: "Peter's shadow", ref: 'Acts 5:15', quote: 'the shadow of Peter passing by' },
    { label: 'Saul sees a light on the road', ref: 'Acts 9:3', quote: 'there shined round about him a light from heaven' },
    { label: '"Tabitha, arise"', ref: 'Acts 9:40', quote: 'Tabitha, arise' },
    { label: 'Rhoda leaves Peter at the gate', ref: 'Acts 12:14', quote: 'she opened not the gate for gladness' },
    { label: 'Lydia, seller of purple', ref: 'Acts 16:14', quote: 'a seller of purple' },
    { label: 'Singing at midnight in prison', ref: 'Acts 16:25', quote: 'at midnight Paul and Silas prayed, and sang praises' },
    { label: 'Eutychus falls from the window', ref: 'Acts 20:9', quote: 'fell down from the third loft' },
    { label: 'A viper on Malta', ref: 'Acts 28:3', quote: 'there came a viper out of the heat' },
  ] },
];

/** Verses to build and speak (GAM-061, GAM-062). The text comes from the KJV, so they work offline. */
export const MEMORY: Cite[] = [
  { ref: 'John 3:16', quote: 'For God so loved the world' },
  { ref: 'Psalms 23:1', quote: 'The LORD is my shepherd' },
  { ref: 'Philippians 4:13', quote: 'I can do all things through Christ' },
  { ref: 'Proverbs 3:5', quote: 'Trust in the LORD with all thine heart' },
  { ref: 'Joshua 1:9', quote: 'Be strong and of a good courage' },
  { ref: 'Isaiah 40:31', quote: 'they that wait upon the LORD shall renew their strength' },
  { ref: 'Matthew 11:28', quote: 'Come unto me, all ye that labour and are heavy laden' },
  { ref: '2 Timothy 2:15', quote: 'Study to shew thyself approved unto God' },
  { ref: 'Psalms 46:10', quote: 'Be still, and know that I am God' },
  { ref: 'Micah 6:8', quote: 'to do justly, and to love mercy' },
  { ref: 'Hebrews 11:1', quote: 'Now faith is the substance of things hoped for' },
  { ref: '1 John 4:19', quote: 'We love him, because he first loved us' },
  { ref: 'Psalms 119:105', quote: 'Thy word is a lamp unto my feet' },
  { ref: 'Matthew 6:33', quote: 'But seek ye first the kingdom of God' },
  { ref: 'Romans 8:28', quote: 'all things work together for good' },
  { ref: 'Lamentations 3:22–23', quote: 'his compassions fail not. They are new every morning' },
  { ref: 'John 11:35', quote: 'Jesus wept' },
  { ref: 'Psalms 118:24', quote: 'This is the day which the LORD hath made' },
];

/** Versle words (GAM-060): five letters, each shown in a verse once solved. */
export type Word = Cite & { word: string };
const W = (word: string, ref: string, quote: string): Word => ({ word, ref, quote });
export const WORDS: Word[] = [
  W('GRACE', 'Ephesians 2:8', 'For by grace are ye saved through faith'),
  W('FAITH', 'Hebrews 11:1', 'Now faith is the substance of things hoped for'),
  W('MERCY', 'Micah 6:8', 'to love mercy'),
  W('PEACE', 'John 14:27', 'Peace I leave with you'),
  W('LIGHT', 'Psalms 119:105', 'a light unto my path'),
  W('BREAD', 'John 6:35', 'I am the bread of life'),
  W('MANNA', 'Exodus 16:31', 'called the name thereof Manna'),
  W('SHEEP', 'Luke 15:6', 'I have found my sheep which was lost'),
  W('CROWN', 'James 1:12', 'he shall receive the crown of life'),
  W('GLORY', 'Psalms 19:1', 'The heavens declare the glory of God'),
  W('TRUTH', 'John 8:32', 'the truth shall make you free'),
  W('HEART', 'Proverbs 3:5', 'with all thine heart'),
  W('SWORD', 'Ephesians 6:17', 'the sword of the Spirit, which is the word of God'),
  W('HONEY', 'Exodus 16:31', 'wafers made with honey'),
  W('OLIVE', 'Genesis 8:11', 'an olive leaf'),
  W('ALTAR', 'Genesis 8:20', 'Noah builded an altar unto the LORD'),
  W('WATER', 'John 4:14', 'the water that I shall give him'),
  W('STONE', '1 Samuel 17:49', 'took thence a stone'),
  W('DAVID', '1 Samuel 17:49', 'David put his hand in his bag'),
  W('ANGEL', 'Luke 2:10', 'the angel said unto them, Fear not'),
  W('JONAH', 'Jonah 1:17', 'Jonah was in the belly of the fish'),
  W('ISAAC', 'Genesis 21:5', 'his son Isaac was born unto him'),
  W('JACOB', 'Genesis 29:20', 'Jacob served seven years for Rachel'),
  W('MOSES', 'Deuteronomy 34:7', 'Moses was an hundred and twenty years old'),
  W('AARON', 'Exodus 7:12', "Aaron's rod swallowed up their rods"),
  W('CALEB', 'Numbers 14:24', 'my servant Caleb, because he had another spirit with him'),
  W('ENOCH', 'Genesis 5:24', 'Enoch walked with God'),
  W('SILAS', 'Acts 16:25', 'Paul and Silas prayed'),
  W('LYDIA', 'Acts 16:14', 'Lydia, a seller of purple'),
  W('CROSS', '1 Corinthians 1:18', 'the preaching of the cross'),
  W('BLESS', 'Numbers 6:24', 'The LORD bless thee, and keep thee'),
  W('WORLD', 'John 3:16', 'For God so loved the world'),
  W('FLOCK', 'Luke 12:32', 'Fear not, little flock'),
  W('RIVER', 'Psalms 46:4', 'There is a river'),
  W('RAVEN', 'Genesis 8:7', 'he sent forth a raven'),
  W('SHOUT', 'Joshua 6:16', 'Shout; for the LORD hath given you the city'),
  W('SAINT', 'Philippians 4:21', 'Salute every saint in Christ Jesus'),
  W('TRIBE', 'Numbers 1:4', 'a man of every tribe'),
];

/** Tribes (GAM-051): sort 16 words into 4 groups. `books` groups are checked against the book list instead of a verse. */
export type Group = { name: string; words: string[]; cites?: Cite[]; books?: boolean };
export const GROUPS: Group[] = [
  { name: 'Fruit of the Spirit', words: ['Love', 'Joy', 'Peace', 'Longsuffering', 'Gentleness', 'Goodness', 'Meekness', 'Temperance'], cites: [{ ref: 'Galatians 5:22–23', quote: 'the fruit of the Spirit is love, joy, peace, longsuffering, gentleness, goodness, faith, Meekness, temperance' }] },
  { name: 'Armour of God', words: ['Breastplate', 'Shield', 'Helmet', 'Sword'], cites: [{ ref: 'Ephesians 6:14–17', quote: 'the breastplate of righteousness … the shield of faith … the helmet of salvation, and the sword of the Spirit' }] },
  { name: 'Rivers of Eden', words: ['Pison', 'Gihon', 'Hiddekel', 'Euphrates'], cites: [{ ref: 'Genesis 2:11–14', quote: 'The name of the first is Pison' }] },
  { name: 'Among the twelve', words: ['Andrew', 'Philip', 'Bartholomew', 'Thomas', 'Matthew', 'Peter'], cites: [{ ref: 'Matthew 10:2–4', quote: 'The first, Simon, who is called Peter, and Andrew his brother' }] },
  { name: 'Psalm 150 band', words: ['Trumpet', 'Psaltery', 'Harp', 'Timbrel', 'Organs', 'Cymbals'], cites: [{ ref: 'Psalms 150:3–5', quote: 'Praise him with the sound of the trumpet' }] },
  { name: 'Sons of Leah', words: ['Reuben', 'Simeon', 'Levi', 'Judah', 'Issachar', 'Zebulun'], cites: [{ ref: 'Genesis 35:23', quote: "The sons of Leah; Reuben, Jacob's firstborn, and Simeon, and Levi, and Judah, and Issachar, and Zebulun" }] },
  { name: 'Judges of Israel', words: ['Othniel', 'Ehud', 'Shamgar', 'Jephthah', 'Samson', 'Deborah'], cites: [
    { ref: 'Judges 3:9', quote: 'Othniel' }, { ref: 'Judges 3:15', quote: 'Ehud' }, { ref: 'Judges 3:31', quote: 'Shamgar' },
    { ref: 'Judges 12:7', quote: 'Jephthah judged Israel six years' }, { ref: 'Judges 16:30–31', quote: 'he judged Israel twenty years' }, { ref: 'Judges 4:4', quote: 'Deborah, a prophetess' },
  ] },
  { name: 'Seven churches', words: ['Ephesus', 'Smyrna', 'Pergamos', 'Thyatira', 'Sardis', 'Philadelphia', 'Laodicea'], cites: [{ ref: 'Revelation 1:11', quote: 'unto Ephesus, and unto Smyrna, and unto Pergamos, and unto Thyatira, and unto Sardis, and unto Philadelphia, and unto Laodicea' }] },
  { name: 'Mountains', words: ['Sinai', 'Carmel', 'Moriah', 'Horeb', 'Olivet'], cites: [
    { ref: 'Exodus 19:20', quote: 'the LORD came down upon mount Sinai' }, { ref: '1 Kings 18:19', quote: 'unto mount Carmel' },
    { ref: 'Genesis 22:2', quote: 'get thee into the land of Moriah' }, { ref: 'Exodus 3:1', quote: 'even to Horeb' }, { ref: 'Acts 1:12', quote: 'the mount called Olivet' },
  ] },
  { name: 'One-chapter books', words: ['Obadiah', 'Philemon', '2 John', '3 John', 'Jude'], books: true },
  { name: 'Gospels', words: ['Matthew', 'Mark', 'Luke', 'John'], books: true },
  { name: 'Minor prophets', words: ['Hosea', 'Joel', 'Amos', 'Micah', 'Nahum', 'Habakkuk', 'Zephaniah', 'Haggai', 'Malachi'], books: true },
  { name: 'Plagues on Egypt', words: ['Frogs', 'Lice', 'Flies', 'Hail', 'Locusts', 'Darkness'], cites: [
    { ref: 'Exodus 8:6', quote: 'the frogs came up' }, { ref: 'Exodus 8:17', quote: 'it became lice in man, and in beast' }, { ref: 'Exodus 8:24', quote: 'grievous swarm of flies' },
    { ref: 'Exodus 9:23', quote: 'the LORD sent thunder and hail' }, { ref: 'Exodus 10:13', quote: 'the east wind brought the locusts' }, { ref: 'Exodus 10:22', quote: 'a thick darkness in all the land of Egypt' },
  ] },
];

/** Book Order sections (GAM-063): the usual Protestant grouping of the 66 books. */
export const SECTIONS: [name: string, count: number][] = [
  ['Law', 5], ['History', 12], ['Poetry and Wisdom', 5], ['Major Prophets', 5], ['Minor Prophets', 12],
  ['Gospels', 4], ['Acts', 1], ["Paul's letters", 13], ['Other letters', 8], ['Revelation', 1],
];
