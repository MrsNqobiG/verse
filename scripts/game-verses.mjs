// Game content verse check (GAM-007, PIPE-002). Every fact, clue and quote in src/lib/games/content cites a verse.
// This script downloads the KJV (public domain) once from the Free Use Bible API, finds every `ref: '...'` in the
// game content files, and writes just those verses to src/lib/games/kjv-cited.json. The vitest suite then checks each
// quoted fragment against its verse with the app's own quoteMatches(). Usage: node scripts/game-verses.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const cacheDir = path.join(process.env.LOCALAPPDATA ?? (await import('node:os')).tmpdir(), 'verse-dev', 'cache');
const cache = path.join(cacheDir, 'kjv-complete.json');
const USFM = 'GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV'.split(' ');
const bibleTs = fs.readFileSync(path.join(root, 'src/lib/bible.ts'), 'utf8');
const NAMES = [...bibleTs.matchAll(/\['([1-3]?\s?[A-Za-z ]+)', (\d+)\]/g)].map((m) => m[1]).slice(0, 66);
if (!fs.existsSync(cache)) {
  console.log('Downloading the KJV once…');
  const res = await fetch('https://bible.helloao.org/api/eng_kjv/complete.json');
  if (!res.ok) throw new Error(`KJV download failed: ${res.status}`);
  fs.mkdirSync(cacheDir, { recursive: true });
  fs.writeFileSync(cache, await res.text());
}
const raw = JSON.parse(fs.readFileSync(cache, 'utf8'));
const text = (content) => content.map((c) => (typeof c === 'string' ? c : c.text ?? '')).join(' ').replace(/\s+([,.;:!?])/g, '$1').replace(/\s+/g, ' ').replace(/æ/g, 'ae').replace(/Æ/g, 'Ae').trim();
const kjv = {}; // "Genesis 1:1" → text
for (const b of raw.books) {
  const name = NAMES[USFM.indexOf(b.id)];
  if (!name) continue;
  for (const c of b.chapters) for (const v of c.chapter.content) if (v.type === 'verse') kjv[`${name} ${c.chapter.number}:${v.number}`] = text(v.content ?? []);
}
const dir = path.join(root, 'src/lib/games/content');
const refs = new Set();
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.ts'))) {
  const src = fs.readFileSync(path.join(dir, f), 'utf8');
  for (const m of src.matchAll(/'((?:[1-3] )?[A-Z][a-z]+(?: (?:of )?[A-Z][a-z]+)* \d+:\d+(?:–\d+)?)'/g)) refs.add(m[1]);
}
const out = {}; const bad = [];
for (const ref of [...refs].sort()) {
  const m = ref.match(/^(.+) (\d+):(\d+)(?:–(\d+))?$/);
  if (!m) { bad.push(ref); continue; }
  const [, book, ch, v1, v2] = m;
  for (let v = +v1; v <= +(v2 ?? v1); v++) { const k = `${book} ${ch}:${v}`; if (kjv[k]) out[k] = kjv[k]; else bad.push(k); }
}
fs.writeFileSync(path.join(root, 'src/lib/games/kjv-cited.json'), JSON.stringify(out, null, 0).replace(/","/g, '",\n"') + '\n');
console.log(`${Object.keys(out).length} verses written.${bad.length ? ` Not found: ${bad.join(', ')}` : ''}`);
if (bad.length) process.exitCode = 1;
