// Pilgrim's Road content (GAM-027, Appendix A.16). Every card points to a verse, checked against the KJV in
// content.test.ts (GAM-007). Jokes are about church life everyone shares, never a real person or church (GAM-091).
// The landmarks are places in John Bunyan's The Pilgrim's Progress (1678, public domain), told in our own words and
// read against the Project Gutenberg text.
import type { Cite } from './facts';

/** The nine of Galatians 5:22–23 in everyday words. The KJV says longsuffering, gentleness, faith, meekness and temperance
 *  where we say patience, kindness, faithfulness, gentleness and self-control. */
export const FRUITS = ['Love', 'Joy', 'Peace', 'Patience', 'Kindness', 'Goodness', 'Faithfulness', 'Gentleness', 'Self-control'] as const;
export type Fruit = (typeof FRUITS)[number];
export const ROAD_CITES: Record<'fruit' | 'treasure' | 'together' | 'help' | 'forgive' | 'give' | 'rest' | 'real' | 'home', Cite> = {
  fruit: { ref: 'Galatians 5:22–23', quote: 'the fruit of the Spirit is love, joy, peace, longsuffering, gentleness, goodness, faith' },
  treasure: { ref: 'Matthew 6:20', quote: 'lay up for yourselves treasures in heaven' },
  together: { ref: 'Ecclesiastes 4:9', quote: 'Two are better than one' },
  help: { ref: 'Galatians 6:2', quote: "Bear ye one another's burdens" },
  forgive: { ref: 'Colossians 3:13', quote: 'Forbearing one another, and forgiving one another' },
  give: { ref: 'Acts 20:35', quote: 'It is more blessed to give than to receive' },
  rest: { ref: 'Mark 6:31', quote: 'Come ye yourselves apart into a desert place, and rest a while' },
  real: { ref: 'Psalms 107:2', quote: 'Let the redeemed of the LORD say so' },
  home: { ref: 'Ephesians 2:8–9', quote: 'the gift of God: Not of works, lest any man should boast' },
};

/** Something that happens on the way. `story` finishes the sentence "Ana ..." in the Life Story at the end. */
export type LifeCard = Cite & { id: string; fruit: Fruit; line: string; story: string };
export const LIFE: LifeCard[] = [
  { id: 'alto', fruit: 'Joy', line: 'You joined the choir. They needed a tenor. You are now an alto.', story: 'became an alto by accident', ref: 'Psalms 100:1', quote: 'Make a joyful noise unto the LORD' },
  { id: 'nap', fruit: 'Peace', line: 'You were on four rotas. Now you are on the sofa. Best nap of your life.', story: 'left four rotas for one very good nap', ref: 'Psalms 127:2', quote: 'he giveth his beloved sleep' },
  { id: 'fund', fruit: 'Patience', line: 'Building fund, year 14. There is a new thermometer poster.', story: 'gave to year 14 of the building fund', ref: 'Hebrews 10:36', quote: 'For ye have need of patience' },
  { id: 'youth', fruit: 'Faithfulness', line: 'You were "just visiting" the youth group. That was nine years ago. You have the keys.', story: 'only popped into the youth group and stayed nine years', ref: 'Luke 16:10', quote: 'He that is faithful in that which is least is faithful also in much' },
  { id: 'giggle', fruit: 'Self-control', line: 'You laughed in the silent prayer. Then you had to not laugh. For four minutes.', story: 'nearly survived a silent prayer', ref: 'Ecclesiastes 3:4', quote: 'A time to weep, and a time to laugh' },
  { id: 'casserole', fruit: 'Kindness', line: 'New baby on your street. You turn up with a lasagne and leave before they have to tidy.', story: 'delivered a lasagne and left quickly', ref: 'Hebrews 13:16', quote: 'But to do good and to communicate forget not' },
  { id: 'chairs', fruit: 'Goodness', line: 'You stacked every chair. Nobody saw. Well.', story: 'stacked every chair when nobody was looking', ref: 'Matthew 6:4', quote: 'thy Father which seeth in secret himself shall reward thee openly' },
  { id: 'carpark', fruit: 'Patience', line: 'Forty minutes to leave the church car park. You waved everyone in.', story: 'let the whole car park out first', ref: 'Proverbs 16:32', quote: 'He that is slow to anger is better than the mighty' },
  { id: 'wrongnumber', fruit: 'Gentleness', line: 'Someone was sharp with you in the group chat. You typed four replies and sent the kind one.', story: 'sent the kind reply', ref: 'Proverbs 15:1', quote: 'A soft answer turneth away wrath' },
  { id: 'lastslice', fruit: 'Self-control', line: 'One slice of cake left at the bring-and-share. You looked at it. You walked away.', story: 'walked away from the last slice of cake', ref: 'Proverbs 25:28', quote: 'He that hath no rule over his own spirit is like a city that is broken down' },
  { id: 'move', fruit: 'Love', line: 'A friend is moving house. Third floor, no lift, one piano.', story: 'helped a friend move a piano up three floors', ref: 'Proverbs 17:17', quote: 'A friend loveth at all times' },
  { id: 'sunrise', fruit: 'Joy', line: 'You got up for the sunrise service. It rained. You sang anyway.', story: 'sang through a very wet sunrise service', ref: 'Psalms 30:5', quote: 'joy cometh in the morning' },
  { id: 'newjob', fruit: 'Faithfulness', line: 'The job you prayed for said no. The one you forgot about said yes.', story: 'got a job after forgetting all about applying', ref: 'Proverbs 16:9', quote: 'the LORD directeth his steps' },
  { id: 'hospital', fruit: 'Love', line: 'You sat in a waiting room with someone all night. You hardly said a word. It was the right number.', story: 'sat up all night in a waiting room with a friend', ref: 'Romans 12:15', quote: 'weep with them that weep' },
  { id: 'lost', fruit: 'Peace', line: 'You were lost for two hours and too proud to ask. You found the best view of the trip.', story: 'got lost and found the best view', ref: 'Psalms 23:2', quote: 'he leadeth me beside the still waters' },
  { id: 'neighbour', fruit: 'Kindness', line: "You finally learned your neighbour's name. It only took six years and a parcel.", story: "learned a neighbour's name after six years", ref: 'Mark 12:31', quote: 'Thou shalt love thy neighbour as thyself' },
  { id: 'sorry', fruit: 'Gentleness', line: 'You were wrong. You said so. Out loud. In the same week.', story: 'said sorry in the same week', ref: 'James 5:16', quote: 'Confess your faults one to another' },
  { id: 'tea', fruit: 'Goodness', line: 'You made the tea after the service. For ninety. With one kettle.', story: 'made tea for ninety with one kettle', ref: 'Galatians 6:9', quote: 'let us not be weary in well doing' },
];

/** The callings at the first fork. Each brings one card and one treasure: none is holier than another. */
export type Way = Cite & { id: string; name: string; line: string; fruit: Fruit };
export const CALLINGS: Way[] = [
  { id: 'teaching', name: 'Teaching', line: 'You explain things until they click.', fruit: 'Patience', ref: 'Romans 12:7', quote: 'he that teacheth, on teaching' },
  { id: 'building', name: 'Building', line: 'You see a wobbly shelf and cannot rest.', fruit: 'Faithfulness', ref: 'Nehemiah 2:18', quote: 'Let us rise up and build' },
  { id: 'healing', name: 'Healing', line: 'People tell you where it hurts.', fruit: 'Gentleness', ref: 'Luke 10:34', quote: 'bound up his wounds, pouring in oil and wine' },
  { id: 'farming', name: 'Farming', line: 'You grow things, and you know about waiting.', fruit: 'Goodness', ref: 'Mark 4:28', quote: 'first the blade, then the ear, after that the full corn in the ear' },
  { id: 'music', name: 'Music', line: 'There is always a tune. Sometimes it is even in key.', fruit: 'Joy', ref: 'Psalms 33:3', quote: 'play skilfully with a loud noise' },
  { id: 'leading', name: 'Leading', line: 'Somebody has to hold the map.', fruit: 'Self-control', ref: 'Proverbs 11:14', quote: 'in the multitude of counsellors there is safety' },
  { id: 'serving', name: 'Serving', line: 'You were washing up before anyone asked.', fruit: 'Kindness', ref: 'John 13:14', quote: "ye also ought to wash one another's feet" },
];
/** The three roads at the second fork. Same length, same number of cards, different stories. */
export const ROADS: (Way & { cards: LifeCard[] })[] = [
  { id: 'family', name: 'Family', line: 'The people round your table, however they got there.', fruit: 'Love', ref: 'Psalms 68:6', quote: 'God setteth the solitary in families', cards: [
    { id: 'f-table', fruit: 'Joy', line: 'Eleven for lunch. You own six chairs. Someone is on the piano stool and thriving.', story: 'fed eleven people with six chairs', ref: 'Acts 2:46', quote: 'did eat their meat with gladness and singleness of heart' },
    { id: 'f-teen', fruit: 'Patience', line: 'You asked a teenager how their day was. "Fine." You asked again tomorrow.', story: 'kept asking a teenager about their day', ref: '1 Corinthians 13:4', quote: 'Charity suffereth long, and is kind' },
    { id: 'f-gran', fruit: 'Kindness', line: 'Granny told you the same story. You asked the good question again.', story: "listened to Granny's best story again", ref: 'Proverbs 23:22', quote: 'despise not thy mother when she is old' },
    { id: 'f-stay', fruit: 'Goodness', line: 'A friend needed the spare room for a week. It is month five. They do the bins now.', story: 'lent out the spare room for a week, or five months', ref: 'Romans 12:13', quote: 'given to hospitality' },
  ] },
  { id: 'study', name: 'Study', line: 'More books, more questions, more tea.', fruit: 'Love', ref: 'Proverbs 4:7', quote: 'with all thy getting get understanding', cards: [
    { id: 's-books', fruit: 'Self-control', line: 'You went in for one book. You came out with one book. Witnesses were called.', story: 'left a bookshop with only one book', ref: 'Ecclesiastes 12:12', quote: 'of making many books there is no end' },
    { id: 's-ask', fruit: 'Gentleness', line: 'You put your hand up and said "I don\'t understand." Half the room breathed out.', story: 'asked the question half the room was hiding', ref: 'James 1:5', quote: 'If any of you lack wisdom, let him ask of God' },
    { id: 's-lev', fruit: 'Patience', line: 'You read all of Leviticus. In order. You have thoughts about mildew.', story: 'read all of Leviticus, in order', ref: '2 Timothy 3:16', quote: 'All scripture is given by inspiration of God' },
    { id: 's-tutor', fruit: 'Kindness', line: 'You helped someone else pass the exam you failed twice.', story: 'helped a friend pass a very hard exam', ref: 'Proverbs 27:17', quote: 'Iron sharpeneth iron' },
  ] },
  { id: 'mission', name: 'Mission', line: 'Far away or two doors down.', fruit: 'Love', ref: 'Isaiah 6:8', quote: 'Here am I; send me', cards: [
    { id: 'm-bus', fruit: 'Joy', line: 'The bus broke down. The whole village came out to push. There was singing.', story: 'pushed a bus with a whole village', ref: 'Romans 15:24', quote: 'I be somewhat filled with your company' },
    { id: 'm-lang', fruit: 'Gentleness', line: 'You tried the language. You ordered a wardrobe for lunch. They loved you for trying.', story: 'ordered a wardrobe for lunch in a new language', ref: '1 Corinthians 9:22', quote: 'I am made all things to all men' },
    { id: 'm-suitcase', fruit: 'Self-control', line: 'Your suitcase went to another country. You managed with two shirts, and rather liked it.', story: 'lived happily out of two shirts', ref: 'Philippians 4:11', quote: 'in whatsoever state I am, therewith to be content' },
    { id: 'm-door', fruit: 'Goodness', line: 'You knocked on a door two streets away. They had been hoping someone would.', story: 'knocked on the right door two streets away', ref: 'Hebrews 13:2', quote: 'Be not forgetful to entertain strangers' },
  ] },
];

/** Pilgrim mode: places from Bunyan, in the order Christian comes to them. */
export type Landmark = Cite & { name: string; line: string; fruit: Fruit };
export const LANDMARKS: Landmark[] = [
  { name: 'The Slough of Despond', line: 'A bog, and Christian is sinking in it. Someone called Help gives him a hand out.', fruit: 'Kindness', ref: 'Psalms 40:2', quote: 'out of the miry clay, and set my feet upon a rock' },
  { name: 'The Wicket Gate', line: 'A small gate and a loud knock. It opens.', fruit: 'Faithfulness', ref: 'Matthew 7:7', quote: 'knock, and it shall be opened unto you' },
  { name: 'The Cross', line: "Christian comes up to the cross, and the burden drops off his back and rolls away.", fruit: 'Love', ref: '1 Peter 2:24', quote: 'his own self bare our sins in his own body on the tree' },
  { name: 'Hill Difficulty', line: 'Straight up. There is a nice arbour half way. Christian falls asleep in it and drops his roll.', fruit: 'Self-control', ref: 'Isaiah 40:31', quote: 'they shall walk, and not faint' },
  { name: 'The Palace Beautiful', line: 'Supper, good company, and a bedroom that faces the sunrise.', fruit: 'Joy', ref: 'Hebrews 13:1', quote: 'Let brotherly love continue' },
  { name: 'The Valley of Humiliation', line: 'Christian meets Apollyon here and stands his ground.', fruit: 'Gentleness', ref: 'Ephesians 6:13', quote: 'having done all, to stand' },
  { name: 'Vanity Fair', line: 'Everything is for sale, all year round. The pilgrims only want to buy the truth.', fruit: 'Self-control', ref: 'Proverbs 23:23', quote: 'Buy the truth, and sell it not' },
  { name: 'Doubting Castle', line: 'Locked in by Giant Despair, until Christian remembers he has had a key all along. It is called Promise.', fruit: 'Patience', ref: '2 Corinthians 1:20', quote: 'all the promises of God in him are yea' },
  { name: 'The Delectable Mountains', line: 'Shepherds, gardens, and a first look at the gates.', fruit: 'Peace', ref: 'Psalms 121:1', quote: 'I will lift up mine eyes unto the hills' },
  { name: 'The river', line: 'No bridge. Hopeful keeps his friend\'s head above water: "I feel the bottom, and it is good."', fruit: 'Faithfulness', ref: 'Isaiah 43:2', quote: 'When thou passest through the waters, I will be with thee' },
];

/** Real Life cards: light, never a confession, and passing costs nothing. */
export const REAL_LIFE = [
  'Who taught you something you still use every week?',
  'What is the best meal anyone has ever made you?',
  'Tell us about a time you got properly lost.',
  'Which song takes you straight back to being ten?',
  'What did you want to be when you were small? How close did you get?',
  'Who would you call at two in the morning?',
  'What is the kindest thing a stranger has done for you?',
  'What is something hard that you are glad you did?',
  'Which door closed on you and turned out to be a favour?',
  'What small thing made you happy this week?',
  'Who in this room has helped you? Say how.',
  'What would you tell yourself five years ago?',
  'What have you prayed about for a long time?',
  'Where do you go when you need quiet?',
];
/** Small, silly things to forgive. Nobody has to bring up a real one. */
export const TO_FORGIVE = ['eating the snacks before we set off', 'the singing', 'reading the map upside down', '"it\'s just round this corner"', 'the shortcut', 'packing eleven pairs of shoes', 'saying "are we there yet" on day one', 'the snoring', 'the good umbrella', 'walking ahead and then saying "keep up"'];
/** What a pilgrim wears and brings. Looks only: it changes nothing (GAM-019). */
export const FEET = ['sandals', 'church shoes', 'wellies', 'odd socks', 'new trainers', 'borrowed boots'];
export const BRINGS = ['a squeaky cart', 'a flask of tea', 'a very big Bible', 'a guitar with five strings', 'a packed lunch', 'an optimistic umbrella'];
