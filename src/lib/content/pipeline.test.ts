import { describe, expect, it } from 'vitest';
import { quoteMatches } from '../bible';
import { versesIn } from '../study/plans';
import CREDITS from './credits.json';
import KJV from './kjv-quoted.json';
import { dataFiles, read, sourceFiles, versesInData } from './files';
import { CONTENT, blocked, type Item } from './review';
import { exists, refsIn, scan, spread } from './scan';
import { GROUPS, HOSTS, SOURCES, VERSION_LICENCES, creditedIn, deed } from './sources';

const kjv = KJV as Record<string, string>, files = sourceFiles().map((f) => ({ f, src: read(f), ...scan(f, read(f)) }));
const inText = (q: string, refs: ReturnType<typeof refsIn>) => refs.some((r) => { const v = spread(r, versesIn).map((k) => kjv[k]); return v.length > 0 && v.every(Boolean) && quoteMatches(q, v.join(' ')); });

describe('the verse checker (PIPE-002)', () => {
  it('sees what it should', () => {
    expect(refsIn('Try Psalm 23, 1 John 4:19 or Genesis 1:31–2:3.').map((r) => [r.book, r.chapter, r.verse, r.endChapter, r.end])).toEqual([['Psalms', 23, undefined, 23, undefined], ['1 John', 4, 19, 4, 19], ['Genesis', 1, 31, 2, 3]]);
    const ok = (s: string) => refsIn(s).every((r) => exists(r, versesIn));
    for (const s of ['Jude 1:25', 'Acts 20:9–10', 'Genesis 1:31–2:3']) expect(ok(s), s).toBe(true);
    for (const s of ['John 22:1', 'John 3:37', 'Acts 20:9–99', 'Acts 20:10–9', 'Psalm 0', 'Genesis 1:32–2:3', 'John 3:0', 'John 3:16–4:0', 'John 3:1600', 'John 3:16–9999', 'Psalm 1190']) expect(ok(s), s).toBe(false);
    const { quotes, texts } = scan('x.tsx', `// John 99\nconst a = { ref: 'John 11:35', quote: 'Jesus wept.' }; const b = <p>“He is risen” (Mark 16:6)</p>;`);
    expect(quotes.map((q) => [q.quote, q.refs[0].text, q.line])).toEqual([['Jesus wept.', 'John 11:35', 2], ['He is risen', 'Mark 16:6', 2]]); expect(texts.some((t) => t.text.includes('John 99'))).toBe(false);
    expect(scan('x.ts', `const a = { 'ref': 'John 11:35', 'quote': 'Jesus laughed.' }; const b = '‘Don’t weep, Jesus laughed.’ (John 11:35)'; const c = '‘Jesus’ disciples laughed.’ (John 11:35)'; const d = '‘Jesus smiled.’ (John 11:35), the disciples’ story.'; const e = '‘Jesus sang.’ John 11:35, the disciples’ story.';`).quotes.map((q) => q.quote)).toEqual(['Jesus laughed.', 'Don’t weep, Jesus laughed.', 'Jesus’ disciples laughed.', 'Jesus smiled.', 'Jesus sang.']);
    expect(inText('Jesus wept.', refsIn('John 11:35'))).toBe(true); expect(inText('Jesus laughed.', refsIn('John 11:35'))).toBe(false);
  });
  it('every reference in the app is a real one', () => {
    const all = files.flatMap(({ f, texts }) => texts.flatMap((t) => refsIn(t.text).map((r) => ({ r, at: `${f}:${t.line} ${r.text}` }))));
    expect(all.length).toBeGreaterThan(900);
    expect(all.filter(({ r }) => !exists(r, versesIn) && r.text !== 'Psalm 151').map((x) => x.at)).toEqual([]); // Psalm 151 is in the wider canons
  });
  it('every reference in the data files is a real one', () => {
    const bad: string[] = []; for (const f of dataFiles()) for (const r of refsIn(read(f))) if (!exists(r, versesIn)) bad.push(`${f} ${r.text}`); expect(bad).toEqual([]);
  });
  it('every verse carried in a data file is word for word. New one? Run npm run data:quotes', () => {
    expect(versesInData({ a: [{ ref: 'John 11:35', text: 'x', links: [{ ref: 'John 1:1', text: 'y' }] }] })).toHaveLength(2);
    const all = dataFiles().flatMap((f) => versesInData(JSON.parse(read(f))).map((v) => ({ ...v, f }))); expect(all.length).toBeGreaterThan(300);
    expect(all.filter((v) => !inText(v.text, refsIn(v.ref))).map((v) => `${v.f} ${v.ref} “${v.text}”`)).toEqual([]);
  });
  // Words in quote marks that sit beside a reference without being quoted from it.
  const NOT_SCRIPTURE = ['I did something wrong', 'I am something wrong'];
  it('every quotation is word for word in its verse. New one? Run npm run data:quotes', () => {
    const all = files.flatMap(({ f, quotes }) => quotes.map((q) => ({ ...q, f }))); expect(all.length).toBeGreaterThan(200);
    expect(all.filter((q) => !NOT_SCRIPTURE.includes(q.quote) && !inText(q.quote, q.refs)).map((q) => `${q.f}:${q.line} “${q.quote}” ${q.refs.map((r) => r.text)}`)).toEqual([]);
  });
});

describe('the source register (PIPE-004)', () => {
  it('says what each source is for and on what terms', () => {
    expect(new Set(SOURCES.map((s) => s.name)).size).toBe(SOURCES.length);
    for (const g of GROUPS) for (const s of g.items) { expect(s.use, s.name).toMatch(/\.$/); expect(s.licence, s.name).toBeTruthy(); if (s.url) expect(s.url).toMatch(/^(https?:\/\/|\/licences\/)/); if (/^CC BY/.test(s.licence)) expect(deed(s.licence), s.name).toBeTruthy(); }
  });
  // credits.json says, for each credit line word for word, every source it leans on. A person decides that, as two sources can share
  // one licence. A Bible version carries its own licence, so its name is enough.
  const registered = new Set([...SOURCES.map((s) => s.name), ...VERSION_LICENCES.map((v) => v.name), 'Not checked yet']);
  const wrongWith = (line: string, leansOn?: string[]) => (!leansOn?.length ? ['not in credits.json'] : [...leansOn.filter((n) => !registered.has(n)).map((n) => `${n} is not in sources.ts`), ...creditedIn(line).filter((s) => !leansOn.includes(s.name)).map((s) => `also names ${s.name}`)]);
  it('names every source the app credits. New or reworded credit? Add it to credits.json with every source it leans on', () => {
    const lines = [...files.flatMap(({ f, src }) => [...src.matchAll(/export const [A-Z_]*SOURCES? = (['"`])(.*?)\1;|\bresearch: '(.*?)' }/g)].map((m) => [f, m[2] ?? m[3]])), ...dataFiles().flatMap((f) => { const m = /"source":\s*"((?:[^"\\]|\\.)*)"/.exec(read(f).slice(0, 2000)); return m ? [[f, m[1]]] : []; })];
    expect(lines.length).toBeGreaterThan(15);
    for (const who of ['Roediger', 'Cepeda', 'Justin Sung']) expect(lines.some(([, l]) => l.includes(who)), who).toBe(true);
    const listed = CREDITS as Record<string, string[]>; expect(lines.flatMap(([f, l]) => wrongWith(l, listed[l]).map((p) => `${f}: ${p} (${l})`))).toEqual([]);
    expect(Object.keys(listed).filter((k) => !lines.some(([, l]) => l === k))).toEqual([]);
    const two = 'Matching: all-MiniLM-L6-v2 and OtherModel (Apache 2.0).'; expect(wrongWith(two, ['all-MiniLM-L6-v2', 'OtherModel'])).toEqual(['OtherModel is not in sources.ts']);
    expect(wrongWith(two)).toEqual(['not in credits.json']); expect(wrongWith(two, ['King James Version'])).toEqual(['also names all-MiniLM-L6-v2']);
  });
  it('knows every outside address the app uses', () => {
    const plumbing = /^(www\.w3\.org|localhost|127\.0\.0\.1|(.*\.)?example(\.org|\.com)?)$/;
    const used = files.flatMap(({ f, texts }) => texts.flatMap((t) => [...t.text.matchAll(/https?:\/\/([a-z0-9.-]+[a-z0-9])/gi)].map((m) => [f, m[1]]))).filter(([f, h]) => f !== 'src/lib/content/sources.ts' && !plumbing.test(h));
    expect(used.length).toBeGreaterThan(20); expect(used.filter(([, h]) => !HOSTS.has(h))).toEqual([]);
  });
});

describe('review (PIPE-001, PIPE-003, PIPE-005)', () => {
  // Files whose sentences are labels, messages or credits, so there is nothing in them for an expert to read.
  const NOT_CONTENT = ['arena/duel', 'bible', 'connect/network', 'connect/wall', 'content/catalog', 'content/player', 'content/sources', 'games/solo', 'hearing', 'privacy', 'scripture/catalog', 'study/empathy/index', 'study/focus', 'study/leaving', 'study/original', 'study/planner', 'study/together', 'sync', 'usage/stats', 'voiceCommands', 'voiceScreen'].map((f) => `src/lib/${f}.ts`);
  /** Two words or more, from a capital to a full stop, however many share a string. */
  const sentences = (t: { text: string }) => t.text.match(/\p{Lu}[^.!?]*\s[^.!?]*[.!?]+(?=[\s"'’”)]|$)/gu)?.length ?? 0;
  const speaks = (texts: { text: string }[]) => texts.some((t) => refsIn(t.text).length > 0) || texts.reduce((n, t) => n + sentences(t), 0) > 2;
  it('every file that points to a verse or carries sentences says whether it is content. New one? Add it to review.ts, or to NOT_CONTENT here', () => {
    const known = new Set([...CONTENT.flatMap((c) => c.files), ...NOT_CONTENT]); for (const f of known) expect(files.some((x) => x.f === f), f).toBe(true);
    expect(speaks([{ text: 'He was a king. She was a queen. They had a son.' }])).toBe(true); expect(speaks(['He was a king.', 'She was a queen.', 'They had a son.'].map((text) => ({ text })))).toBe(true); expect(speaks([{ text: 'Birds sing. Rain falls. Flowers bloom.' }])).toBe(true); expect(speaks([{ text: 'It did not load. Try again.' }])).toBe(false);
    expect(files.filter(({ f, texts }) => f.startsWith('src/lib/') && f !== 'src/lib/content/review.ts' && !known.has(f) && speaks(texts)).map((x) => x.f)).toEqual([]);
  });
  it('holds everything to the stage it claims', () => { for (const c of CONTENT) { expect(blocked(c), c.id).toEqual([]); if (c.proof) expect(read(c.proof.test), c.id).toMatch(/\bit\('/); } });
  it('refuses a stage that has not been earned', () => {
    const i: Item = { id: 'x', title: 'X', files: [], sources: ['King James Version'], stage: 'live', needs: ['theology'] }, by = { domain: 'theology' as const, by: 'A. Reviewer', on: '2027-01-05' };
    expect(blocked(i)).toEqual(['nobody has read it', 'no theology review']); expect(blocked({ ...i, reviews: [by] })).toEqual([]); expect(blocked({ ...i, reviews: [{ ...by, by: ' ' }] })).toEqual(['nobody has read it', 'no theology review']);
    expect(blocked({ ...i, needs: [] })).toEqual(['nobody has read it']); expect(blocked({ ...i, stage: 'auto_checked' })).toEqual(['no test behind it']);
    expect(blocked({ ...i, reviews: [by], sources: ['NEEDS_SOURCE: dates'] })).toEqual(['still needs a source']); expect(blocked({ ...i, sources: [], stage: 'draft' })).toEqual(['no source']);
  });
  it('never puts a missing source on screen', () => {
    expect(files.filter(({ f, texts }) => f !== 'src/lib/content/review.ts' && texts.some((t) => t.text.includes('NEEDS_SOURCE'))).map((x) => x.f)).toEqual([]);
    expect(dataFiles().filter((f) => read(f).includes('NEEDS_SOURCE'))).toEqual([]);
  });
});
