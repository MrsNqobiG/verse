// Gathers the King James text (public domain, bible.helloao.org) of every verse the app quotes into
// src/lib/content/kjv-quoted.json, which pipeline.test.ts checks each quotation against. Only the tests read it, so it never
// ships. Run after adding or changing a quotation: npm run data:quotes
import fs from 'node:fs';
import path from 'node:path';
import { dataFiles, read, sourceFiles, versesInData } from '../src/lib/content/files.ts';
import { refsIn, scan, spread } from '../src/lib/content/scan.ts';
process.chdir(path.join(import.meta.dirname, '..'));
const cache = path.join(process.env.LOCALAPPDATA ?? '', 'verse-dev', 'cache', 'kjv-complete.json');
const kjv = fs.existsSync(cache) ? JSON.parse(fs.readFileSync(cache, 'utf8')) : await (await fetch('https://bible.helloao.org/api/eng_kjv/complete.json')).json();
const NAMES = [...read('src/lib/bible.ts').matchAll(/\['([1-3]?\s?[A-Za-z ]+)', (\d+)\]/g)].map((m) => m[1]).slice(0, 66);
const clean = (content) => content.map((c) => (typeof c === 'string' ? c : c.text ?? '')).join(' ').replace(/\s+([,.;:!?])/g, '$1').replace(/¶\s*/g, '').replace(/\s+/g, ' ').replace(/æ/g, 'ae').replace(/Æ/g, 'Ae').trim();
const all = {}, count = {};
kjv.books.slice(0, 66).forEach((b, i) => { for (const { chapter: c } of b.chapters) for (const v of c.content) if (v.type === 'verse') { all[`${NAMES[i]} ${c.number}:${v.number}`] = clean(v.content); count[`${NAMES[i]} ${c.number}`] = Math.max(count[`${NAMES[i]} ${c.number}`] ?? 0, v.number); } });
const versesIn = (b, c) => count[`${b} ${c}`] ?? 0, out = {}, missing = [];
const need = (at, refs) => { for (const r of refs) for (const k of spread(r, versesIn)) if (all[k]) out[k] = all[k]; else missing.push(`${at} ${k}`); };
for (const f of sourceFiles()) for (const q of scan(f, read(f)).quotes) need(`${f}:${q.line}`, q.refs);
for (const f of dataFiles()) for (const v of versesInData(JSON.parse(read(f)))) need(f, refsIn(v.ref));
fs.writeFileSync('src/lib/content/kjv-quoted.json', `${JSON.stringify(Object.fromEntries(Object.entries(out).sort(([a], [b]) => (a < b ? -1 : 1))), null, 1)}\n`);
console.log(`${Object.keys(out).length} verses${missing.length ? `\nNot in the KJV:\n${missing.join('\n')}` : ''}`); if (missing.length) process.exitCode = 1;
