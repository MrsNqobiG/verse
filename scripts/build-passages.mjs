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
