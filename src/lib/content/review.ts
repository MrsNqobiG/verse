// What has been written for the app, and how far each part has got through review (PIPE-001, PIPE-003, PIPE-005):
//   draft          written, and every reference and quotation in it passes the verse checker
//   auto_checked   its answers and claims are proved by the verses themselves, in tests
//   expert_reviewed  a named person has read it. live: cleared to show without a draft mark
// pipeline.test.ts holds this list to its word: files that cite the Bible must be here, and nothing can be marked reviewed
// without a reviewer and a date, or live while it still needs a source. Each file's history is in git.
export type Stage = 'draft' | 'auto_checked' | 'expert_reviewed' | 'live';
export type Domain = 'theology' | 'church history' | 'languages' | 'science' | 'psychology' | 'children';
export type Item = { id: string; title: string; files: string[]; sources: string[]; stage: Stage; needs: Domain[]; reviews?: { domain: Domain; by: string; on: string }[] };
const G = 'src/lib/games/content/', S = 'src/lib/study/';
export const CONTENT: Item[] = [
  { id: 'daily', title: 'A verse for today', files: ['src/lib/daily.ts'], sources: ['King James Version'], stage: 'auto_checked', needs: ['theology'] },
  { id: 'quiz', title: 'Quiz questions', files: [`${G}facts.ts`], sources: ['King James Version'], stage: 'auto_checked', needs: ['theology'] },
  { id: 'games', title: 'Verses and clues in the other games', files: [`${G}text.ts`, `${G}cards.ts`, `${G}spell.ts`], sources: ['King James Version'], stage: 'auto_checked', needs: ['theology'] },
  { id: 'party', title: 'Party game cards and narrator lines', files: [`${G}party.ts`, `${G}lines.ts`], sources: ['Written for the app', 'King James Version'], stage: 'draft', needs: ['theology'] },
  { id: 'vibe', title: 'Vibe Check quizzes', files: ['src/lib/vibe.ts'], sources: ['Written for the app', 'King James Version'], stage: 'draft', needs: ['theology', 'psychology'] },
  { id: 'empathy', title: 'Empathy stories in Study', files: [`${S}empathy/beginnings.ts`, `${S}empathy/jacob.ts`, `${S}empathy/later.ts`], sources: ['King James Version', 'Imagined parts written for the app'], stage: 'draft', needs: ['theology', 'psychology'] },
  { id: 'notes', title: 'Chapter notes in Study', files: [`${S}passages.ts`], sources: ['King James Version', 'NEEDS_SOURCE: the works named on each note, checked by a reviewer'], stage: 'draft', needs: ['theology', 'church history'] },
  { id: 'journals', title: 'Journal prompts, and verses for life’s moments', files: [`${S}journals.ts`], sources: ['Written for the app', 'King James Version'], stage: 'draft', needs: ['theology', 'psychology'] },
  { id: 'beyond', title: 'Beyond Nature', files: [`${S}beyond.ts`], sources: ['The science source named on each card', 'King James Version'], stage: 'draft', needs: ['science', 'theology'] },
  { id: 'family', title: 'Family trees in Study', files: [`${S}people.ts`], sources: ['The verses listed for each person', 'NEEDS_SOURCE: a check against Theographic Bible Metadata or STEPBible names'], stage: 'draft', needs: ['theology'] },
  { id: 'world', title: 'World history and eras in Study', files: [`${S}world.ts`, `${S}eras.ts`], sources: ['NEEDS_SOURCE: dates checked against the Cambridge Ancient History, the Oxford Bible Atlas and Bible dictionaries'], stage: 'draft', needs: ['church history'] },
  { id: 'headsup', title: 'Heads-ups before hard chapters', files: [`${S}headsup.ts`], sources: ['King James Version'], stage: 'draft', needs: ['theology', 'psychology'] },
  { id: 'paintings', title: 'Words beside the paintings', files: ['src/lib/media.ts'], sources: ['Wikimedia Commons', 'King James Version'], stage: 'draft', needs: ['church history'] },
];
/** Why a part can't be at the stage it claims, or nothing when it can. */
export function blocked(i: Item): string[] {
  const out: string[] = []; if (!i.sources.length) out.push('no source');
  const done = i.stage === 'expert_reviewed' || i.stage === 'live';
  if (done) for (const d of i.needs) if (!i.reviews?.some((r) => r.domain === d && r.by.trim() && /^\d{4}-\d\d-\d\d$/.test(r.on))) out.push(`no ${d} review`);
  if (i.stage !== 'draft' && i.sources.some((s) => s.includes('NEEDS_SOURCE'))) out.push('still needs a source');
  return out;
}
export const waiting = (stage: Stage) => CONTENT.filter((i) => i.stage === stage);
