// Every-occurrence index for word studies (STU-014). Source: Berean Standard Bible interlinear (public domain),
// via the Free Use Bible API. Run once: `node scripts/build-concordance.mjs [cacheDir]`. Raw chapters are kept in
// cacheDir (default: .concordance-cache, git-ignored) so a rerun resumes instead of downloading 1,189 chapters again.
// Output: public/data/concordance/<shard>.json, where a shard is the Strong's number's language letter plus its first
// two digits (G07 holds G0700–G0799). Each entry: { n: occurrences, r: [ref,...], g: [[gloss, count], ...] },
// ref = bookIndex * 1e6 + chapter * 1e3 + verse, book order as BOOKS in src/lib/bible.ts.
import { mkdir, readFile, writeFile, readdir, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const API = 'https://bible.helloao.org/api/d/bsb-interlinear';
const cache = process.argv[2] ?? '.concordance-cache';
const out = 'public/data/concordance';
await mkdir(cache, { recursive: true });

const { books } = await (await fetch(`${API}/books.json`)).json();
const jobs = books.flatMap((b, bi) => Array.from({ length: b.numberOfChapters }, (_, i) => ({ bi, id: b.id, ch: i + 1 })));

async function chapter({ id, ch }) {
  const file = join(cache, `${id}-${ch}.json`);
  if (existsSync(file)) return JSON.parse(await readFile(file, 'utf8'));
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`${API}/${id}/${ch}.json`);
    if (res.ok) { const text = await res.text(); await writeFile(file, text); return JSON.parse(text); }
    if (attempt >= 6) throw new Error(`${id} ${ch}: ${res.status}`);
    await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt)); // be kind to a free API
  }
}

const index = new Map();
let done = 0;
const queue = [...jobs];
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let job = queue.shift(); job; job = queue.shift()) {
    const d = await chapter(job);
    for (const v of d.chapter.content) for (const w of v.words ?? []) {
      const m = /^([GH])0*(\d+)/i.exec(w.strongs ?? '');
      if (!m) continue;
      const key = `${m[1].toUpperCase()}${m[2].padStart(4, '0')}`;
      const e = index.get(key) ?? { n: 0, r: new Set(), g: new Map() };
      e.n++;
      e.r.add(job.bi * 1e6 + job.ch * 1e3 + v.verse);
      const gloss = (w.gloss ?? '').trim().toLowerCase();
      // Every use counts, but only real English words count as a rendering (not "-" or ". . .").
      if (/[a-z]/.test(gloss)) e.g.set(gloss, (e.g.get(gloss) ?? 0) + 1);
      index.set(key, e);
    }
    if (++done % 100 === 0) console.log(`${done} of ${jobs.length} chapters`);
  }
}));

if (existsSync(out)) for (const f of await readdir(out)) await rm(join(out, f));
await mkdir(out, { recursive: true });
const shards = new Map();
for (const [key, e] of index) {
  const shard = key.slice(0, 3);
  const words = [...e.g].sort((a, b) => b[1] - a[1]);
  const entry = { n: e.n, r: [...e.r].sort((a, b) => a - b), g: words.slice(0, 8) };
  (shards.get(shard) ?? shards.set(shard, {}).get(shard))[key] = entry;
}
let bytes = 0;
for (const [shard, data] of shards) { const s = JSON.stringify(data); bytes += s.length; await writeFile(join(out, `${shard}.json`), s); }
console.log(`${index.size} Strong's numbers in ${shards.size} shards, ${(bytes / 1e6).toFixed(1)} MB`);
