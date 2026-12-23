// Which piece of sky each part of the app looks out on.
const SCENES = ['today', 'study', 'content', 'connect', 'bible'];
/** Where in the sky a screen sits. Pages one level down share a quieter patch of it. */
export function sceneFor(path: string): string {
  const [first = '', second] = path.split('/').filter(Boolean);
  if (!first || first === 'welcome') return 'arrive';
  return SCENES.includes(first) && !second ? first : 'quiet';
}

/** Today's sky changes every day. The Southern Cross comes round most. */
export const DAYS = ['cross', 'galaxy', 'orion', 'cross', 'scorpius', 'crab'] as const;
export const skyOfDay = (d: Date) => DAYS[(Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000)) % DAYS.length];

/** What each sky is, in a few plain words, for anyone who asks (the ⓘ on Today). */
export const ABOUT: Record<(typeof DAYS)[number], { name: string; text: string }> = {
  cross: { name: 'The Southern Cross', text: 'The Southern Cross, with the two Pointers beside it and the dark Coalsack at its side. People have used it to find south for centuries. Real stars, real places.' },
  galaxy: { name: 'A spiral galaxy', text: 'A spiral galaxy, drawn for the app. Ours is one of these too, seen from the inside.' },
  orion: { name: 'Orion', text: "Orion, with the three stars of the belt in the middle and Sirius below. Job knew it by name: Job 9:9 and 38:31. Real stars, real places." },
  scorpius: { name: 'The heart of the Milky Way', text: 'The middle of our own galaxy, with Scorpius curling beside it. Real stars, real places.' },
  crab: { name: 'The Crab Nebula', text: 'What is left of a star that exploded. People on Earth saw it happen in the year 1054. A Hubble photograph, recoloured.' },
};

/** The sky for a page: baked real stars (cross, orion, scorpius), or one galaxy or exploded star. */
export function skyFor(path: string, day = new Date()): string {
  const [first = '', second] = path.split('/').filter(Boolean);
  if (!first || first === 'welcome') return 'cross';
  if (first === 'today') return skyOfDay(day);
  if (first === 'connect') return second === 'play' || second === 'arena' ? 'm106' : 'scorpius';
  if (first === 'study') return second ? 'm81' : 'orion';
  if (first === 'content') return 'cassiopeia';
  return first === 'you' ? 'ngc1300' : first === 'bible' ? 'sombrero' : 'm83';
}
