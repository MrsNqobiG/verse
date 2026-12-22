// Test data for the Empathy quote check: the KJV (public domain, bible.helloao.org) text of every chapter the Empathy
// stories cite. Only the tests read it, so it never ships in the app. Run: npm run data:empathy
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.join(root, 'src/lib/study/empathy');
const src = fs.readdirSync(dir).filter((f) => /^(beginnings|jacob|later)\.ts$/.test(f)).map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
const cache = path.join(process.env.LOCALAPPDATA ?? '', 'verse-dev', 'cache', 'kjv-complete.json');
const kjv = fs.existsSync(cache) ? JSON.parse(fs.readFileSync(cache, 'utf8')) : await (await fetch('https://bible.helloao.org/api/eng_kjv/complete.json')).json();
const bibleTs = fs.readFileSync(path.join(root, 'src/lib/bible.ts'), 'utf8');
const NAMES = [...bibleTs.matchAll(/\['([1-3]?\s?[A-Za-z ]+)', (\d+)\]/g)].map((m) => m[1]).slice(0, 66);
const clean = (content) => content.map((c) => (typeof c === 'string' ? c : c.text ?? '')).join(' ').replace(/\s+([,.;:!?])/g, '$1').replace(/\s+/g, ' ').replace(/¶\s*/g, '').trim();
const want = new Set();
for (const m of src.matchAll(/((?:[1-3] )?[A-Z][a-z]+) (\d+):([\d:–, ]+)/g)) {
  if (!NAMES.includes(m[1])) continue;
  want.add(`${m[1]} ${m[2]}`);
  for (const c of m[3].matchAll(/(\d+):/g)) want.add(`${m[1]} ${c[1]}`);
}
const out = {};
for (const key of [...want].sort()) {
  const [, b, c] = /^(.*) (\d+)$/.exec(key);
  const ch = kjv.books[NAMES.indexOf(b)]?.chapters.find((x) => x.chapter.number === Number(c));
  if (!ch) throw new Error(`No chapter ${key}`);
  out[key] = Object.fromEntries(ch.chapter.content.filter((v) => v.type === 'verse').map((v) => [v.number, clean(v.content)]));
}
fs.writeFileSync(path.join(dir, 'kjv-cited.json'), JSON.stringify(out) + '\n');
console.log(`${Object.keys(out).length} chapters`);
