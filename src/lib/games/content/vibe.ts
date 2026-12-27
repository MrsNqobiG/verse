import type { Quiz } from '../../vibe';

// Vibe Check for two, and for a room (GAM-102, GAM-105, GAM-106). Same guardrails as every quiz (GAM-110): kind results,
// no villains, nothing about sin, salvation or anyone's mental health. Each quote is checked word for word against the KJV.
export const DUO: Quiz = {
  id: 'duo',
  title: 'Which Bible duo are you two?',
  blurb: 'Two people, one phone, one answer each time. Yes, you have to agree.',
  minutes: 3,
  duo: true,
  results: [
    { id: 'jonathan', title: 'David and Jonathan', tag: 'One soul, two phones', ref: '1 Samuel 18:1', open: '1 Samuel 18', quote: 'the soul of Jonathan was knit with the soul of David', body: "You clicked, and that was that. Same joke, same second, no explanation needed. Tell each other the good things out loud too. Jonathan did." },
    { id: 'naomi', title: 'Ruth and Naomi', tag: 'Nobody goes home alone', ref: 'Ruth 1:16', open: 'Ruth 1', quote: 'whither thou goest, I will go', body: "You've seen each other on the worst days and nobody left. You don't make a fuss about it. You just turn up with a bag packed. Take turns being the one who's looked after." },
    { id: 'silas', title: 'Paul and Silas', tag: 'Midnight singalong', ref: 'Acts 16:25', open: 'Acts 16', quote: 'at midnight Paul and Silas prayed, and sang praises unto God: and the prisoners heard them', body: "Put you two somewhere awful and there's a song within the hour. You're louder than you think, and more people are listening than you know. Keep singing." },
    { id: 'martha', title: 'Martha and Mary', tag: 'One pours, one listens', ref: 'Luke 10:39–40', open: 'Luke 10', quote: 'But Martha was cumbered about much serving', body: "One of you is wiping the counter. The other is deep in conversation and hasn't noticed. You'd be lost without each other. Sit down together tonight. The dishes can wait." },
    { id: 'aquila', title: 'Priscilla and Aquila', tag: 'Tents, tea and a spare bed', ref: 'Acts 18:3', open: 'Acts 18', quote: 'for by their occupation they were tentmakers', body: "You make things, you fix things, and someone's always staying over. Paul came to work with them and moved in. Put a night in the diary with nobody else in it." },
    { id: 'aaron', title: 'Moses and Aaron', tag: 'One thinks, one talks', ref: 'Exodus 4:16', open: 'Exodus 4', quote: 'he shall be thy spokesman unto the people', body: "One of you has the thought, the other has the words. Apart, you're a bit stuck. Together, you could walk into a palace. Swap jobs once in a while, just to see what happens." },
  ],
  questions: [
    { q: 'A free Saturday together looks like…', a: [['Same sofa, no plan, five hours', 'jonathan'], ["Wherever the other one has to be", 'naomi'], ["Something quiet that didn't stay quiet", 'silas'], ['One cooking, one talking', 'martha']] },
    { q: 'How does a plan happen?', a: [['We both think of it at once', 'jonathan'], ['One writes the list, one loses it', 'martha'], ["We split the jobs and it's done by lunch", 'aquila'], ['One has the idea, one makes the calls', 'aaron']] },
    { q: 'The car breaks down. You two…', a: [['Wait it out, together', 'naomi'], ['Sing. Badly. For an hour', 'silas'], ['Find the toolbox', 'aquila'], ['One thinks, one flags someone down', 'aaron']] },
    { q: 'Your chat is mostly…', a: [['Jokes nobody else would get', 'jonathan'], ['"Home safe?"', 'naomi'], ['"Are you helping or not?"', 'martha'], ["Photos of things we're fixing", 'aquila']] },
    { q: 'How did you two become you two?', a: [['Life got hard and we stayed', 'naomi'], ['Thrown in at the deep end', 'silas'], ["We've always been stuck with each other", 'martha'], ['One of us needed backup', 'aaron']] },
    { q: 'What do people say about you?', a: [['"You\'re basically one person"', 'jonathan'], ['"You\'re very loud for two people"', 'silas'], ['"Your door is always open"', 'aquila'], ['"Let the other one speak"', 'aaron']] },
    { q: 'At a party, find us…', a: [['In a corner, crying with laughter', 'jonathan'], ['Leaving at the same time', 'naomi'], ['Somehow hosting it', 'aquila'], ['One working the room, one holding the coats', 'aaron']] },
    { q: 'One of you has had a day. The other…', a: [['Puts the worship playlist on, loud', 'silas'], ['Puts the kettle on and listens', 'martha'], ['Finds a job you can do side by side', 'aquila'], ['Does the talking so you don\'t have to', 'aaron']] },
    { q: 'What would you two even argue about?', a: [["Nothing. It's suspicious", 'jonathan'], ["Who's looking after who", 'naomi'], ['Whose idea this was', 'silas'], ['The dishes', 'martha']] },
  ],
};

export type Trait = 'home' | 'bold' | 'wise' | 'build' | 'heart';
/** What each result brings to a room, so any mix of them adds up to a group (GAM-102). */
export const TRAITS: Record<string, Record<string, Trait>> = {
  character: { martha: 'home', peter: 'bold', ruth: 'heart', barnabas: 'heart', lydia: 'home', nehemiah: 'build', thomas: 'wise', deborah: 'bold' },
  trope: { front: 'bold', philosopher: 'wise', snack: 'home', aunty: 'heart', planner: 'build', sound: 'build', late: 'bold', host: 'home', scholar: 'wise', volunteer: 'heart' },
  disciple: { peter: 'bold', thomas: 'wise', john: 'heart', andrew: 'home', matthew: 'build' },
  snack: { manna: 'wise', loaves: 'home', locusts: 'bold', honey: 'heart', figs: 'build' },
};
export type Room = { title: string; body: string; ref: string; quote: string };
export const ROOMS: Record<Trait | 'mix', Room> = {
  home: { title: 'The Acts 2 church', body: 'Shared snacks, shared everything. Nobody leaves hungry, and nobody leaves when they said they would.', ref: 'Acts 2:46', quote: 'breaking bread from house to house' },
  bold: { title: 'The four friends on the roof', body: "Door blocked? Lovely, there's a roof. You'd carry a friend anywhere and explain the ceiling afterwards.", ref: 'Mark 2:4', quote: 'they uncovered the roof where he was' },
  wise: { title: 'The Bereans', body: "Warm, welcoming, and they'll be looking that up. Every group chat needs you. Every group chat fears you.", ref: 'Acts 17:11', quote: 'searched the scriptures daily' },
  build: { title: "Nehemiah's wall crew", body: 'Someone said "we should" and there was already a rota. Fifty-two days, one wall, no committee.', ref: 'Nehemiah 4:6', quote: 'the people had a mind to work' },
  heart: { title: 'The Ephesian goodbye', body: 'Nobody leaves without a hug. Then another hug, at the car. Allow forty minutes.', ref: 'Acts 20:37', quote: "fell on Paul's neck, and kissed him" },
  mix: { title: 'The whole body', body: 'A bit of everything, and somehow it walks. Nobody here is a spare part.', ref: '1 Corinthians 12:14', quote: 'For the body is not one member, but many' },
};
/** One to talk about after each reveal, if the group wants it (GAM-106). */
export const TALK = [
  'Is this accurate? Defend yourself.',
  'Where have you seen this in your life this year?',
  'Everyone else: tell the story that proves it.',
  'Which bit would your oldest friend agree with?',
  'Who here saw this coming?',
  'What would you swap, and what are you keeping?',
];
export const TALK_DUO = [
  'Is this accurate? Defend yourselves.',
  'Where have you seen this in the two of you this year?',
  'Which one of you is which?',
  'What does the other one do that you never say thank you for?',
];
