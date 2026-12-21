// Data for three games, built from free, openly licensed sources (Mastery and free-tools rule; COST_FLAG: none).
//   Connect the Verses (GAM-065): OpenBible.info cross references, CC BY 4.0, via the Free Use Bible API.
//   Where in the Bible? (GAM-055): History Globe places, CC BY 4.0 (from OpenBible.info geocoding, CC BY 4.0), and a
//     Natural Earth base map (public domain).
//   Word Detective (GAM-066): Berean Standard Bible interlinear (public domain) and STEPBible brief lexicons
//     (Tyndale House, CC BY 4.0).
// Only the seed lists below are typed by hand: which verses, chapters and words to use. Every link, place, coordinate,
// gloss and definition comes from the data. Verse text is the KJV (public domain) except Word Detective, which shows
// the BSB words the interlinear aligns to. Usage: node scripts/data-games.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const cacheDir = path.join(process.env.LOCALAPPDATA ?? (await import('node:os')).tmpdir(), 'verse-dev', 'cache');
fs.mkdirSync(cacheDir, { recursive: true });
const API = 'https://bible.helloao.org';
async function get(url, name) {
  const f = path.join(cacheDir, name.replace(/[\\/:]/g, '_'));
  if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, 'utf8'));
  const res = await fetch(url); if (!res.ok) throw new Error(`${url}: ${res.status}`);
  const t = await res.text(); fs.writeFileSync(f, t); return JSON.parse(t);
}
const USFM = 'GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV'.split(' ');
const bibleTs = fs.readFileSync(path.join(root, 'src/lib/bible.ts'), 'utf8');
const NAMES = [...bibleTs.matchAll(/\['([1-3]?\s?[A-Za-z ]+)', (\d+)\]/g)].map((m) => m[1]).slice(0, 66);
const name = (usfm) => NAMES[USFM.indexOf(usfm)];
const refOf = (b, c, v, e) => `${name(b)} ${c}:${v}${e && e !== v ? `–${e}` : ''}`;

// The KJV, shared with scripts/game-verses.mjs's cache.
const kjvRaw = await get(`${API}/api/eng_kjv/complete.json`, 'kjv-complete.json');
const clean = (content) => content.map((c) => (typeof c === 'string' ? c : c.text ?? '')).join(' ').replace(/\s+([,.;:!?])/g, '$1').replace(/\s+/g, ' ').replace(/æ/g, 'ae').replace(/Æ/g, 'Ae').replace(/¶\s*/g, '').trim();
const KJV = {};
for (const b of kjvRaw.books) for (const c of b.chapters) for (const v of c.chapter.content) if (v.type === 'verse') KJV[`${b.id} ${c.chapter.number}:${v.number}`] = clean(v.content ?? []);
const kjv = (b, c, v, e = v) => { const out = []; for (let i = v; i <= e; i++) { const t = KJV[`${b} ${c}:${i}`]; if (!t) return null; out.push(t); } return out.join(' '); };

// ------------------------------------------------------------------ Connect the Verses ----------
// Seeds: well-known verses. The links are the strongest cross references OpenBible.info's readers voted for.
const CONNECT_SEEDS = ['GEN 1:1', 'GEN 3:15', 'GEN 12:3', 'GEN 22:8', 'EXO 3:14', 'EXO 20:3', 'DEU 6:5', 'JOS 1:9', '1SA 16:7', 'PSA 23:1', 'PSA 46:10',
  'PSA 51:10', 'PSA 119:105', 'PRO 3:5', 'ISA 7:14', 'ISA 9:6', 'ISA 40:31', 'ISA 53:5', 'JER 29:11', 'LAM 3:22', 'MIC 6:8', 'MAT 5:14', 'MAT 6:33',
  'MAT 11:28', 'MAT 28:19', 'JHN 1:1', 'JHN 3:16', 'JHN 8:12', 'JHN 11:25', 'JHN 14:6', 'ACT 1:8', 'ROM 3:23', 'ROM 6:23', 'ROM 8:28', 'ROM 12:2',
  '1CO 13:4', '2CO 5:17', 'GAL 5:22', 'EPH 2:8', 'PHP 4:13', 'HEB 11:1', 'JAS 1:5', '1PE 5:7', '1JN 1:9', 'REV 21:4'];
const xrefCache = {};
async function xrefs(b, c) {
  const k = `${b} ${c}`; if (xrefCache[k]) return xrefCache[k];
  const j = await get(`${API}/api/d/open-cross-ref/${b}/${c}.json`, `xref-${b}-${c}.json`);
  const m = {}; for (const v of j.chapter.content) m[v.verse] = v.references; return (xrefCache[k] = m);
}
const parse = (s) => { const [b, cv] = s.split(' '); const [c, v] = cv.split(':').map(Number); return { b, c, v }; };
const covers = (r, b, c, v) => r.book === b && r.chapter === c && v >= r.verse && v <= (r.endVerse ?? r.verse);
const connect = [];
const anchors = CONNECT_SEEDS.map(parse);
for (const a of anchors) {
  const refs = ((await xrefs(a.b, a.c))[a.v] ?? []).sort((x, y) => y.score - x.score);
  const links = refs.filter((r) => kjv(r.book, r.chapter, r.verse, r.endVerse ?? r.verse) && (r.endVerse ?? r.verse) - r.verse < 2).slice(0, 3);
  if (links.length < 3) { console.log('Skipping', a, 'too few links'); continue; }
  connect.push({ a, refs, links });
}
// Decoys: another anchor's link that is not linked to this anchor in either direction.
const out1 = [];
for (const [i, x] of connect.entries()) {
  const decoys = [];
  for (let k = 1; decoys.length < 3 && k < connect.length; k++) {
    const other = connect[(i + k * 7) % connect.length]; if (other === x) continue;
    const d = other.links[(i + k) % 3];
    const linked = x.refs.some((r) => covers(r, d.book, d.chapter, d.verse)) || x.links.some((l) => l.book === d.book && l.chapter === d.chapter && l.verse === d.verse);
    const back = ((await xrefs(d.book, d.chapter))[d.verse] ?? []).some((r) => covers(r, x.a.b, x.a.c, x.a.v));
    const near = d.book === x.a.b && d.chapter === x.a.c;
    if (!linked && !back && !near && !decoys.some((y) => y.book === d.book && y.chapter === d.chapter && y.verse === d.verse)) decoys.push(d);
  }
  const card = (r) => ({ ref: refOf(r.book, r.chapter, r.verse, r.endVerse), text: kjv(r.book, r.chapter, r.verse, r.endVerse ?? r.verse) });
  out1.push({ ref: refOf(x.a.b, x.a.c, x.a.v), text: kjv(x.a.b, x.a.c, x.a.v), links: x.links.map(card), decoys: decoys.map(card) });
}

// ------------------------------------------------------------------ Where in the Bible? ----------
// Seeds: chapters where something memorable happens somewhere. Places, coordinates and verse numbers are History Globe's.
const PLACE_CHAPTERS = ['GEN 11', 'GEN 12', 'GEN 13', 'GEN 19', 'GEN 22', 'GEN 28', 'GEN 35', 'EXO 2', 'EXO 14', 'EXO 19', 'NUM 20', 'DEU 34', 'JOS 3', 'JOS 6', 'JDG 16',
  'RUT 1', '1SA 3', '1SA 17', '2SA 5', '1KI 18', '2KI 2', '2KI 5', 'JON 1', 'JON 3', 'DAN 1', 'EZR 1', 'NEH 2', 'MAT 2', 'MAT 4', 'LUK 2', 'LUK 19', 'JHN 2',
  'JHN 4', 'JHN 11', 'ACT 8', 'ACT 9', 'ACT 11', 'ACT 13', 'ACT 16', 'ACT 17', 'ACT 18', 'ACT 19', 'ACT 27', 'ACT 28', 'REV 1'];
const POINT_TYPES = new Set(['City', 'Landmark', 'Mountain', 'Island', 'Water', 'Body of water', 'Spring', 'Well', 'Settlement', 'Town', 'Village', 'Mountain range']);
const seenPlace = new Set(), seenXY = new Set(), places = [], types = new Set();
for (const s of PLACE_CHAPTERS) {
  const [b, c] = s.split(' ');
  const j = await get(`${API}/api/d/history-globe/${b}/${c}.json`, `hg-${b}-${c}.json`);
  for (const p of j.chapter.places ?? []) {
    types.add(p.featureType);
    if (!POINT_TYPES.has(p.featureType) || seenPlace.has(p.name)) continue;
    const xy = `${p.latitude.toFixed(2)},${p.longitude.toFixed(2)}`; if (seenXY.has(xy)) continue;
    const re = new RegExp(`\\b${p.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`);
    const v = p.verses.find((n) => re.test(kjv(b, +c, n) ?? ''));
    if (v === undefined) continue;
    seenPlace.add(p.name); seenXY.add(xy);
    places.push({ name: p.name, type: p.featureType, lat: +p.latitude.toFixed(4), lon: +p.longitude.toFixed(4), ref: refOf(b, +c, v), text: kjv(b, +c, v) });
  }
}

// The base map: Natural Earth 1:50m land and lakes (public domain), clipped to the Bible lands and the Med.
export const BOX = { west: 12, east: 52, south: 24, north: 43 };
const W = 400, Hgt = Math.round((W * (BOX.north - BOX.south)) / ((BOX.east - BOX.west) * Math.cos(((BOX.north + BOX.south) / 2) * Math.PI / 180)));
const px = ([lon, lat]) => [+((lon - BOX.west) / (BOX.east - BOX.west) * W).toFixed(1), +((BOX.north - lat) / (BOX.north - BOX.south) * Hgt).toFixed(1)];
function clip(ring) { // Sutherland–Hodgman against the box
  const edges = [[(p) => p[0] >= BOX.west, (a, b) => { const t = (BOX.west - a[0]) / (b[0] - a[0]); return [BOX.west, a[1] + t * (b[1] - a[1])]; }],
    [(p) => p[0] <= BOX.east, (a, b) => { const t = (BOX.east - a[0]) / (b[0] - a[0]); return [BOX.east, a[1] + t * (b[1] - a[1])]; }],
    [(p) => p[1] >= BOX.south, (a, b) => { const t = (BOX.south - a[1]) / (b[1] - a[1]); return [a[0] + t * (b[0] - a[0]), BOX.south]; }],
    [(p) => p[1] <= BOX.north, (a, b) => { const t = (BOX.north - a[1]) / (b[1] - a[1]); return [a[0] + t * (b[0] - a[0]), BOX.north]; }]];
  let pts = ring;
  for (const [inside, cut] of edges) {
    const res = [];
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; if (inside(b)) { if (!inside(a)) res.push(cut(a, b)); res.push(b); } else if (inside(a)) res.push(cut(a, b)); }
    pts = res; if (!pts.length) break;
  }
  return pts;
}
function toPath(geo) {
  let d = '';
  for (const f of geo.features) {
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [];
    for (const poly of polys) for (const ring of poly) {
      const c = clip(ring); if (c.length < 3) continue;
      let last = ''; const seg = [];
      for (const p of c) { const q = px(p).join(','); if (q !== last) seg.push(q); last = q; }
      if (seg.length >= 3) d += `M${seg.join('L')}Z`;
    }
  }
  return d;
}
const NE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson';
const land = toPath(await get(`${NE}/ne_50m_land.geojson`, 'ne_50m_land.geojson'));
const lakes = toPath(await get(`${NE}/ne_10m_lakes.geojson`, 'ne_10m_lakes.geojson'));

// ------------------------------------------------------------------ Word Detective ----------
// Seeds: a word in the original language, and chapters to look in. Every occurrence, gloss and definition is the data's.
const WORD_SEEDS = ['H2617', 'H7965', 'H1285', 'H7307', 'H0539', 'H3444', 'G0026', 'G5485', 'G4102', 'G1515', 'G3056', 'G1680', 'G2222', 'G5457'];
const WORD_CHAPTERS = ['GEN 1', 'GEN 6', 'GEN 9', 'GEN 15', 'GEN 17', 'GEN 24', 'EXO 14', 'EXO 15', 'EXO 34', 'NUM 6', 'DEU 7', 'JDG 6', 'RUT 1', 'RUT 2', 'RUT 3',
  '1SA 20', '2SA 7', '2SA 9', '1KI 19', '2CH 20', 'JOB 33', 'PSA 4', 'PSA 13', 'PSA 23', 'PSA 25', 'PSA 33', 'PSA 51', 'PSA 85', 'PSA 89', 'PSA 103', 'PSA 104', 'PSA 107',
  'PSA 118', 'PSA 136', 'PSA 139', 'PRO 3', 'ISA 9', 'ISA 12', 'ISA 26', 'ISA 40', 'ISA 52', 'ISA 54', 'ISA 55', 'ISA 59', 'JER 31', 'LAM 3', 'EZK 37', 'HOS 6',
  'JOL 2', 'MIC 6', 'HAB 2', 'JHN 1', 'JHN 3', 'JHN 6', 'JHN 8', 'JHN 11', 'JHN 14', 'JHN 15', 'JHN 17', 'ACT 2', 'ROM 1', 'ROM 3', 'ROM 5', 'ROM 8', 'ROM 15',
  '1CO 13', '2CO 12', 'GAL 2', 'GAL 5', 'EPH 1', 'EPH 2', 'PHP 4', 'COL 1', '1TH 1', 'HEB 4', 'HEB 6', 'HEB 11', 'JAS 2', '1PE 1', '1JN 1', '1JN 4'];
const hits = Object.fromEntries(WORD_SEEDS.map((s) => [s, []]));
for (const s of WORD_CHAPTERS) {
  const [b, c] = s.split(' ');
  const j = await get(`${API}/api/d/bsb-interlinear/${b}/${c}.json`, `il-${b}-${c}.json`);
  for (const v of j.chapter.content) {
    const words = v.words.filter((w) => w.gloss && w.bsbPos).sort((x, y) => x.bsbPos - y.bsbPos);
    for (const id of WORD_SEEDS) {
      // A gloss of only dots is a word the translation leaves unsaid: it is never an answer.
      const all = words.flatMap((w, k) => (w.strongs === id && /\p{L}/u.test(w.gloss) ? [k] : [])); if (!all.length) continue;
      const [i, ...also] = all; // every place this word stands in the verse, from the interlinear, so any of them is a right answer
      hits[id].push({ ref: refOf(b, +c, v.verse), words: words.map((w) => w.gloss), at: i, ...(also.length ? { also } : {}), original: words[i].text, gloss: words[i].gloss });
    }
  }
}
const words = [];
for (const id of WORD_SEEDS) {
  const lex = await get(`${API}/api/d/stepbible-lexicon/lexicon/${id}.json`, `lex-${id}.json`);
  const sense = lex.entry.senses[0];
  // One verse per chapter, then the most varied English renderings first.
  const byChapter = new Map(); for (const h of hits[id]) { const k = h.ref.replace(/:\d+$/, ''); if (!byChapter.has(k)) byChapter.set(k, h); }
  const picked = [...byChapter.values()].sort((a, b) => a.gloss.localeCompare(b.gloss));
  const seen = new Set(), varied = [];
  for (const h of picked) { const g = h.gloss.toLowerCase(); if (!seen.has(g)) { seen.add(g); varied.push(h); } }
  for (const h of picked) if (varied.length < 6 && !varied.includes(h)) varied.push(h);
  if (varied.length < 4) { console.log('Skipping', id, 'only', varied.length, 'verses'); continue; }
    // A short meaning: the lexicon's first numbered sense, or its one-line definition, else just the gloss.
  const first = sense.definition.match(/^\s*:?\s*1\)\s*([^\n]+)/m)?.[1] ?? (!sense.definition.includes('\n') && sense.definition.length < 80 ? sense.definition : null);
  words.push({ id, language: sense.language, lemma: sense.lemma, translit: sense.transliteration.replace(/\./g, ''), gloss: sense.gloss, meaning: (first ?? sense.gloss).trim(), total: hits[id].length, cases: varied.slice(0, 6) });
}

const dir = path.join(root, 'src/lib/games/data'); fs.mkdirSync(dir, { recursive: true });
const write = (f, obj) => fs.writeFileSync(path.join(dir, f), JSON.stringify(obj) + '\n');
write('connect.json', { source: 'Cross references: OpenBible.info (CC BY 4.0), via the Free Use Bible API. Verse text: KJV (public domain).', cards: out1 });
write('places.json', { source: 'Places: History Globe by Vadym Arnaut (CC BY 4.0), from OpenBible.info Bible Geocoding (CC BY 4.0). Map: Natural Earth (public domain). Verse text: KJV.', box: BOX, width: W, height: Hgt, land, lakes, places });
write('words.json', { source: 'Original words: Berean Standard Bible interlinear (public domain). Definitions: STEPBible brief lexicons, Tyndale House (CC BY 4.0).', words });
console.log(`Connect: ${out1.length} (${out1.filter((c) => c.decoys.length < 3).length} short of decoys). Places: ${places.length}. Words: ${words.length}. Map: ${(land.length / 1024).toFixed(0)} KB land, ${(lakes.length / 1024).toFixed(0)} KB lakes. Place types seen: ${[...types].join(', ')}`);
