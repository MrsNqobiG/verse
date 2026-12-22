// Data for the Bible tab, built from named, openly licensed sources only (PIPE-001, PIPE-004):
//  - catalog.json: books and licences of every version, from the Free Use Bible API's own records (BIB-001, BIB-003, BIB-005)
//  - parallels.json: Parallel Accounts (BIB-025), from the parallel references printed in the Berean Standard Bible (public domain)
//  - topics.json: Nave's Topical Bible (1896, public domain), CrossWire's edition (BIB-032)
// Run build-versification.mjs first (it fills the cache folder), then: node scripts/build-bible-data.mjs <cache folder>
// The cache folder also needs nave.json (scripts/read-nave.py) and bsb/*.usfm (bereanbible.com/bsb_usfm.zip, unzipped).
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2]; if (!dir) throw new Error('Give the cache folder.');
const json = (f) => JSON.parse(readFileSync(join(dir, f), 'utf8'));
const IDS = { kjv: 'eng_kjv', bsb: 'BSB', web: 'ENGWEBP', bbe: 'eng_bbe', asv: 'eng_asv', ylt: 'eng_ylt', dra: 'eng_dra', darby: 'eng_dby', lsv: 'eng_lsv', fbv: 'eng_fbv', tsn: 'tsn_bib', gnv: 'eng_gnv', tnt: 'eng_tnt', webu: 'eng_webu', kja: 'eng_kja', wlc: 'hbo_wlc', byz: 'grc_byz', lsg: 'fra_lsg', vbl: 'spa_vbl', blj: 'por_blj', l12: 'deu_l12', swh: 'swh_ulb', sna: 'sna_bib', nya: 'nya_bib', nde: 'nde_bib', vdv: 'arb_vdv', syn: 'rus_syn' };
const USFM = 'GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV'.split(' ');

// 1. Catalogue
const all = json('tr.json').translations; const cat = {}; const std = {};
for (const b of json('full/eng_kjv.json').books) std[b.id] = b.numberOfChapters;
for (const [v, id] of Object.entries(IDS)) {
  const t = all.find((x) => x.id === id); const d = json(`full/${id}.json`);
  const books = Object.fromEntries(d.books.map((b) => [b.id, b.numberOfChapters]));
  const missing = USFM.filter((b) => !books[b]);
  const types = new Set(); let red = false;
  for (const b of d.books) for (const c of b.chapters) for (const p of c.chapter.content) { types.add(p.type); if (!red && p.type === 'verse') red = (p.content ?? []).some((x) => x.wordsOfJesus); }
  cat[v] = {
    id, lang: t.language, dir: t.textDirection, langName: t.languageEnglishName, publicDomain: t.license.publicDomain, attribution: t.license.attribution === 'required',
    ...(t.license.commercialUse !== 'allowed' ? { commercial: false } : {}), url: t.licenseUrl,
    headings: types.has('heading'), red,
    ...(missing.length ? { missing } : {}),
    // Chapters where the count differs from the usual (for example Malachi has 3 in Hebrew numbering).
    ...(() => { const x = Object.entries(books).filter(([b, n]) => std[b] && std[b] !== n); return x.length ? { chapters: Object.fromEntries(x) } : {}; })(),
    ...(() => { const x = d.books.filter((b) => b.firstChapterNumber > 1); return x.length ? { first: Object.fromEntries(x.map((b) => [b.id, b.firstChapterNumber])) } : {}; })(),
    ...(() => { const x = d.books.filter((b) => !USFM.includes(b.id)); return x.length ? { extra: Object.fromEntries(x.map((b) => [b.id, b.lastChapterNumber ?? b.numberOfChapters])) } : {}; })(),
  };
}
writeFileSync('src/lib/scripture/catalog.json', JSON.stringify(cat, null, 1));
for (const [v, c] of Object.entries(cat)) console.log(v, c.lang, c.dir, c.publicDomain ? 'PD' : 'BY', 'head', c.headings, 'red', c.red, 'missing', c.missing?.length ?? 0, JSON.stringify(c.chapters ?? ''), JSON.stringify(c.extra ?? ''));

// 2. Parallel Accounts: sections whose parallel reference is another telling of the same event, not a quotation or a theme.
const GOSPEL = new Set(['MAT', 'MRK', 'LUK', 'JHN']); const KINGS = new Set(['1SA', '2SA', '1KI', '2KI']); const CHR = new Set(['1CH', '2CH']);
const group = (b) => (GOSPEL.has(b) ? 'gospels' : KINGS.has(b) || CHR.has(b) ? 'kings' : '');
const pairOk = (a, b) => a !== b && ((GOSPEL.has(a) && GOSPEL.has(b)) || (KINGS.has(a) && CHR.has(b)) || (CHR.has(a) && KINGS.has(b)));
const range = (s) => { const m = /^(\S+) (\d+):(\d+)(?:-(?:(\d+):)?(\d+))?$/.exec(s.trim()); return m ? [m[1], +m[2], +m[3], +(m[4] ?? m[2]), +(m[5] ?? m[3])] : null; };
const secs = [];
for (const b of USFM) {
  if (!group(b)) continue;
  const file = readdirSync(join(dir, 'bsb')).find((f) => f.includes(b)); const src = readFileSync(join(dir, 'bsb', file), 'utf8');
  let ch = 0, cur = null;
  for (const line of src.split(/\r?\n/)) {
    const c = /^\\c (\d+)/.exec(line); if (c) ch = +c[1];
    const s = /^\\s\d? (.+)/.exec(line); if (s) { cur = { title: s[1].replace(/\\f .*?\\f\*/g, '').replace(/\\\+?\w+\*? ?/g, '').trim(), at: null, to: [] }; secs.push(cur); }
    const r = /^\\r (.+)/.exec(line); if (r && cur) cur.to = [...r[1].matchAll(/\\ref [^|]*\|([^\\]+)\\ref\*/g)].map((m) => range(m[1])).filter(Boolean);
    for (const m of line.matchAll(/\\v (\d+)/g)) if (cur) { cur.at ??= [b, ch, +m[1], ch, +m[1]]; cur.at[3] = ch; cur.at[4] = +m[1]; }
  }
}
const pos = (c, v) => c * 1000 + v;
const hits = (x, y) => x[0] === y[0] && pos(x[1], x[2]) <= pos(y[3], y[4]) && pos(y[1], y[2]) <= pos(x[3], x[4]);
const same = (x, y) => x.join() === y.join();
const events = [];
for (const s of secs) {
  if (!s.at) continue; const to = s.to.filter((r) => pairOk(s.at[0], r[0])); if (!to.length) continue;
  const spots = [s.at, ...to];
  // The same event is announced from each side; keep one entry holding every telling.
  const e = events.find((ev) => ev.spots.filter((p) => spots.some((q) => same(p, q))).length >= 2 || ev.spots.some((p) => same(p, s.at)));
  if (e) { for (const p of spots) if (!e.spots.some((q) => hits(p, q) || (q[0] === p[0]))) e.spots.push(p); }
  else events.push({ title: s.title, group: group(s.at[0]), spots });
}
for (const e of events) e.spots.sort((a, b) => USFM.indexOf(a[0]) - USFM.indexOf(b[0]) || pos(a[1], a[2]) - pos(b[1], b[2]));
const order = (e) => USFM.indexOf(e.spots[0][0]) * 1e7 + pos(e.spots[0][1], e.spots[0][2]); events.sort((a, b) => order(a) - order(b));
writeFileSync('src/lib/scripture/parallels.json', JSON.stringify({ source: 'Parallel references printed in the Berean Standard Bible (public domain), bereanbible.com.', events: events.map((e) => [e.title, e.group === 'gospels' ? 'g' : 'k', e.spots]) }));
console.log('parallels', events.length, 'gospels', events.filter((e) => e.group === 'gospels').length, JSON.stringify(events.find((e) => /Five Thousand/.test(e.title))), JSON.stringify(events.filter((e) => e.group === 'kings').slice(0, 3)));

// 3. Nave's topics: heading → [[subheading, refs], ...] and "see also" links. References as book.chapter.verse[-verse].
const OSIS = Object.fromEntries('Gen Exod Lev Num Deut Josh Judg Ruth 1Sam 2Sam 1Kgs 2Kgs 1Chr 2Chr Ezra Neh Esth Job Ps Prov Eccl Song Isa Jer Lam Ezek Dan Hos Joel Amos Obad Jonah Mic Nah Hab Zeph Hag Zech Mal Matt Mark Luke John Acts Rom 1Cor 2Cor Gal Eph Phil Col 1Thess 2Thess 1Tim 2Tim Titus Phlm Heb Jas 1Pet 2Pet 1John 2John 3John Jude Rev'.split(' ').map((o, i) => [o, i]));
const last = json('full/eng_kjv.json').books.map((b) => b.chapters.map((c) => c.chapter.content.filter((x) => x.type === 'verse').length));
const topics = {}; let refs = 0, bad = 0;
for (const [name, xml] of json('nave.json')) {
  const key = name.trim(); const subs = [], see = [];
  for (const line of xml.replace(/<\/?(entryFree|def)[^>]*>/g, '').split('<lb/>')) {
    for (const m of line.matchAll(/target="Nave:([^"]+)"/g)) if (!see.includes(m[1])) see.push(m[1]);
    const rs = [];
    for (const m of line.matchAll(/osisRef="(\w+)\.(\d+)(?:\.(\d+))?(?:-(\w+)\.(\d+)(?:\.(\d+))?)?"/g)) {
      const b = OSIS[m[1]], c = +m[2], v = +(m[3] ?? 0); if (b === undefined || !last[b][c - 1] || v > last[b][c - 1]) { bad++; continue; }
      const e = m[4] === m[1] && +m[5] === c && m[6] ? +m[6] : 0; rs.push(v ? (e > v ? `${b}.${c}.${v}-${Math.min(e, last[b][c - 1])}` : `${b}.${c}.${v}`) : `${b}.${c}`); refs++;
    }
    // The heading is what stands before the first reference; the words between later references are Nave's asides.
    const label = line.split('<ref')[0].replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/→/g, '').replace(/\s+/g, ' ').replace(/^[\s;,.:-]+|[\s;,.:(-]+$/g, '').trim();
    if (rs.length) subs.push([label, rs.join(' ')]);
  }
  if (subs.length || see.length) topics[key] = see.length ? [subs, see] : [subs];
}
writeFileSync('public/data/bible/topics.json', JSON.stringify({ source: "Nave's Topical Bible, Orville J. Nave, 1896 (public domain), CrossWire edition.", topics }));
console.log('topics', Object.keys(topics).length, 'refs', refs, 'bad', bad);

// 4. Topics as readers put them ("fear", "making decisions"), with the verses they voted for (BIB-032). Topics with few votes are left out.
const voted = {};
for (const line of readFileSync(join(dir, 'topics/topic-scores.txt'), 'utf8').trim().split(/\r?\n/).slice(1)) { const [t, r, n] = line.split('\t'); (voted[t] ??= []).push([r, +n]); }
const themes = {};
for (const [t, list] of Object.entries(voted)) {
  if (list.length < 5 || list.reduce((n, x) => n + x[1], 0) < 30) continue;
  const rs = list.slice(0, 15).map(([r]) => { const m = /^(\w+)\.(\d+)(?:\.(\d+))?(?:-(\w+)\.(\d+)(?:\.(\d+))?)?$/.exec(r); if (!m || OSIS[m[1]] === undefined) return ''; const b = OSIS[m[1]], c = +m[2], v = +(m[3] ?? 0); if (!last[b][c - 1] || v > last[b][c - 1]) return ''; return `${b}.${c}${v ? `.${v}` : ''}${v && m[4] === m[1] && +m[5] === c && +m[6] > v ? `-${m[6]}` : ''}`; }).filter(Boolean);
  if (rs.length) themes[t] = rs.join(' ');
}
writeFileSync('public/data/bible/themes.json', JSON.stringify({ source: 'OpenBible.info topics, ranked by reader votes (CC BY 4.0), openbible.info/topics. Changed: shortened to the best-voted topics and verses.', themes }));
console.log('themes', Object.keys(themes).length, themes.fear);
