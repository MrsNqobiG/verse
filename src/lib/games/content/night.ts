// Game Night's lineup and awards (GAM-004). Awards go to people in the room, so they are only ever kind: a win earns the
// game's own title, and everyone else gets one that is true of anybody who stayed.
// Written for the app. The Bible jokes lean on: Peter on the water (Matthew 14:28-31), the plagues (Exodus 7-12), manna kept
// too long (Exodus 16:19-20), the ark (Genesis 6:14-16) and Martha and Mary (Luke 10:38-42). Draft until read (PIPE-001).
export const SLOTS = [
  { id: 'ice', name: 'Icebreaker', games: ['most-likely', 'flock', 'nhie'] },
  { id: 'serious', name: 'Getting competitive', games: ['sword', 'spell', 'stranger'] },
  { id: 'chaos', name: 'Chaos', games: ['frogs', 'amen', 'manna', 'serpents'] },
  { id: 'funny', name: 'The funny one', games: ['two-truths', 'announce', 'holy-moly', 'tall-tale', 'pictionary'] },
  { id: 'closer', name: 'Winding down', games: ['martha-mary', 'hot-seat', 'connection'] },
] as const;
export type SlotId = (typeof SLOTS)[number]['id'];

/** How many can play each one on a single phone. The games' own lobbies use the same limits. */
export const SEATS: Record<string, [min: number, max: number]> = {
  'most-likely': [3, 10], flock: [3, 10], nhie: [2, 10], sword: [2, 6], spell: [2, 8], stranger: [3, 10],
  frogs: [2, 5], amen: [2, 10], manna: [2, 8], serpents: [2, 6],
  'two-truths': [3, 10], announce: [3, 10], 'holy-moly': [3, 10], 'tall-tale': [3, 10], pictionary: [2, 10],
  'martha-mary': [2, 10], 'hot-seat': [3, 10], connection: [2, 10],
};
/** No winner in these. They are for the end of the evening, not the scoreboard. */
export const UNSCORED = new Set(['hot-seat', 'connection']);

export const AWARDS: Record<string, string> = {
  'most-likely': 'Most talked about', flock: 'Reads the room', nhie: 'Last lamp burning', sword: 'Fastest to Habakkuk', spell: 'Kept Peter afloat', stranger: 'Best straight face',
  frogs: 'Plague-proof', amen: 'Loudest Amen', manna: 'Knows when to stop', serpents: 'Head for heights',
  'two-truths': 'Biggest bluffer', announce: 'Should do the notices', 'holy-moly': 'Made the judge laugh', 'tall-tale': 'Suspiciously good storyteller', pictionary: 'Could have drawn the ark',
  'martha-mary': 'Most faithful guesser',
};
export const COMEBACK = 'Comeback of the night';
export const FOR_EVERYONE = ['Good sport', 'Stayed to the very end', 'Excellent company', 'Never once left early', 'Would invite again', 'Good for morale', 'Lovely to lose with', 'First on the next guest list', 'Part of the furniture', 'Makes it a party'];
