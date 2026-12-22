// Guided journals (STU-070 to STU-079). Every prompt asks; none of them tells anyone how a Bible person felt or how they
// should feel (STU-070). The matches in Life Journal are a draft list, chosen by hand and waiting for review (STU-076).
// Entries stay on the phone unless the person has turned on backup.
export type Kind = 'reflection' | 'step-in' | 'pray' | 'lectio' | 'guilt-grace' | 'letter' | 'life' | 'gratitude' | 'sermon' | 'series';
export type Journal = { id: Kind; title: string; blurb: string; prompts: string[]; ref?: string; heavy?: boolean; pace?: boolean };
export const JOURNALS: Journal[] = [
  { id: 'reflection', title: 'Reflection', blurb: 'Four small questions after any passage.', prompts: ['What stood out?', 'What does it show you about God?', 'What does it show you about people?', 'What will you carry with you today?'] },
  { id: 'step-in', title: 'In their sandals', blurb: 'Stand next to someone in the story.', prompts: ['Who are you standing next to?', 'What does the text actually say about them? Just the facts.', 'What do you imagine they felt? This part is yours.', 'Where do you see yourself in it?'] },
  { id: 'pray', title: 'Pray the passage', blurb: 'Turn it into prayer, a line at a time.', prompts: ['Read one line, then answer God back in your own words.'] },
  { id: 'lectio', title: 'Lectio Divina', blurb: 'An old, slow way of reading. Four quiet steps.', pace: true, prompts: ['Read it slowly. Which word or phrase holds on to you?', 'Read it again. Why that one, today?', 'Read it once more. What do you want to say back?', "Now just rest. Nothing to write unless you'd like to."] },
  { id: 'guilt-grace', title: 'Guilt and grace', blurb: '"I did something wrong" and "I am something wrong" are different things.', heavy: true, prompts: ["What's sitting on you? One sentence is plenty.", 'Is it something you did, or something you believe about yourself?', 'If you did something: is there anyone to say sorry to, or anything you could put right?', "If it's about who you are: what would you say to a friend who believed that about themselves?"] },
  { id: 'letter', title: 'Letters', blurb: 'To someone in the Bible, to God, or to yourself a year from now.', prompts: ['Who is this to?', 'Say it.'] },
  { id: 'life', title: 'Life journal', blurb: "Start with your day. We'll find you some company.", heavy: true, prompts: ["What's going on?", 'What did this person do with it?', 'What would you like to do with yours?'] },
  { id: 'gratitude', title: 'Gratitude', blurb: 'Three things. Tiny ones count.', ref: 'Psalm 103:1–5', prompts: ['One thing from today', 'One person', 'One thing you nearly missed'] },
  { id: 'sermon', title: 'Sermon reflection', blurb: 'Before Sunday lunch wipes your memory.', prompts: ['What did you hear?', 'What challenged you?', "What's one thing you'll actually do?"] },
];
export const journal = (id: string | null) => JOURNALS.find((j) => j.id === id);

/** STU-076: how today feels, someone who lived it, and where to read it. */
export type Match = { feel: string; who: string; ref: string; why: string };
export const LIFE: Match[] = [
  { feel: 'Unseen', who: 'Hagar', ref: 'Genesis 16:7–14', why: 'She was alone by a spring, and she gave God a name for seeing her.' },
  { feel: 'Overlooked', who: 'Leah', ref: 'Genesis 29:31–35', why: 'Her husband loved her sister more than her.' },
  { feel: 'Betrayed', who: 'Joseph', ref: 'Genesis 37:23–28', why: 'It was his own brothers who sold him.' },
  { feel: 'Worn out', who: 'Elijah', ref: '1 Kings 19:4–8', why: 'He said he had had enough. He was given food and sleep, twice.' },
  { feel: 'Waiting', who: 'Hannah', ref: '1 Samuel 1:9–18', why: 'She wanted something for years and prayed until she had no words out loud.' },
  { feel: 'Grieving', who: 'Mary and Martha', ref: 'John 11:28–36', why: 'Their brother had died, and Jesus wept with them.' },
  { feel: 'Starting over', who: 'Ruth', ref: 'Ruth 1:16–22', why: 'New country, no husband, and one person beside her.' },
  { feel: 'Full of doubt', who: 'Thomas', ref: 'John 20:24–29', why: 'He said out loud what it would take for him to believe.' },
  { feel: 'Guilty', who: 'David', ref: 'Psalm 51:1–12', why: 'The heading ties this prayer to the time Nathan confronted him about Bathsheba.' },
  { feel: 'Ashamed', who: 'The younger son', ref: 'Luke 15:17–24', why: 'He practised an apology the whole way home.' },
  { feel: 'Pulled in every direction', who: 'Martha', ref: 'Luke 10:38–42', why: 'She had a house full of guests and nobody helping.' },
  { feel: 'Angry', who: 'Jonah', ref: 'Jonah 4:1–11', why: 'He told God he was angry, and God kept talking to him.' },
  { feel: 'Lonely', who: 'Paul', ref: '2 Timothy 4:9–21', why: 'Friends had left, winter was coming, and he asked for his cloak.' },
  { feel: 'Afraid', who: 'The disciples', ref: 'John 20:19–22', why: 'They were behind a locked door, and that did not keep Jesus out.' },
  { feel: 'Thankful', who: 'One man out of ten', ref: 'Luke 17:11–19', why: 'Ten were healed. He is the one who turned round.' },
  { feel: 'Overjoyed', who: 'Miriam', ref: 'Exodus 15:19–21', why: 'She picked up a tambourine, and all the women danced out after her.' },
];

/** STU-079: longer series. Each stop is a passage and one question. */
export type Series = { id: string; title: string; blurb: string; stops: { title: string; ref: string; ask: string }[] };
const S = (id: string, title: string, blurb: string, stops: [string, string, string][]): Series => ({ id, title, blurb, stops: stops.map(([t, ref, ask]) => ({ title: t, ref, ask })) });
export const SERIES: Series[] = [
  S('hannah', 'Hannah', 'Wanting something for years.', [['The yearly trip', '1 Samuel 1:1–8', 'What question would you have wanted from Elkanah instead?'], ['Praying without a sound', '1 Samuel 1:9–18', 'What do you pray that nobody hears?'], ['Giving him back', '1 Samuel 1:19–28', 'What would be hardest about that walk?'], ['Her song', '1 Samuel 2:1–10', 'Which line would you sing loudest?']]),
  S('joseph', 'Joseph', 'From the pit to the palace, slowly.', [['The coat', 'Genesis 37:1–11', 'Who made this worse, and how?'], ['Sold', 'Genesis 37:18–28', 'What do you imagine he said to them?'], ['Forgotten', 'Genesis 40:14–23', 'When has someone forgotten a promise to you?'], ['Brothers again', 'Genesis 45:1–15', 'Why do you think he sent everyone else out?']]),
  S('ruth', 'Ruth', 'Loyalty with sore feet.', [['The road', 'Ruth 1:1–18', 'What did she give up by saying it?'], ['Gleaning', 'Ruth 2:1–13', 'What small kindness do you notice?'], ['A bold ask', 'Ruth 3:1–13', 'What was she risking?'], ['A baby on her lap', 'Ruth 4:13–17', "What changed for Naomi, and what didn't?"]]),
  S('david', 'David', 'Brave, gifted, and capable of terrible things.', [['The youngest', '1 Samuel 16:6–13', 'What does it do to a boy to be left out in the field?'], ['The giant', '1 Samuel 17:32–50', 'What had he already practised?'], ['The roof', '2 Samuel 11:1–15', 'Where could he have stopped?'], ['You are the man', '2 Samuel 12:1–13', 'Who could tell you something like that?']]),
  S('peter', 'Peter', 'Speaks first, thinks later, comes back.', [['Leaving the nets', 'Luke 5:1–11', 'What would you have said to an empty night and that request?'], ['Out of the boat', 'Matthew 14:25–33', 'What do you think he remembered most about it?'], ['By the fire', 'Luke 22:54–62', 'What was he afraid of?'], ['Breakfast', 'John 21:9–19', 'Why do you think he was asked three times?']]),
  S('thomas', 'Thomas', 'More than his nickname.', [['Let us go too', 'John 11:7–16', 'What does this say about him?'], ['We do not know the way', 'John 14:1–7', 'What question do you wish someone would ask out loud?'], ['A week late', 'John 20:24–29', 'What was that week like?']]),
  S('martha', 'Martha', 'She gets things done, and she says what she thinks.', [['The kitchen', 'Luke 10:38–42', 'What did she need?'], ['If you had been here', 'John 11:17–27', 'What do you make of how she speaks to him?'], ['Serving again', 'John 12:1–8', "What's different this time, and what's the same?"]]),
  S('zacchaeus', 'Zacchaeus', 'Small man, big tree.', [['Up a tree', 'Luke 19:1–5', 'Why go to that much trouble?'], ['The guest', 'Luke 19:6–10', 'What would the neighbours need before they believed him?']]),
  S('mary', 'Mary, his mother', 'From the first yes to the cross.', [['The visitor', 'Luke 1:26–38', 'What would you have asked?'], ['Holding on to it', 'Luke 2:8–19', 'What do you keep and turn over in your mind?'], ['Three days looking', 'Luke 2:41–51', 'What would you have said when you found him?'], ['At the cross', 'John 19:25–27', 'What does Jesus make sure of?']]),
  S('day', 'A day in their life', 'Ordinary people, ordinary work.', [['A fisherman', 'Luke 5:1–7', 'What would your hands feel like by morning?'], ['A shepherd', 'Luke 15:3–7', 'What does going back for one cost him?'], ['A widow', 'Mark 12:41–44', 'What do you think dinner looked like that night?'], ['A Roman soldier', 'Matthew 8:5–13', 'What did it take for him to ask?'], ['A Pharisee', 'John 3:1–12', 'Why come at night?'], ['A slave sent home', 'Philemon 1:8–18', 'What was he walking back into?']]),
  S('shared', 'Been there', 'Things people have always gone through.', [['Waiting', 'Psalm 13:1–6', 'What are you waiting for?'], ['Betrayal', 'Psalm 55:12–17', 'Who does this bring to mind?'], ['Grief', 'John 11:32–36', 'What helps when words do not?'], ['Starting over', 'Ruth 1:16–22', 'What did you have to leave?'], ['Doubt', 'Mark 9:20–27', 'Can you say both halves of that prayer?'], ['Being left out', 'John 5:1–9', 'Who has nobody to help them, near you?']]),
];
/** Where to point someone when a heavy page is open. A finder for every country, and nothing read or judged by the app. */
export const HELP = { text: 'If any of this is heavier than a journal can hold, please talk to someone today. This finds a free helpline where you live.', url: 'https://findahelpline.com', name: 'Find a helpline' };

/** STU-121: something gentle instead of today's plan. */
export const GENTLE = [
  { title: 'Listen to a psalm', sub: 'Psalm 23, read to you', ref: 'Psalm 23', listen: true }, { title: 'A short comfort', sub: 'Matthew 11:28–30', ref: 'Matthew 11:28–30' }, { title: 'One verse to sit with', sub: 'Psalm 34:18', ref: 'Psalm 34:18' },
  { title: 'Someone else having an awful day', sub: '1 Kings 19:4–8', ref: '1 Kings 19:4–8' }, { title: 'A sad psalm, for company', sub: 'Psalm 42', ref: 'Psalm 42', listen: true },
];
