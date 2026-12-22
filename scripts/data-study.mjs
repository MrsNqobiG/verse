// Data for Study, built from free, openly licensed sources (COST_FLAG: none). Usage: npm run data:study
//   themes.json   theme passages (STU-060): the BSB interlinear index already in public/data/concordance, the KJV
//                 (public domain) and Nave's Topical Dictionary.
//   nave/*.json   Nave's Topical Dictionary (Orville J. Nave, public domain), text from BibleData by Brady Stephenson, CC BY 4.0.
//   tables.ts     chapters in time order, from the dates in Theographic Bible Metadata, CC BY-SA 4.0. The dates themselves
//                 follow Ussher's old reckoning and are never shown.
//   people.json   who appears where, family links and events, Theographic, CC BY-SA 4.0. Its dictionary text is left out.
//   headings.json section headings of the Berean Standard Bible (public domain): the shape of a book, and where to pause.
//   books.json    book facts and outlines adapted from Tyndale Open Study Notes, CC BY-SA 4.0.
// LEGAL_REVIEW: people.json, chrono.json and books.json are adapted from CC BY-SA sources, so they stay under that licence.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { THEMES } from './study-themes.mjs';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const cacheDir = path.join(process.env.LOCALAPPDATA ?? (await import('node:os')).tmpdir(), 'verse-dev', 'cache');
fs.mkdirSync(cacheDir, { recursive: true });
async function get(url, name) {
  const f = path.join(cacheDir, name);
  if (!fs.existsSync(f)) { const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); fs.writeFileSync(f, await r.text()); }
  return fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '');
}
const THEO = 'https://raw.githubusercontent.com/robertrouse/theographic-bible-metadata/master/CSV/';
const [kjvT, naveT, versesT, peopleT, eventsT, tynT, bsbT] = await Promise.all([
  get('https://bible.helloao.org/api/eng_kjv/complete.json', 'kjv-complete.json'),
  get('https://raw.githubusercontent.com/BradyStephenson/bible-data/main/NavesTopicalDictionary.csv', 'nave.csv'),
  get(`${THEO}Verses.csv`, 'theo-verses.csv'), get(`${THEO}People.csv`, 'theo-people.csv'), get(`${THEO}Events.csv`, 'theo-events.csv'),
  get('https://bible.helloao.org/api/c/tyndale/books.json', 'tyndale-books.json'),
  get('https://bible.helloao.org/api/BSB/complete.json', 'bsb-complete.json'),
]);
function csv(t) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < t.length; i++) { const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { f += c; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(f); f = ''; } else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; } else if (c !== '\r') f += c; }
  if (f || row.length) { row.push(f); rows.push(row); }
  const [h, ...body] = rows; return body.filter((r) => r.length > 1).map((r) => Object.fromEntries(h.map((k, i) => [k, r[i] ?? ''])));
}
const USFM = 'GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV'.split(' ');
const OSIS = 'Gen Exod Lev Num Deut Josh Judg Ruth 1Sam 2Sam 1Kgs 2Kgs 1Chr 2Chr Ezra Neh Esth Job Ps Prov Eccl Song Isa Jer Lam Ezek Dan Hos Joel Amos Obad Jonah Mic Nah Hab Zeph Hag Zech Mal Matt Mark Luke John Acts Rom 1Cor 2Cor Gal Eph Phil Col 1Thess 2Thess 1Tim 2Tim Titus Phlm Heb Jas 1Pet 2Pet 1John 2John 3John Jude Rev'.split(' ');
const NAMES = [...fs.readFileSync(path.join(root, 'src/lib/bible.ts'), 'utf8').matchAll(/\['([1-3]?\s?[A-Za-z ]+)', (\d+)\]/g)].map((m) => m[1]).slice(0, 66);
// The same verse number the concordance uses: book (0 to 65) * 1,000,000 + chapter * 1,000 + verse.
const enc = (b, c, v) => b * 1e6 + c * 1e3 + v;
const clean = (content) => content.map((c) => (typeof c === 'string' ? c : c.text ?? '')).join(' ').replace(/\s+([,.;:!?])/g, '$1').replace(/\s+/g, ' ').replace(/¶\s*/g, '').replace(/’/g, "'").trim();
const TEXT = new Map(), LAST = new Map(), CHAPS = [];
JSON.parse(kjvT).books.slice(0, 66).forEach((b, bi) => b.chapters.forEach((ch) => {
  const c = ch.chapter.number; CHAPS.push([bi, c]);
  for (const v of ch.chapter.content) if (v.type === 'verse') { TEXT.set(enc(bi, c, v.number), clean(v.content)); LAST.set(bi * 1000 + c, v.number); }
}));
const order = [...TEXT.keys()].sort((a, b) => a - b), POS = new Map(order.map((k, i) => [k, i]));
const out = path.join(root, 'public/data/study'); fs.mkdirSync(path.join(out, 'nave'), { recursive: true });
const save = (n, d) => { fs.writeFileSync(path.join(out, n), JSON.stringify(d)); return `${n} ${Math.round(fs.statSync(path.join(out, n)).size / 1024)} KB`; };

/** "EXO 6:16-20; JOS 21:4,10; NUM 17" → [from, to] pairs. */
function naveRefs(entry) {
  const res = [];
  for (const line of entry.split('\n')) for (const m of line.matchAll(/\b([1-3]?[A-Z]{2,3}) (\d(?:[\d:,\-; ](?![A-Z]))*)/g)) {
    const b = USFM.indexOf(m[1]); if (b < 0) continue;
    let ch = 0;
    for (const semi of m[2].split(';')) for (const [i, raw] of semi.split(',').entries()) {
      const r = /^\s*(?:(\d+):)?(\d+)(?:-(?:(\d+):)?(\d+))?\s*$/.exec(raw); if (!r) continue;
      let c1, v1, c2, v2;
      if (r[1]) { ch = +r[1]; c1 = ch; v1 = +r[2]; c2 = r[3] ? +r[3] : ch; v2 = r[4] ? +r[4] : v1; }
      else if (ch && i > 0) { c1 = c2 = ch; v1 = +r[2]; v2 = r[4] ? +r[4] : v1; }
      else { c1 = +r[2]; c2 = r[4] ? +r[4] : c1; v1 = 1; v2 = LAST.get(b * 1000 + c2) ?? 0; }
      const a = enc(b, c1, v1), z = enc(b, c2, Math.min(v2, LAST.get(b * 1000 + c2) ?? 0));
      if (TEXT.has(a) && TEXT.has(z) && z >= a) res.push([a, z]);
    }
  }
  return res;
}
const nave = csv(naveT).filter((r) => r.subject);
const naveBy = new Map(nave.map((r) => [r.subject, r.entry]));

// ------------------------------------------------------------------ themes ----------
const conc = {};
const occurrences = (s) => { const k = `${s[0]}${s.slice(1).padStart(4, '0')}`; const n = +k.slice(1); const file = fs.readdirSync(path.join(root, 'public/data/concordance')).find((f) => { conc[f] ??= JSON.parse(fs.readFileSync(path.join(root, 'public/data/concordance', f), 'utf8')); return conc[f][k]; }); if (!file) throw new Error(`No occurrences for ${k} ${n}`); return conc[file][k].r; };
const parseNamed = (ref) => { const m = /^(.*) (\d+):(\d+)(?:–(?:(\d+):)?(\d+))?$/.exec(ref); const b = NAMES.indexOf(m?.[1]); if (b < 0) throw new Error(`Bad ref ${ref}`); return [enc(b, +m[2], +m[3]), enc(b, +(m[4] ?? m[2]), +(m[5] ?? m[3]))]; };
const between = ([a, z]) => order.slice(POS.get(a), POS.get(z) + 1);
const themes = THEMES.map((th) => {
  const by = new Map(); // start → [end, ways]
  const add = (a, z, way) => { const h = by.get(a); if (h) { h[0] = Math.max(h[0], z); h[1] |= way; } else by.set(a, [z, way]); };
  for (const s of th.strongs ?? []) for (const r of occurrences(s)) if (TEXT.has(r)) add(r, r, 1);
  if (th.kjv) { const re = new RegExp(`\\b(?:${th.kjv})\\b`, th.cs ? '' : 'i'); for (const k of order) if ((!th.nt || k >= 39e6) && re.test(TEXT.get(k))) add(k, k, 1); }
  for (const [ref, must] of th.named ?? []) {
    const [a, z] = parseNamed(ref); if (!TEXT.has(a) || !TEXT.has(z)) throw new Error(`${th.id}: ${ref} is not in the KJV`);
    const text = between([a, z]).map((k) => TEXT.get(k)).join(' ');
    if (!text.toLowerCase().includes(must.toLowerCase())) throw new Error(`${th.id}: ${ref} does not say "${must}"`);
    add(a, z, 2);
  }
  for (const n of th.nave ?? []) { if (!naveBy.has(n)) throw new Error(`Nave's has no ${n}`); for (const [a, z] of naveRefs(naveBy.get(n))) add(a, z, 4); }
  const p = [...by].sort((x, y) => x[0] - y[0]).map(([a, [z, w]]) => (z === a ? [a, w] : [a, w, z]));
  if (p.length < 3) throw new Error(`${th.id} has only ${p.length} passages`);
  return { id: th.id, group: th.group, title: th.title, blurb: th.blurb, headsUp: th.headsUp, strongs: th.strongs, kjv: th.kjv?.replace(/\\w\*/g, '').replace(/s\?/g, 's').split('|'), nave: th.nave, p };
});

// ------------------------------------------------------------------ Nave's ----------
const shards = {}, index = [];
for (const r of nave) {
  const L = /^[A-Z]/.test(r.subject) ? r.subject[0] : 'A';
  const n = naveRefs(r.entry).length; (shards[L] ??= {})[r.subject] = r.entry.replace(/\[\d+\]/g, ' ').trim(); index.push([r.subject, n]);
}
for (const [L, d] of Object.entries(shards)) save(`nave/${L}.json`, d);

// ------------------------------------------------------------------ time order ----------
const years = new Map();
const encOsis = (s) => { const [b, c, v] = s.split('.'); const bi = OSIS.indexOf(b); return bi < 0 ? 0 : enc(bi, +c, +v); };
for (const v of csv(versesT)) if (v.yearNum) { const k = encOsis(v.osisRef); if (k) { const ck = Math.floor(k / 1000); (years.get(ck) ?? years.set(ck, []).get(ck)).push(+v.yearNum); } }
const med = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
const keyOf = CHAPS.map(([b, c]) => { const y = years.get(b * 1000 + c); return y ? med(y) : null; });
const undated = keyOf.flatMap((k, i) => (k === null ? [i] : []));
const filled = keyOf.map((k, i) => {
  if (k !== null) return k; const [b] = CHAPS[i];
  for (let j = i - 1; j >= 0 && CHAPS[j][0] === b; j--) if (keyOf[j] !== null) return keyOf[j];
  for (let j = i + 1; j < CHAPS.length && CHAPS[j][0] === b; j++) if (keyOf[j] !== null) return keyOf[j];
  return i ? null : 0;
});
filled.forEach((k, i) => { if (k === null) filled[i] = filled[i - 1]; });
const chrono = { order: CHAPS.map((_, i) => i).sort((a, b) => filled[a] - filled[b] || a - b), undated };

// ------------------------------------------------------------------ people ----------
const evs = csv(eventsT).filter((e) => e.verses);
const evOf = new Map();
for (const e of evs) for (const p of e.participants.split(',').map((x) => x.trim()).filter(Boolean)) (evOf.get(p) ?? evOf.set(p, []).get(p)).push(e);
const rows = csv(peopleT).filter((p) => p.isProperName && !/^(god|jesus|holy_spirit|satan|baal)_/.test(p.personLookup));
const vs = (s) => [...new Set(s.split(',').map((x) => encOsis(x.trim())).filter((k) => TEXT.has(k)))].sort((a, b) => a - b);
const nameOf = new Map(rows.map((p) => [p.personLookup, p.name || p.displayTitle]));
const rel = (s) => s.split(',').map((x) => x.trim()).filter((x) => nameOf.has(x)).map((x) => [x, nameOf.get(x)]);
const compress = (list) => { const o = []; for (const k of list) { const l = o[o.length - 1]; if (l && POS.get(k) === POS.get(l[1]) + 1 && Math.floor(k / 1000) === Math.floor(l[1] / 1000)) l[1] = k; else o.push([k, k]); } return o.map(([a, z]) => (a === z ? a : [a, z])); };
const people = rows.map((p) => ({ p, v: vs(p.verses) })).filter(({ v }) => v.length >= 6).map(({ p, v }) => ({
  id: p.personLookup, n: p.displayTitle || p.name, g: p.gender[0] ?? '', c: v.length, v: compress(v),
  f: rel(p.father), m: rel(p.mother), s: rel([p.siblings, p.halfSiblingsSameMother, p.halfSiblingsSameFather].join(',')), w: rel(p.partners), k: rel(p.children),
  e: (evOf.get(p.personLookup) ?? []).sort((a, b) => +a.sortKey - +b.sortKey).slice(0, 60).map((e) => { const k = vs(e.verses); return k.length ? [e.title, k[0], k[k.length - 1]] : null; }).filter(Boolean),
})).sort((a, b) => b.c - a.c);

// ------------------------------------------------------------------ books ----------
const tyn = JSON.parse(tynT).books;
const books = {};
for (const b of tyn) {
  const s = (b.introductionSummary ?? '').split(/\n\n+/).map((x) => x.trim()).filter(Boolean); const facts = {};
  for (let i = 0; i < s.length - 1; i++) if (['Purpose', 'Author', 'Date', 'Setting'].includes(s[i])) facts[s[i].toLowerCase()] = s[i + 1];
  books[NAMES[USFM.indexOf(b.id)]] = facts;
}
// The API copy of Tyndale's notes has no Judges. These four facts are from the same notes, BookIntroSummaries.xml, item
// "JudgesIntroSummary", at http://www.tyndaleopenresources.com.
books.Judges = {
  purpose: 'To describe the period of the judges and to present a case for an Israelite monarchy', author: 'Unknown',
  date: 'Records events that occurred in either 1376–1050 BC or 1200–1050 BC',
  setting: 'Israel was failing to fully conquer the Promised Land and faced repeated oppression from enemies',
};

// ------------------------------------------------------------------ headings ----------
const headings = {};
JSON.parse(bsbT).books.slice(0, 66).forEach((b, bi) => { const h = (headings[NAMES[bi]] = {});
  for (const ch of b.chapters) { let wait = null; for (const x of ch.chapter.content) {
    if (x.type === 'heading') wait = clean(x.content); else if (x.type === 'verse' && wait) { (h[ch.chapter.number] ??= []).push([x.number, wait]); wait = null; } } } });
console.log(save('headings.json', headings));

// ------------------------------------------------------------------ small tables the app needs at once ----------
// Mark in 30 days (STU-103): the BSB's own sections, shared out by length so no day stops mid-story.
const markB = NAMES.indexOf('Mark'); const secs = [];
for (const [c, list] of Object.entries(headings.Mark)) list.forEach(([v], i) => { const from = i === 0 ? 1 : v; const to = list[i + 1] ? list[i + 1][0] - 1 : LAST.get(markB * 1000 + +c); if (to >= from) secs.push([+c, from, to]); });
const len = ([c, a, z]) => { let n = 0; for (let v = a; v <= z; v++) n += (TEXT.get(enc(markB, c, v)) ?? '').split(' ').length; return n; };
const total = secs.reduce((n, x) => n + len(x), 0); const mark = []; let at = 0, used = 0;
for (let d = 0; d < 30; d++) { const day = [secs[at]]; used += len(secs[at++]); const goal = (total * (d + 1)) / 30;
  while (at < secs.length - (29 - d) && used + len(secs[at]) / 2 <= goal) { const x = secs[at]; const l = day[day.length - 1]; used += len(x); at++; if (l[0] === x[0]) l[2] = x[2]; else day.push([...x]); } mark.push(day); }
while (at < secs.length) { const x = secs[at++]; const l = mark[29][mark[29].length - 1]; if (l[0] === x[0]) l[2] = x[2]; else mark[29].push([...x]); }
fs.writeFileSync(path.join(root, 'src/lib/study/tables.ts'), `// Generated by scripts/data-study.mjs. Do not edit by hand.
/** Verses in each chapter of the KJV, in canonical order (public domain). */
export const VERSES: readonly number[] = [${CHAPS.map(([b, c]) => LAST.get(b * 1000 + c)).join(',')}];
/** Chapters in time order (indexes into the canonical list), from the dates in Theographic Bible Metadata, CC BY-SA 4.0. */
export const CHRONO: readonly number[] = [${chrono.order.join(',')}];
/** Chapters the source gives no date for: they sit beside their neighbours in the same book. */
export const UNDATED: readonly number[] = [${undated.join(',')}];
/** Mark in 30 readings: [chapter, first verse, last verse], broken at the Berean Standard Bible's own headings (public domain). */
export const MARK_30: readonly (readonly (readonly [number, number, number])[])[] = ${JSON.stringify(mark)};
`);
console.log([save('themes.json', themes), save('nave/index.json', index), save('people.json', people), save('books.json', books)].join('\n'));
console.log(`${themes.length} themes, ${index.length} topics, ${undated.length} undated chapters, ${people.length} people, ${Object.values(books).filter((b) => b.purpose).length} books; missing: ${NAMES.filter((n) => !books[n]?.purpose)}`);
console.log(themes.map((t) => `${t.id}:${t.p.length}`).join(' '));
