// What has been written for the app, and how far each part has got through review (PIPE-001, PIPE-003, PIPE-005):
//   draft          written, and every reference and quotation in it passes the verse checker
//   auto_checked   a test of its own checks the part named in `proof` against the verses, and only that part
//   expert_reviewed  a named person has read it. live: cleared to show without a draft mark
// pipeline.test.ts holds this list to its word: files that cite the Bible must be here, and nothing can be marked reviewed
// without a reviewer and a date, or live while it still needs a source. Each file's history is in git.
export type Stage = 'draft' | 'auto_checked' | 'expert_reviewed' | 'live';
export type Domain = 'theology' | 'church history' | 'languages' | 'science' | 'psychology' | 'children';
export type Item = { id: string; title: string; files: string[]; sources: string[]; stage: Stage; needs: Domain[]; /** The test, and in plain words what it checks. */ proof?: { test: string; says: string }; reviews?: { domain: Domain; by: string; on: string }[] };
const G = 'src/lib/games/content/', S = 'src/lib/study/';
export const CONTENT: Item[] = [
  { id: 'daily', title: 'A verse for today', files: ['src/lib/daily.ts'], sources: ['King James Version'], stage: 'auto_checked', proof: { test: 'src/lib/daily.test.ts', says: 'Each verse is word for word the King James Version.' }, needs: ['theology'] },
  { id: 'quiz', title: 'Quiz questions', files: [`${G}facts.ts`], sources: ['King James Version'], stage: 'auto_checked', proof: { test: 'src/lib/games/content.test.ts', says: 'Each answer is in the verse it points to.' }, needs: ['theology'] },
  { id: 'games', title: 'Verses and clues in the other games', files: [`${G}text.ts`, `${G}cards.ts`, `${G}spell.ts`], sources: ['King James Version'], stage: 'auto_checked', proof: { test: 'src/lib/games/content.test.ts', says: 'The names, words and verses are in the passages they point to.' }, needs: ['theology'] },
  { id: 'pilgrim', title: "Pilgrim's Road cards and landmarks", files: [`${G}pilgrim.ts`, 'src/lib/games/pilgrim.ts'], sources: ['Written for the app', 'King James Version', "John Bunyan, The Pilgrim's Progress (1678)"], stage: 'draft', needs: ['theology'] },
  { id: 'party', title: 'Party game cards and narrator lines', files: [`${G}party.ts`, `${G}lines.ts`, 'src/lib/games/biggames.ts'], sources: ['Written for the app', 'King James Version'], stage: 'draft', needs: ['theology'] },
  { id: 'vibe', title: 'Vibe Check quizzes', files: ['src/lib/vibe.ts'], sources: ['Written for the app', 'King James Version'], stage: 'draft', needs: ['theology', 'psychology'] },
  { id: 'empathy', title: 'Empathy stories in Study', files: [`${S}empathy/beginnings.ts`, `${S}empathy/jacob.ts`, `${S}empathy/later.ts`], sources: ['King James Version', 'Imagined parts written for the app'], stage: 'draft', needs: ['theology', 'psychology'] },
  { id: 'notes', title: 'Chapter notes in Study', files: [`${S}passages.ts`, `${S}readers.ts`], sources: ['King James Version', 'NEEDS_SOURCE: the works named on each note, checked by a reviewer'], stage: 'draft', needs: ['theology', 'church history'] },
  { id: 'journals', title: 'Journal prompts, and verses for life’s moments', files: [`${S}journals.ts`], sources: ['Written for the app', 'King James Version'], stage: 'draft', needs: ['theology', 'psychology'] },
  { id: 'beyond', title: 'Beyond Nature', files: [`${S}beyond.ts`], sources: ['The science source named on each card', 'King James Version'], stage: 'draft', needs: ['science', 'theology'] },
  { id: 'family', title: 'Family trees in Study', files: [`${S}people.ts`], sources: ['The verses listed for each person', 'NEEDS_SOURCE: a check against Theographic Bible Metadata or STEPBible names'], stage: 'draft', needs: ['theology'] },
  { id: 'world', title: 'World history and eras in Study', files: [`${S}world.ts`, `${S}eras.ts`], sources: ['NEEDS_SOURCE: dates checked against the Cambridge Ancient History, the Oxford Bible Atlas and Bible dictionaries'], stage: 'draft', needs: ['church history'] },
  { id: 'headsup', title: 'Heads-ups before hard chapters', files: [`${S}headsup.ts`], sources: ['King James Version'], stage: 'draft', needs: ['theology', 'psychology'] },
  { id: 'paintings', title: 'Words beside the paintings', files: ['src/lib/media.ts'], sources: ['Wikimedia Commons', 'King James Version'], stage: 'draft', needs: ['church history'] },
  { id: 'method', title: 'How to study the Bible', files: [`${S}method.ts`, `${S}growth.ts`], sources: ['Written for the app', 'Learning research', 'Dr Justin Sung'], stage: 'draft', needs: ['theology', 'psychology'] },
  { id: 'questions', title: 'Questions in Study and for partners', files: [`${S}session.ts`, 'src/lib/chat.ts'], sources: ['Written for the app'], stage: 'draft', needs: ['theology', 'psychology'] },
  { id: 'plans', title: 'Reading plans and themes', files: [`${S}plans.ts`, `${S}themes.ts`], sources: ['Theographic Bible Metadata', 'Nave’s Topical Bible', 'OpenBible.info', 'Written for the app'], stage: 'draft', needs: ['theology'] },
  { id: 'care', title: 'Get help now, and what each helpline is for', files: ['src/lib/care/lines.ts'], sources: ['Each helpline’s own website, read on 25 Dec 2026', 'Written for the app'], stage: 'draft', needs: ['psychology', 'theology'] },
  { id: 'sky', title: 'What’s in the sky on Today', files: ['src/lib/sky/places.ts'], sources: ['d3-celestial, Olaf Frohn', 'NEEDS_SOURCE: a named source for each description'], stage: 'draft', needs: ['science'] },
];
/** Why a part can't be at the stage it claims, or nothing when it can. */
export function blocked(i: Item): string[] {
  const out: string[] = []; if (!i.sources.length) out.push('no source');
  const done = i.stage === 'expert_reviewed' || i.stage === 'live';
  if (i.stage === 'auto_checked' && !i.proof) out.push('no test behind it');
  const signed = (i.reviews ?? []).filter((r) => r.by.trim() && /^\d{4}-\d\d-\d\d$/.test(r.on)); if (done && !signed.length) out.push('nobody has read it');
  if (done) for (const d of i.needs) if (!signed.some((r) => r.domain === d)) out.push(`no ${d} review`);
  if (i.stage !== 'draft' && i.sources.some((s) => s.includes('NEEDS_SOURCE'))) out.push('still needs a source');
  return out;
}
export const waiting = (stage: Stage) => CONTENT.filter((i) => i.stage === stage);
