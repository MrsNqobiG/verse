// Player names for online play. Nobody types one: names are picked from these two lists, so there is nothing rude to
// moderate, nobody posts their real name by accident, and 13 to 17 year olds stay anonymous (decision 20 Dec 2026).
// firestore.rules only accept numbers inside these lists. Add to the end; never reorder, or people's names change.
export const FIRST = ['Bold', 'Quiet', 'Swift', 'Merry', 'Steady', 'Golden', 'Humble', 'Gentle', 'Bright', 'Brave', 'Patient', 'Joyful', 'Sunny', 'Kind', 'Early', 'Roaming', 'Curious', 'Faithful', 'Nimble', 'Hopeful'] as const;
export const LAST = ['Sparrow', 'Lion', 'Lamb', 'Dove', 'Raven', 'Eagle', 'Ant', 'Camel', 'Donkey', 'Fish', 'Olive', 'Cedar', 'Fig', 'Lamp', 'Harp', 'Anchor', 'Shepherd', 'Fox', 'Stork', 'Deer'] as const;
export type Handle = { a: number; b: number; n: number };
export const handleName = (h: Handle) => `${FIRST[h.a] ?? FIRST[0]} ${LAST[h.b] ?? LAST[0]} ${h.n}`;
/** Two letters for the round badge beside an opponent. */
export const initials = (h: Handle) => handleName(h).split(' ').slice(0, 2).map((w) => w[0]).join('');
const roll = (max: number) => crypto.getRandomValues(new Uint32Array(1))[0] % max;
export const newHandle = (): Handle => ({ a: roll(FIRST.length), b: roll(LAST.length), n: 10 + roll(90) });
/** The flag as an emoji. Windows shows the two letters instead, which still reads. */
export const flag = (cc: string) => /^[A-Z]{2}$/.test(cc) ? String.fromCodePoint(...[...cc].map((c) => 0x1f1a5 + c.charCodeAt(0))) : '🌍';
