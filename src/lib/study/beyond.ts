// Beyond Nature (STU-080 to STU-085). Front: what normally happens, from a named source that says so. Back: "But God".
// The point is wonder. Science describes how things usually go, and it does that well; nobody here is calling it wrong.
// Left out on purpose: gaps in science used as proof, "scientists found" stories, and probability sums (STU-083).
// Every card is a draft until someone with a science background has checked it.
export type Field = 'Physics' | 'Chemistry' | 'Biology' | 'By the numbers';
export type Beyond = { id: string; field: Field; title: string; ref: string; nature: string; sources: { name: string; url: string }[]; ask: string };
export const ANCHOR = 'Matthew 19:26';
export const FRAME = 'Science describes how the world usually goes, and it is very good at it. These stories are about the once it went differently.';
const FLOAT = { name: 'OpenStax College Physics 2e, 11.7: Archimedes’ Principle', url: 'https://openstax.org/books/college-physics-2e/pages/11-7-archimedes-principle' };
const DENSE = { name: 'OpenStax College Physics 2e, 11.2: Density', url: 'https://openstax.org/books/college-physics-2e/pages/11-2-density' };
export const BEYOND: Beyond[] = [
  { id: 'axe', field: 'Physics', title: 'The axe head that floated', ref: '2 Kings 6:5–7', nature: 'Iron is about 7.8 times as dense as water. A solid lump of it weighs far more than the water it pushes aside, so it sinks.', sources: [DENSE, FLOAT], ask: 'The axe was borrowed, and that was the worry. What small, borrowed-axe worry would you like to bring?' },
  { id: 'walk', field: 'Physics', title: 'Walking on the sea', ref: 'Matthew 14:25–32', nature: 'Water holds you up only as hard as the weight of the water you push aside. Standing on the surface pushes almost none aside, so there is nearly nothing to stand on.', sources: [FLOAT], ask: 'Peter got out of the boat and then he looked at the wind. Which of those two moments are you in?' },
  { id: 'storm', field: 'Physics', title: 'The storm that stopped', ref: 'Mark 4:37–41', nature: 'Wind rubbing against the surface makes waves, and the energy in them can carry on across a whole ocean unless something gets in the way.', sources: [{ name: 'NOAA National Ocean Service: Why does the ocean have waves?', url: 'https://oceanservice.noaa.gov/facts/wavesinocean.html' }], ask: 'They were more afraid after it went quiet. What do you make of that?' },
  { id: 'wine', field: 'Chemistry', title: 'Water into wine', ref: 'John 2:6–11', nature: 'Water is hydrogen and oxygen, nothing else. The alcohol in wine is C₂H₆O, so it needs carbon, and there is no carbon in water to make it from.', sources: [{ name: 'NIST Chemistry WebBook: Ethanol', url: 'https://webbook.nist.gov/cgi/cbook.cgi?ID=C64175&Mask=1' }, { name: 'USGS Water Science School: Water Density', url: 'https://www.usgs.gov/special-topics/water-science-school/science/water-density' }], ask: 'His first sign kept a party going. What does that tell you about him?' },
  { id: 'altar', field: 'Chemistry', title: "Elijah's soaked altar", ref: '1 Kings 18:33–38', nature: 'Water soaks up a lot of heat. Even once it is boiling, turning one kilogram of it to steam takes about 2,256 kilojoules, which is why wet wood is so hard to light.', sources: [{ name: 'OpenStax College Physics 2e, 14.3: Phase Change and Latent Heat', url: 'https://openstax.org/books/college-physics-2e/pages/14-3-phase-change-and-latent-heat' }], ask: 'Elijah made it harder on purpose. Why might someone do that?' },
  { id: 'blind', field: 'Biology', title: 'Seeing for the first time', ref: 'John 9:1–11', nature: 'Seeing takes learning as well as eyes. In one small study of young people born blind whose sight was restored, they could not at first match what they saw to what they had touched, and tasks like recognising faces took months.', sources: [{ name: 'MIT News: a study from Project Prakash', url: 'https://news.mit.edu/2011/vision-problem-0411' }], ask: 'He could only say what he knew for certain. What is the one thing you know?' },
  { id: 'lazarus', field: 'Biology', title: 'Four days in the tomb', ref: 'John 11:38–44', nature: 'When blood stops flowing, the brain can be permanently damaged in as little as four minutes. Lazarus had been dead four days.', sources: [{ name: 'MedlinePlus, US National Library of Medicine: CPR', url: 'https://medlineplus.gov/ency/article/000010.htm' }], ask: 'Jesus wept, and he already knew what he was about to do. Why do you think he cried?' },
  { id: 'sarah', field: 'Biology', title: 'Sarah at ninety', ref: 'Genesis 17:15–19', nature: 'For most women, natural menopause comes somewhere between 45 and 55. After that, pregnancy is not possible, except in rare cases with specialised fertility treatment.', sources: [{ name: 'World Health Organization: Menopause', url: 'https://www.who.int/news-room/fact-sheets/detail/menopause' }], ask: 'Abraham laughed, and later so did Sarah. What promise would make you laugh?' },
  { id: 'virgin', field: 'Biology', title: 'A child with no human father', ref: 'Luke 1:30–38', nature: 'People usually have two copies of each gene, one from each parent.', sources: [{ name: 'MedlinePlus Genetics: What is a gene?', url: 'https://medlineplus.gov/genetics/understanding/basics/gene/' }], ask: 'Mary asked how, and then she said yes. Which part comes harder to you, the asking or the yes?' },
  { id: 'bread', field: 'By the numbers', title: 'More left over than they started with', ref: 'Matthew 14:17–21', nature: 'Five loaves between five thousand men is one loaf for every thousand, before you count the women and children. At the end there were twelve baskets of scraps.', sources: [{ name: 'Counted from the verses themselves', url: '' }], ask: 'He asked for what they had, even though it was plainly not enough. What have you got?' },
  { id: 'fish', field: 'By the numbers', title: 'One hundred and fifty-three fish', ref: 'John 21:6–11', nature: 'They had caught nothing all night. Then: 153, and the net held. People have hunted for a secret meaning in that number for centuries. John does not give one. It reads like someone counted.', sources: [{ name: 'Counted from the verses themselves', url: '' }], ask: 'They fished all night for nothing, then tried once more. What would you try once more?' },
];
export const cardFor = (book: string, chapter: number) => BEYOND.find((b) => b.ref.startsWith(`${book} ${chapter}:`)) ?? null;
/** At most about once a week (STU-080). */
export const showCard = (last: number, now: number) => now - last >= 7 * 864e5;

/** The optional 30-day "Impossible" series (STU-085): one passage a day where the text records something that doesn't
 *  normally happen. References only; the words come from the Bible on screen. */
export const IMPOSSIBLE: [title: string, ref: string][] = [
  ['Laughing at ninety', 'Genesis 18:9–15'], ['A bush that would not burn up', 'Exodus 3:1–6'], ['A way through the sea', 'Exodus 14:21–31'], ['Bread on the ground', 'Exodus 16:13–18'], ['Water from a rock', 'Exodus 17:1–7'],
  ['A river that stood still', 'Joshua 3:14–17'], ['Walls that fell', 'Joshua 6:15–20'], ['Flour that did not run out', '1 Kings 17:12–16'], ['A boy who got up', '1 Kings 17:17–24'], ['Fire on wet wood', '1 Kings 18:33–39'],
  ['Oil for every jar', '2 Kings 4:1–7'], ['Skin like a child’s', '2 Kings 5:9–14'], ['Iron on the water', '2 Kings 6:1–7'], ['Four men in the fire', 'Daniel 3:19–27'], ['A quiet night with lions', 'Daniel 6:16–23'],
  ['A yes that changed everything', 'Luke 1:26–38'], ['The best wine last', 'John 2:1–11'], ['Healed from a distance', 'John 4:46–54'], ['A paralysed man walks home', 'Mark 2:1–12'], ['A storm goes quiet', 'Mark 4:35–41'],
  ['Twelve years, one touch', 'Mark 5:25–34'], ['A girl gets up', 'Mark 5:35–43'], ['Lunch for thousands', 'John 6:5–13'], ['Out of the boat', 'Matthew 14:22–33'], ['Ears opened', 'Mark 7:31–37'],
  ['Sight he had never had', 'John 9:1–11'], ['Lazarus, come out', 'John 11:38–44'], ['The stone was already moved', 'Luke 24:1–12'], ['A full net at breakfast', 'John 21:4–14'], ['Prison doors', 'Acts 12:5–11'],
];
export const SAFE_EXPERIMENT = {
  title: 'Will it float?', ref: '2 Kings 6:1–7',
  need: ['A grown-up', 'A bowl of water', 'A metal spoon', 'A wooden spoon or a cork'],
  steps: ['Guess first: which ones will float?', 'Put them in the water one at a time.', 'Were you right? Which one surprised you?', 'Now read about the axe head together.'],
  ask: "Elisha's friend was really worried about that axe. What do you think God cares about?",
};
