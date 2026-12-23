// The "tell the story" index (BIB-034, BIB-037): every section of the Berean Standard Bible (public domain, so BIB-004 is met),
// under the heading its translators gave it, turned into numbers by all-MiniLM-L6-v2 (Apache 2.0). The model runs here once,
// and on the phone for the question; nothing typed or said is sent anywhere. Takes about five minutes.
// Run after build-versification.mjs: node scripts/build-passages.mjs <cache folder>
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2]; if (!dir) throw new Error('Give the cache folder.');
const MODEL = 'Xenova/all-MiniLM-L6-v2';
const bible = JSON.parse(readFileSync(join(dir, 'full/BSB.json'), 'utf8')); const all = [];
for (const b of bible.books) for (const { chapter: c } of b.chapters) {
  let cur = null;
  for (const x of c.content) {
    if (x.type === 'heading') { cur = { r: [b.id, c.number, 0, 0], h: x.content.join(' '), t: '' }; all.push(cur); }
    else if (x.type === 'verse') {
      if (!cur || cur.r[1] !== c.number) { cur = { r: [b.id, c.number, 0, 0], h: all.at(-1)?.h ?? '', t: '' }; all.push(cur); }
      cur.r[2] ||= x.number; cur.r[3] = x.number; cur.t += ' ' + x.content.map((y) => (typeof y === 'string' ? y : y.text ?? '')).join(' ');
    }
  }
}
const parts = all.filter((p) => p.r[2]);
const docs = parts.map((p) => `${p.h}. ${p.t.trim()}`.slice(0, 700));
const file = join(dir, 'emb-all-MiniLM-L6-v2.json'); let vecs;
if (existsSync(file)) vecs = JSON.parse(readFileSync(file, 'utf8'));
else {
  const { pipeline } = await import('@huggingface/transformers');
  const embed = await pipeline('feature-extraction', MODEL, { dtype: 'q8' }); vecs = [];
  const order = docs.map((_, i) => i).sort((a, b) => docs[a].length - docs[b].length);
  for (let i = 0; i < order.length; i += 16) { const ix = order.slice(i, i + 16); (await embed(ix.map((k) => docs[k]), { pooling: 'mean', normalize: true })).tolist().forEach((v, k) => { vecs[ix[k]] = v; }); }
  writeFileSync(file, JSON.stringify(vecs));
}
if (vecs.length !== parts.length) throw new Error('The saved numbers belong to another text. Delete them and run again.');
const size = vecs[0].length; const out = new Int8Array(vecs.length * size);
vecs.forEach((v, i) => v.forEach((x, k) => { out[i * size + k] = Math.max(-127, Math.min(127, Math.round(x * 254))); }));
writeFileSync('public/data/bible/passages.bin', out);
writeFileSync('public/data/bible/passages.json', JSON.stringify({ source: 'Section headings: Berean Standard Bible (public domain). Matching: all-MiniLM-L6-v2 (Apache 2.0).', model: MODEL, size, parts: parts.map((p) => [...p.r, p.h]) }));
console.log(parts.length, 'passages', size, 'numbers each');

// The words of each section too, as stems (the same `stem` the app uses): meaning alone puts "climbed a tree" beside the wrong
// tree. One list of stems, then for each section how many it holds and which.
const { stem, tokens } = await import('../src/lib/scripture/fuzzy.ts');
const { STOP } = await import('../src/lib/scripture/stop.ts');
const vocab = [], at = new Map(), nums = [];
for (const p of parts) {
  const set = [...new Set(tokens(`${p.h} ${p.t}`).filter((w) => !STOP.has(w)).map(stem))];
  nums.push(set.length); for (const w of set) { if (!at.has(w)) { at.set(w, vocab.length); vocab.push(w); } nums.push(at.get(w)); }
}
if (vocab.length > 65535) throw new Error('Too many words for two bytes each.');
writeFileSync('public/data/bible/passage-words.bin', new Uint8Array(Uint16Array.from(nums).buffer));
writeFileSync('public/data/bible/passage-words.json', JSON.stringify(vocab));
console.log(vocab.length, 'stems');
