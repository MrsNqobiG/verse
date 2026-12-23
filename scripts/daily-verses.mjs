// Test data for "A verse for today": the KJV text (public domain, bible.helloao.org) of each verse src/lib/daily.ts quotes.
// Only the test reads it. Run after changing that list: node scripts/daily-verses.mjs [kjv-complete.json]
import fs from 'node:fs';
const kjv = process.argv[2] ? JSON.parse(fs.readFileSync(process.argv[2], 'utf8')) : await (await fetch('https://bible.helloao.org/api/eng_kjv/complete.json')).json();
const out = {};
for (const [, book, c, n] of fs.readFileSync('src/lib/daily.ts', 'utf8').matchAll(/^ {2}v\('([^']+)', (\d+), (\d+),/gm)) {
  const b = kjv.books.find((x) => [x.name, x.commonName].includes(book)); if (!b) throw new Error(`No book ${book}`);
  const verse = b.chapters.find((x) => x.chapter.number === +c)?.chapter.content.find((x) => x.type === 'verse' && x.number === +n); if (!verse) throw new Error(`No ${book} ${c}:${n}`);
  out[`${book} ${c}:${n}`] = verse.content.map((x) => (typeof x === 'string' ? x : x.text ?? '')).join(' ').replace(/\s+([,.;:!?])/g, '$1').replace(/\s+/g, ' ').trim();
}
fs.writeFileSync('src/lib/daily-kjv.json', JSON.stringify(out, null, 1) + '\n');
console.log(Object.keys(out).length, 'verses');
