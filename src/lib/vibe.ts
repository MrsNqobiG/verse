// Vibe Check quizzes (GAM-100 to GAM-111). For fun and reflection, never a psychological or spiritual test.
// Guardrails (GAM-110): every result is kind; no villains; nothing about sin, salvation, doctrine or mental health;
// jokes never target real people, churches, denominations or anyone's struggles.
// Verse references were chosen to fit the result and must be re-checked against the Bible text in content review (PIPE).
export type Result = { id: string; title: string; tag: string; body: string; ref: string; open: string; quote?: string };
import { DUO } from './games/content/vibe';
/** `duo`: two people, one shared answer per question (GAM-105). */
export type Quiz = { duo?: boolean; id: string; title: string; blurb: string; minutes: number; questions: { q: string; a: [string, string][] }[]; results: Result[] };

export const CHARACTER: Quiz = {
  id: 'character',
  title: 'Which Bible character are you?',
  blurb: 'Eight questions. Zero judgement. One very accurate read.',
  minutes: 2,
  results: [
    { id: 'martha', title: 'Martha', tag: 'The one holding it all together', ref: 'Luke 10:41–42', open: 'Luke 10', body: "You know where the extra chairs are, who's bringing what, and that the urn needs switching on 20 minutes early. Nothing happens without you. Gentle reminder from your bestie: you're also invited to sit down." },
    { id: 'peter', title: 'Peter', tag: 'Bold first, details later', ref: 'Matthew 14:29', open: 'Matthew 14', body: 'Voice note first, think second. Sometimes you walk on water, sometimes you sink a little, and either way you climb back out laughing. Everyone wants you in their corner.' },
    { id: 'ruth', title: 'Ruth', tag: 'Loyal to the bone', ref: 'Ruth 1:16', open: 'Ruth 1', body: "\"Where you go, I go\" isn't a lyric to you, it's a lifestyle. When things get hard you don't ghost, you show up with snacks. That kind of loyalty is rare. Don't let anyone take it for granted." },
    { id: 'barnabas', title: 'Barnabas', tag: 'Professional hype person', ref: 'Acts 4:36', open: 'Acts 4', body: 'Your name literally means "son of encouragement". You spot the new person, back the underdog and somehow make everyone braver than they feel. The group chat runs on your energy.' },
    { id: 'lydia', title: 'Lydia', tag: 'Door open, kettle on', ref: 'Acts 16:15', open: 'Acts 16', body: 'People walk into your space and instantly feel at home. You host like it is a spiritual gift (it is). Bonus points for always having the good biscuits.' },
    { id: 'nehemiah', title: 'Nehemiah', tag: 'Has a plan. And a backup plan.', ref: 'Nehemiah 6:15', open: 'Nehemiah 6', body: 'You saw a broken wall and thought "52 days, tops." Lists, timelines, colour-coded everything. Just schedule some rest between rebuilds, legend.' },
    { id: 'thomas', title: 'Thomas', tag: 'Asks for receipts', ref: 'John 20:28', open: 'John 20', body: 'You ask the question everyone else is too shy to ask. You want to see it for yourself, and once you do, you are all in. Honest faith is still faith.' },
    { id: 'deborah', title: 'Deborah', tag: 'Calm in the chaos', ref: 'Judges 4:4–5', open: 'Judges 4', body: 'People come to you for wisdom, and you somehow make the hard call sound easy. When it is time to move, you lead from the front. Main-character energy, used for good.' },
  ],
  questions: [
    { q: 'Saturday morning, no plans. You…', a: [['Make a list and sort the house', 'martha'], ['Say yes to the first fun invite', 'peter'], ['Check on a friend who went quiet', 'barnabas'], ['Start the project you have been planning', 'nehemiah']] },
    { q: 'In the group chat you are the one who…', a: [['Asks "wait, source?"', 'thomas'], ['Sends a voice note before thinking', 'peter'], ['Hypes everyone up', 'barnabas'], ['Sorts out when and where', 'deborah']] },
    { q: 'Friends come over. You are…', a: [['In the kitchen making sure there is enough', 'martha'], ['At the door before they knock', 'lydia'], ['The one who stays to wash up', 'ruth'], ['On the couch asking deep questions', 'thomas']] },
    { q: 'A big decision lands on you. You…', a: [['Gather everyone and make the call', 'deborah'], ['Pray, then plan it step by step', 'nehemiah'], ['Jump in and figure it out mid-air', 'peter'], ['Ask a hundred questions first', 'thomas']] },
    { q: 'How you love people at church:', a: [['Showing up, every single time', 'ruth'], ['Welcoming the newcomer', 'barnabas'], ['Hosting small group at yours', 'lydia'], ['Keeping the rota alive', 'martha']] },
    { q: 'Which compliment hits hardest?', a: [['"You are so loyal"', 'ruth'], ['"You get things built"', 'nehemiah'], ['"You make everyone feel at home"', 'lydia'], ['"You are wise and steady"', 'deborah']] },
    { q: 'Pick a superpower:', a: [['Never running out of energy', 'peter'], ['Making any place feel like home', 'lydia'], ['Seeing through nonsense', 'thomas'], ['Rallying people to a cause', 'deborah']] },
    { q: 'What do your friends say you need to hear?', a: [['"Sit down, it is done"', 'martha'], ['"Not everything is your project"', 'nehemiah'], ['"Your kindness is noticed"', 'barnabas'], ['"You do not have to carry everyone"', 'ruth']] },
  ],
};

export const TROPE: Quiz = {
  id: 'trope',
  title: 'Which church trope are you?',
  blurb: "We've all met them. Plot twist: you might be one.",
  minutes: 2,
  results: [
    { id: 'front', title: 'The Front-Row Worshipper', tag: 'Hands up before the intro ends', ref: 'Psalm 150:6', open: 'Psalm 150', body: "You don't do half-hearted. First note of the song and you're already in it, eyes closed, fully present. Your joy is contagious and the back row secretly loves it." },
    { id: 'philosopher', title: 'The Back-Row Philosopher', tag: 'Three questions for the parking lot', ref: 'Acts 17:11', open: 'Acts 17', body: "You arrive quietly, think deeply, and save three questions for the pastor that you'll ask in the parking lot. Your questions make everyone think harder. Keep asking." },
    { id: 'snack', title: 'The Snack Table Minister', tag: 'Fellowship, but make it food', ref: 'Acts 2:46', open: 'Acts 2', body: 'You understand that half of fellowship happens next to the biscuits. People open up over tea, and you make sure the tea is there. Ministry with crumbs.' },
    { id: 'aunty', title: 'The Group Chat Aunty', tag: 'Good morning stickers, daily', ref: '1 Thessalonians 5:11', open: '1 Thessalonians 5', body: 'Sunrise GIF at 5:42am, a blessing for everyone, a reminder about Sunday. You keep the whole community connected, and somehow you always know who needs a call.' },
    { id: 'planner', title: 'The "I\'ll Pray About It" Planner', tag: 'Spreadsheet in one hand, faith in the other', ref: 'Proverbs 16:9', open: 'Proverbs 16', body: "You make the plan and hold it loosely. Calendar synced, options weighed, then you genuinely pray about it (and yes, sometimes it's also a polite no). Wisdom looks good on you." },
    { id: 'sound', title: 'The Sound Booth Mystic', tag: 'Fader up, spirit up', ref: 'Psalm 33:3', open: 'Psalm 33', body: "Nobody sees you, everybody hears you. You fix the feedback before anyone notices and you know exactly when to bring the keys in. Quiet excellence is still excellence." },
    { id: 'late', title: 'The Late-but-Loud Arrival', tag: 'Fashionably late, faithfully present', ref: 'Matthew 20:9', open: 'Matthew 20', body: 'You walk in during the second song, waving at everyone. Time is a suggestion, but your warmth is not. The latecomers in that parable got the full reward too, just saying.' },
    { id: 'host', title: 'The Hospitality MVP', tag: 'Your house, everyone\'s home', ref: 'Romans 12:13', open: 'Romans 12', body: "Newcomer? Invited for lunch. Moving house? You're there with a van and sandwiches. You turn strangers into family faster than anyone." },
    { id: 'scholar', title: 'The Note-Taking Scholar', tag: 'Three highlighter colours, minimum', ref: '2 Timothy 2:15', open: '2 Timothy 2', body: 'You have a system. Cross-references, margin notes, a journal with tabs. You study to show yourself approved and your notes could honestly be a podcast.' },
    { id: 'volunteer', title: 'The Volunteer for Everything', tag: 'Here am I, send me (again)', ref: 'Isaiah 6:8', open: 'Isaiah 6', body: "Kids' church, car park, coffee, chairs. Your hand goes up before the announcement finishes. You're a gift. Also, learning to say no is allowed and still holy." },
  ],
  questions: [
    { q: 'Sunday, 8:55am. Where are you?', a: [['Front row, already warming up', 'front'], ['Sound booth, checking mics', 'sound'], ['Still parking, honestly', 'late'], ['Setting out the cups', 'snack'], ['Back row, coffee in hand', 'philosopher']] },
    { q: 'Your phone during the sermon:', a: [['Notes app, typing furiously', 'scholar'], ['Replying to the group chat (quietly)', 'aunty'], ['Calendar, slotting in the next event', 'planner'], ['Volunteer rota, signing up', 'volunteer'], ['Face down, fully in the moment', 'front']] },
    { q: 'Someone new walks in. You…', a: [['Invite them for Sunday lunch', 'host'], ['Offer them tea and a biscuit', 'snack'], ['Add them to the group chat', 'aunty'], ['Wave from across the room on your way in', 'late'], ['Ask what they think of the passage', 'philosopher']] },
    { q: 'Your love language at church is…', a: [['Acts of service, all the service', 'volunteer'], ['Quality time at the snack table', 'snack'], ['Words of affirmation via sticker', 'aunty'], ['A perfectly mixed worship set', 'sound'], ['A good question', 'philosopher']] },
    { q: 'Pick a holy accessory:', a: [['Highlighters in five colours', 'scholar'], ['A lanyard with a lot of keys', 'volunteer'], ['A diary with colour codes', 'planner'], ['Headphones around the neck', 'sound'], ['A casserole dish with your name on it', 'host']] },
    { q: 'The church picnic is this Saturday. Your role:', a: [['Hosting the overflow at yours', 'host'], ['Bringing far too much food', 'snack'], ['Arriving when the meat is done', 'late'], ['Running the playlist', 'sound'], ['Organising who brings what', 'planner']] },
    { q: 'Your prayer style:', a: [['Loud, joyful, hands raised', 'front'], ['Long voice notes for everyone', 'aunty'], ['Journaled, with references', 'scholar'], ['Prayed through, then scheduled', 'planner'], ['On the move, between tasks', 'volunteer']] },
    { q: 'What would your friends tease you about?', a: [['Crying in every bridge', 'front'], ['"Quick question" that is never quick', 'philosopher'], ['"Five minutes away" (you are not)', 'late'], ['Your fridge is a ministry', 'host'], ['Annotating the bulletin', 'scholar']] },
  ],
};

export const DISCIPLE: Quiz = {
  id: 'disciple',
  title: 'Which disciple is your group chat energy?',
  blurb: 'Your texting habits have been studied. Respectfully.',
  minutes: 1,
  results: [
    { id: 'peter', title: 'Peter', tag: 'Voice notes before thinking', ref: 'Matthew 14:29', open: 'Matthew 14', body: 'Seven voice notes, 3 minutes each, sent while walking. Bold, loyal, occasionally walking on water, occasionally sinking. Everyone wants you in their corner.' },
    { id: 'thomas', title: 'Thomas', tag: 'Asks for receipts', ref: 'John 20:25', open: 'John 20', body: '"Source?" "Screenshot or it didn\'t happen." You keep the chat honest and the rumours short. When you finally believe something, you are its biggest fan.' },
    { id: 'john', title: 'John', tag: 'Hearts every message', ref: '1 John 4:7', open: '1 John 4', body: 'Every message gets a heart. Birthdays? Paragraph. Bad day? You saw it first. You make love feel like the default setting of the group.' },
    { id: 'andrew', title: 'Andrew', tag: 'Adds everyone to the group', ref: 'John 1:41', open: 'John 1', body: '"Hey, I added my brother, hope that\'s cool." Your instinct is to bring people in. Half the group is only here because of you, and they\'re grateful.' },
    { id: 'matthew', title: 'Matthew', tag: 'Keeps the spreadsheet', ref: 'Matthew 9:9', open: 'Matthew 9', body: 'Who owes for the pizza? You know. Who is bringing chairs? Already in the sheet. You turn chaos into columns, and the group would collapse without you.' },
  ],
  questions: [
    { q: 'Someone sends a long message. You reply with…', a: [['A 4-minute voice note', 'peter'], ['"Is this confirmed?"', 'thomas'], ['A heart and "love this"', 'john'], ['"Adding Sam, he needs to see this"', 'andrew'], ['A summary in bullet points', 'matthew']] },
    { q: 'The group is planning a trip. You…', a: [['Already booked, figuring the rest out later', 'peter'], ['Check every review first', 'thomas'], ['Make sure nobody feels left out', 'john'], ['Invite three more people', 'andrew'], ['Make the budget sheet', 'matthew']] },
    { q: 'Your most-used emoji:', a: [['The fire one', 'peter'], ['The side-eye one', 'thomas'], ['The red heart', 'john'], ['The wave', 'andrew'], ['The check mark', 'matthew']] },
    { q: 'At 11pm you are…', a: [['Still typing, in caps', 'peter'], ['Fact-checking a forwarded message', 'thomas'], ['Texting a friend "you OK?"', 'john'], ['Introducing two friends who should meet', 'andrew'], ['Updating who paid what', 'matthew']] },
    { q: 'The group chat name you would pick:', a: [['"Boat Boys (and Girls)"', 'peter'], ['"Verified Only"', 'thomas'], ['"Beloved Crew"', 'john'], ['"Everyone Welcome"', 'andrew'], ['"Admin & Logistics"', 'matthew']] },
    { q: 'A friend shares big news. You…', a: [['Call immediately, screaming', 'peter'], ['Ask for the details', 'thomas'], ['Write them a whole paragraph', 'john'], ['Tell everyone (with permission)', 'andrew'], ['Start planning the celebration budget', 'matthew']] },
  ],
};

export const SNACK: Quiz = {
  id: 'snack',
  title: 'Which Bible snack are you?',
  blurb: 'Deeply unserious. Weirdly accurate. Bring napkins.',
  minutes: 1,
  results: [
    { id: 'manna', title: 'Manna', tag: 'Fresh every morning', ref: 'Exodus 16:31', open: 'Exodus 16', body: "Sweet, simple and somehow exactly enough. You live one day at a time and you're better at it than most. Tastes like wafers made with honey, which, honestly, iconic." },
    { id: 'loaves', title: 'Loaves and fishes', tag: 'Small but feeds thousands', ref: 'John 6:9', open: 'John 6', body: "You never think you have enough, then you share it anyway and somehow there are leftovers. Generous people like you make miracles feel normal." },
    { id: 'locusts', title: 'Locusts and wild honey', tag: 'Unique. Unbothered.', ref: 'Matthew 3:4', open: 'Matthew 3', body: "You don't follow trends, you're out in the wilderness doing your own thing. Bold, a bit crunchy, and impossible to forget. John the Baptist would follow you back." },
    { id: 'honey', title: 'Honey from the rock', tag: 'Sweetness in hard places', ref: 'Psalm 81:16', open: 'Psalm 81', body: "You find the good in places nobody else looks. Your friends come to you on rough days because you somehow bring something sweet out of stone." },
    { id: 'figs', title: 'Good figs', tag: 'Quietly excellent', ref: 'Jeremiah 24:2', open: 'Jeremiah 24', body: 'Not flashy, just consistently good. You are the friend who is the same on Monday as on Sunday. "Very good figs", the text says. Correct.' },
  ],
  questions: [
    { q: 'Your ideal Saturday:', a: [['Slow morning, no plans', 'manna'], ['Feeding everyone at a big lunch', 'loaves'], ['Hiking somewhere off the map', 'locusts'], ['Cheering up a friend', 'honey'], ['Doing your routine, perfectly', 'figs']] },
    { q: 'At a party you are…', a: [['Happy with whatever is there', 'manna'], ['Making sure everyone has a plate', 'loaves'], ['Wearing the most unexpected outfit', 'locusts'], ['Comforting the friend who is having a day', 'honey'], ['Leaving on time, reliably', 'figs']] },
    { q: 'Your fridge right now:', a: [['Just enough for today', 'manna'], ['Somehow always enough for guests', 'loaves'], ['Mysterious items only you understand', 'locusts'], ['Something sweet, saved for someone', 'honey'], ['Labelled and organised', 'figs']] },
    { q: 'Pick a vibe:', a: [['Gentle sunrise', 'manna'], ['Long table, loud laughter', 'loaves'], ['Desert road trip', 'locusts'], ['Rainy day, warm tea', 'honey'], ['Clean desk, good playlist', 'figs']] },
    { q: 'Friends describe you as…', a: [['Content', 'manna'], ['Generous', 'loaves'], ['One of a kind', 'locusts'], ['Comforting', 'honey'], ['Dependable', 'figs']] },
    { q: 'Your snack-sharing policy:', a: [['Take what you need, it comes back tomorrow', 'manna'], ['Share everything, always', 'loaves'], ['You may not want to try mine', 'locusts'], ['I saved you the best bit', 'honey'], ['One each, fair and square', 'figs']] },
  ],
};

export const QUIZZES: Record<string, Quiz> = { character: CHARACTER, trope: TROPE, disciple: DISCIPLE, snack: SNACK, duo: DUO };
export const QUIZ_OF_THE_WEEK = 'trope';

/** Tally answers; a tie goes to whichever tied result was picked most recently (GAM-109). */
export function score(quiz: Quiz, picks: string[]): Result {
  const tally = new Map<string, number>();
  picks.forEach((id) => tally.set(id, (tally.get(id) ?? 0) + 1));
  const best = Math.max(...tally.values());
  const winner = [...picks].reverse().find((id) => tally.get(id) === best)!;
  return quiz.results.find((r) => r.id === winner)!;
}

/** Balance simulator (GAM-109): share of each result over many random answer sets. */
export function simulate(quiz: Quiz, runs = 10000, rnd = Math.random): Record<string, number> {
  const counts: Record<string, number> = Object.fromEntries(quiz.results.map((r) => [r.id, 0]));
  for (let i = 0; i < runs; i++) counts[score(quiz, quiz.questions.map((q) => q.a[Math.floor(rnd() * q.a.length)][1])).id]++;
  return Object.fromEntries(Object.entries(counts).map(([k, n]) => [k, n / runs]));
}

/** Group reveal line: a playful read on the mix of results in the room. */
export function groupRead(results: Result[]): string {
  const ids = new Set(results.map((r) => r.id));
  if (results.length < 2) return '';
  if (ids.size === 1) return `Everyone got ${results[0].title}. Either you are soulmates or someone copied.`;
  if (ids.size === results.length) return 'Nobody matched. That is not chaos, that is a fully staffed church.';
  return 'A few twins in the room. Expect them to finish each other\'s sentences.';
}
