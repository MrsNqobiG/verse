// "A verse for today" (never "God's message"). A short line from the KJV for each day, the same for everyone. Every line is
// checked word for word against the King James text in daily.test.ts, and again on the phone before it shows.
export type Daily = { book: string; chapter: number; verse: number; label: string; quote: string; /** Read by the natural voice ahead of time, so it plays offline. */ audio?: string };
const v = (book: string, chapter: number, verse: number, quote: string, audio?: string): Daily => ({ book, chapter, verse, quote, audio, label: `${book === 'Psalms' ? 'Psalm' : book} ${chapter}:${verse}` });
export const DAILY: Daily[] = [
  v('Psalms', 46, 10, 'Be still, and\nknow that I am God.', 'ps46-10'),
  v('Lamentations', 3, 23, 'They are new\nevery morning.'),
  v('Psalms', 23, 1, 'The LORD is my shepherd;\nI shall not want.'),
  v('John', 1, 5, 'And the light\nshineth in darkness.'),
  v('Isaiah', 43, 1, 'I have called thee by thy name;\nthou art mine.'),
  v('Psalms', 19, 1, 'The heavens declare\nthe glory of God.'),
  v('Matthew', 11, 28, 'Come unto me, all ye that labour\nand are heavy laden.'),
  v('Psalms', 121, 2, 'My help cometh\nfrom the LORD.'),
  v('1 John', 4, 19, 'We love him, because\nhe first loved us.'),
  v('Psalms', 27, 1, 'The LORD is my light\nand my salvation.'),
  v('Isaiah', 40, 31, 'They shall mount up\nwith wings as eagles.'),
  v('Zephaniah', 3, 17, 'He will joy over thee\nwith singing.'),
  v('Psalms', 34, 8, 'O taste and see that\nthe LORD is good.'),
  v('John', 14, 27, 'Peace I leave with you,\nmy peace I give unto you.'),
  v('Psalms', 147, 4, 'He telleth the number of the stars;\nhe calleth them all by their names.'),
  v('Romans', 8, 31, 'If God be for us,\nwho can be against us?'),
  v('Exodus', 33, 14, 'My presence shall go with thee,\nand I will give thee rest.'),
  v('Psalms', 139, 14, 'I am fearfully\nand wonderfully made.'),
  v('Micah', 6, 8, 'To do justly, and to love mercy,\nand to walk humbly with thy God.'),
  v('Psalms', 118, 24, 'This is the day which\nthe LORD hath made.'),
  v('2 Corinthians', 12, 9, 'My grace is\nsufficient for thee.'),
  v('Job', 38, 7, 'The morning stars\nsang together.'),
  v('Psalms', 56, 3, 'What time I am afraid,\nI will trust in thee.'),
  v('Hebrews', 13, 5, 'I will never leave thee,\nnor forsake thee.'),
  v('Psalms', 8, 3, 'The moon and the stars,\nwhich thou hast ordained.'),
  v('Galatians', 6, 9, 'Let us not be weary\nin well doing.'),
  v('John', 8, 12, 'I am the light\nof the world.'),
  v('Psalms', 100, 5, 'The LORD is good;\nhis mercy is everlasting.'),
  v('Joshua', 1, 9, 'Be strong and\nof a good courage.'),
  v('Isaiah', 9, 2, 'The people that walked in darkness\nhave seen a great light.'),
  v('Philippians', 4, 4, 'Rejoice in the Lord alway:\nand again I say, Rejoice.'),
];
/** One a day, in turn, by the phone's own calendar. */
export const verseOfDay = (d: Date): Daily => DAILY[Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000) % DAILY.length];
