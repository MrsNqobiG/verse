// The fun layer shared by every game (GAM-011 to GAM-014, GAM-091). All copy here is DRAFT (PIPE-001) in the
// house voice (COPY-002): tease with Bible moments, never label or judge a person. Jokes target shared church-life
// situations only: never a real person, church, denomination, ethnicity or anyone's struggles (GAM-091).

/** Reaction wheel (GAM-012). Spoken aloud to screen readers when sent. */
export const REACTIONS = ['Amen', 'Selah', 'Not the key change', 'Aunty side-eye', 'Hallelujah anyway', 'Sound guy, please', 'Pray for me', 'We move'] as const;
export type Reaction = (typeof REACTIONS)[number];

/** Narrator lines (GAM-013). `{name}` is the player, `{other}` the one on the receiving end. */
export const NARRATOR = {
  bump: [
    "{name} just sent {other} back to the start. Lovingly. Probably.",
    "{other}, you've been bumped. Take it to the prayer meeting.",
    "Ooh. {name} said \"turn to your neighbour\" and then removed them.",
    "{other} is heading back to Camp. Seventy times seven, everyone. Seventy times seven.",
  ],
  bust: [
    "It bred worms, and stank. Sorry, {name}.",
    "{name} pushed their luck and the luck pushed back.",
    "Gone. All of it. {name} is having a Job chapter 1 moment.",
    "{name} should have banked. The aunties saw this coming.",
  ],
  comeback: [
    "{name} was in the back row and is now in the front pew. Comeback season.",
    "Like Jonah after the fish: {name} is back on dry land.",
    "{name} has risen from the bottom of the leaderboard. Don't make it weird.",
  ],
  near: [
    "So close, {name}. Like leaving the car park before the altar call close.",
    "{name} nearly had it. The worship leader nearly hit that note too.",
    "One more and {name} would have been unstoppable. Next round.",
  ],
  win: [
    "{name} takes it! Humble in victory, please. We'll be watching.",
    "And the winner is {name}. Somebody fetch the good biscuits.",
    "{name} wins. The bring-and-share is on them now. That's the rule. We just made it.",
  ],
  start: [
    "Phones out, hearts open, snacks within reach. Let's go.",
    "Remember: it's a game. The fellowship is the prize. But also, win.",
    "Same rules as the church car park: be kind, be quick, no hooting.",
  ],
} as const;
export type Moment = keyof typeof NARRATOR;
export const say = (moment: Moment, name = '', other = '', i = Math.floor(Math.random() * 99)) => {
  const lines = NARRATOR[moment];
  return lines[i % lines.length].replace(/\{name\}/g, name || 'Someone').replace(/\{other\}/g, other || 'someone');
};

/** Story Time interrupts (GAM-014): a 60-second prompt anyone can pass on. Light prompts only here. */
export const STORY_TIME = [
  "Funniest thing that's happened to you in church.",
  'Who taught you to pray?',
  'The worst church snack you have ever eaten. Be kind. Be honest.',
  'A worship song that takes you straight back to being a kid.',
  "Someone at church who made you feel welcome. What did they do?",
  'Your most chaotic youth camp memory.',
  'A verse that has stuck with you this year, and why.',
  'The best sermon illustration you remember. Even if you forgot the sermon.',
];

/** Church Life chaos cards (GAM-011): the funny layer some games deal into play. Shared situations, nobody named. */
export const CHAOS = [
  { title: 'One last point', text: 'The preacher said "in closing" ten minutes ago. Everyone waits a turn.' },
  { title: 'Sound guy unplugged the wrong cable', text: 'Silence. Next player goes again while the mic comes back.' },
  { title: 'Bring-and-share', text: 'Everyone gets a small bonus. Nobody touches the mystery salad.' },
  { title: 'Parking ministry in the rain', text: 'You served faithfully. Take a bonus for showing up.' },
  { title: 'The key change', text: 'Up a step! Move ahead one space.' },
  { title: 'Building fund carpet vote', text: 'Three meetings later, nothing has moved. Neither do you this turn.' },
  { title: 'Church WhatsApp group', text: '74 unread messages. Skip your next turn catching up.' },
  { title: 'Urn switched on early', text: "Someone thought ahead. You're blessed: take a bonus." },
];

/** After a game, appreciation moments for the bonding layer (GAM-011). */
export const APPRECIATE = [
  'Say one thing you appreciate about the person on your left.',
  "Who made this game fun? Tell them why.",
  'Name someone here you would want on your team for real life.',
];
