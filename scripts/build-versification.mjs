// Verse numbering for every version we carry (BIB-006, BIB-024). Source: TVTMS, STEPBible.org / Tyndale House Cambridge,
// CC BY 4.0, https://github.com/STEPBible/STEPBible-Data. The raw file is not kept here: STEPBible asks that it stays in one place.
// TVTMS lists, for each passage, how each tradition numbers it, with tests that tell which tradition a Bible follows there.
// We run those tests on each version's own text, so nothing is assumed about a version from its name.
// Run: node scripts/build-versification.mjs <cache folder>   (downloads what is missing, writes src/lib/scripture/numbering.json)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2]; if (!dir) throw new Error('Give a cache folder.');
mkdirSync(join(dir, 'full'), { recursive: true });
const IDS = { kjv: 'eng_kjv', bsb: 'BSB', web: 'ENGWEBP', bbe: 'eng_bbe', asv: 'eng_asv', ylt: 'eng_ylt', dra: 'eng_dra', darby: 'eng_dby', lsv: 'eng_lsv', fbv: 'eng_fbv', tsn: 'tsn_bib', gnv: 'eng_gnv', tnt: 'eng_tnt', webu: 'eng_webu', kja: 'eng_kja', wlc: 'hbo_wlc', byz: 'grc_byz', lsg: 'fra_lsg', vbl: 'spa_vbl', blj: 'por_blj', l12: 'deu_l12', swh: 'swh_ulb', sna: 'sna_bib', nya: 'nya_bib', nde: 'nde_bib', vdv: 'arb_vdv', syn: 'rus_syn' };
const TV = 'https://raw.githubusercontent.com/STEPBible/STEPBible-Data/master/Versification/TVTMS%20-%20Translators%20Versification%20Traditions%20with%20Methodology%20for%20Standardisation%20for%20Eng%2BHeb%2BLat%2BGrk%2BOthers%20-%20STEPBible.org%20CC%20BY.txt';
const get = async (url, file) => { const p = join(dir, file); if (!existsSync(p)) { const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} ${url}`); writeFileSync(p, Buffer.from(await r.arrayBuffer())); } return readFileSync(p, 'utf8'); };

const words = (t) => t.split(/[\s\u05be]+/).filter(Boolean).length; // a Hebrew maqaf joins two words
async function load(id) {
  const d = JSON.parse(await get(`https://bible.helloao.org/api/${id}/complete.json`, `full/${id}.json`));
  const out = {};
  for (const b of d.books) out[b.id] = b.chapters.map(({ chapter }) => {
    const vs = {}; let title = false;
    for (const c of chapter.content) {
      if (c.type === 'verse') vs[c.number] = (c.content ?? []).map((x) => (typeof x === 'string' ? x : x.text ?? '')).join(' ').trim();
      else if (c.type === 'hebrew_subtitle' && !Object.keys(vs).length) title = true;
    }
    return { vs, title };
  });
  return out;
}

const refRe = /^([1-4]?[A-Za-z]{2,3})\.(\d+):(Title|\d+)(?:\.\d+)?[a-z]?/;
const parseOne = (s) => { const m = refRe.exec(s.trim()); return m ? { b: m[1].toUpperCase(), c: +m[2], v: m[3] === 'Title' ? 0 : +m[3] } : null; };
/** "Psa.9:1-10:18", "Mal.4:1-3" -> every verse, using the text's own chapter lengths. */
function expand(s, last) {
  const a = parseOne(s); if (!a) return null;
  const tail = s.trim().replace(refRe, '').match(/^-+(?:(\d+):)?(\d+)/);
  if (!tail) return [a];
  const ec = tail[1] ? +tail[1] : a.c, ev = +tail[2], out = [];
  for (let c = a.c; c <= ec; c++) { const from = c === a.c ? a.v : 1, to = c === ec ? ev : last(a.b, c); for (let v = from; v <= to; v++) out.push({ b: a.b, c, v }); }
  return out;
}

/** One TVTMS test on one text: true, false, or null when our texts cannot answer it (subverses, titles we can't see). */
function runTest(t, text) {
  const ch = (r) => text[r.b]?.[r.c - 1];
  let m;
  if ((m = /^(\S+?)\.(\d+):TextBeforeV1=(Exist|NotExist)$/.exec(t))) { const x = text[m[1].toUpperCase()]?.[+m[2] - 1]; return x ? (x.title === (m[3] === 'Exist') ? true : null) : null; }
  if (/:\d+\.\d+/.test(t)) return /=NotExist/.test(t) ? true : null;
  if ((m = /^(\S+)=(Last|Exist|NotExist)$/.exec(t))) {
    const r = parseOne(m[1]); if (!r) return null; const x = ch(r);
    if (m[2] === 'NotExist') return !x?.vs[r.v]; if (!x) return false;
    if (m[2] === 'Exist') return !!x.vs[r.v];
    return Math.max(...Object.keys(x.vs).filter((k) => x.vs[k]).map(Number)) === r.v;
  }
  if ((m = /^(.+?)([<>])(.+)$/.exec(t))) {
    const side = (s) => s.split('+').reduce((n, p) => { const q = /^(.+?)(?:\*(\d+))?$/.exec(p.trim()); const r = parseOne(q[1]); const x = r && ch(r)?.vs[r.v]; return n == null || !x ? null : n + words(x) * (+q[2] || 1); }, 0);
    const a = side(m[1]), b = side(m[3]); return a == null || b == null ? null : m[2] === '<' ? a < b : a > b;
  }
  return null;
}
const tests = (cell) => cell.split('&').map((s) => s.trim().replace(/\s+/g, '')).filter(Boolean);

function sections(tsv) {
  const rows = tsv.slice(tsv.indexOf('#DataStart(Condensed)'), tsv.indexOf('#DataEnd(Condensed)')).split(/\r?\n/).map((l) => l.split('\t').map((c) => c.trim()));
  const out = []; let s = null;
  for (const r of rows) {
    const k = r[0];
    if (k.startsWith('$')) { if (/^\$Section/.test(k)) continue; s = { name: k.slice(1), cols: r.slice(1).filter(Boolean), tests: [], rows: [] }; s.tests = s.cols.map(() => []); out.push(s); continue; }
    if (!s || !k || k.startsWith('#') || k === ',' || k.startsWith("'")) continue;
    if (k === 'BIBLES') { s.cols = r.slice(1).filter(Boolean); s.tests = s.cols.map((c) => (s.named ?? []).filter(([names]) => names.some((n) => n === c.replace(/\*$/, ''))).flatMap(([, t]) => t)); continue; }
    if (/^TEST/.test(k)) { s.cols.forEach((_, i) => { if (r[i + 1]) s.tests[i].push(...tests(r[i + 1])); }); continue; }
    if (/^&/.test(r[1] ?? '')) { (s.named ??= []).push([k.split('+').map((x) => x.trim()), tests(r[1])]); continue; }
    s.rows.push(r);
  }
  return out;
}

// One slip in the table: its Latin column for Psalm 19 says 18:15 must not exist, then maps 19:14 to it.
const tsv = (await get(TV, 'tvtms.txt')).replace('Psa.18:15=NotExist', 'Psa.18:15=Exist');
const secs = sections(tsv);
const std = await load('eng_kja'); // KJV with its extra books: the reference numbering
const kjv = await load('eng_kjv'); Object.assign(std, kjv);
const lastIn = (text) => (b, c) => Math.max(0, ...Object.keys(text[b]?.[c - 1]?.vs ?? {}).map(Number));
const key = (r) => `${r.b} ${r.c}:${r.v}`;

const NT = new Set('MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV'.split(' '));
const doubt = new Set(); // verses some manuscripts lack (TVTMS "TextMayBeMissing"), for explaining gaps
const result = {}; const log = [];
for (const [ver, id] of Object.entries(IDS)) {
  const text = await load(id); const map = new Map();
  for (const s of secs) {
    const b = (s.name.match(/^[1-4]?[A-Za-z]{2,3}/) ?? [''])[0].toUpperCase();
    if (!text[b]) continue;
    // A column fits when no test on it fails; the one with most tests positively true wins, first column on a tie.
    let best = -1, score = -1;
    s.tests.forEach((ts, i) => { const r = ts.map((t) => runTest(t, text)); if (!ts.length || r.includes(false)) return; const n = r.filter(Boolean).length / r.length; if (n > score) { score = n; best = i; } });
    if (best < 0) { log.push(`${ver} no column fits ${s.name}`); continue; }
    for (const r of s.rows) {
      const from = expand(r[1] ?? '', lastIn(std)); const cell = r[best + 1] ?? '';
      if (!from) continue;
      if (/TextMayBeMissing/.test(r[0])) { from.forEach((f) => doubt.add(key(f))); continue; }
      const absent = /^Absent(?:\s*\[=?\s*([^\]]+)\])?/.exec(cell);
      const to = expand(absent ? absent[1] ?? '' : cell, lastIn(text));
      if (!to) continue;
      if (from.length === to.length) from.forEach((f, i) => map.set(key(f), [to[i]]));
      else if (from.length === 1) map.set(key(from[0]), to);
      else if (to.length === 1) from.forEach((f) => map.set(key(f), to));
      else log.push(`${ver} ${s.name}: ${r[1]} has ${from.length}, ${cell} has ${to.length}`);
    }
  }
  // Two places where the table does not fit any text we carry, found with the word check below.
  map.delete('MRK 16:8'); // it points at the shorter ending of Mark, which none of our versions number as verse 9
  if (!text.ROM?.[15]?.vs[25] && text.ROM?.[13]?.vs[26]) { map.delete('ROM 14:23'); for (const v of [25, 26, 27]) map.set(`ROM 16:${v}`, [{ b: 'ROM', c: 14, v: v - 1 }]); } // WEB prints the closing blessing after 14:23
  result[ver] = { text, map };
}

/** Word overlap between two verses, 0 to 1: the check that a mapping lines up the same words. */
const bag = (t) => new Set(t.toLowerCase().replace(/[^a-z ]+/g, ' ').split(/\s+/).filter((w) => w.length > 3));
const sim = (a, b) => { const x = bag(a), y = bag(b); if (!x.size || !y.size) return null; let n = 0; for (const w of x) if (y.has(w)) n++; return n / Math.min(x.size, y.size); };
const english = ['bsb', 'web', 'bbe', 'asv', 'ylt', 'dra', 'darby', 'lsv', 'fbv', 'webu', 'kja'];
const at = (text, r) => text[r.b]?.[r.c - 1]?.vs[r.v] ?? '';
// The guard. English texts: a mapping the words themselves contradict is dropped. Other languages can't be compared that
// way, so they drop the few places where the tests even renumber the KJV, which is the numbering everything maps to.
const selfDoubt = new Set([...result.kjv.map].filter(([k, to]) => to.length !== 1 || key(to[0]) !== k).map(([k]) => k));
for (const [ver, { text, map }] of Object.entries(result)) {
  let better = 0, dropped = 0; const left = [];
  for (const [k, to] of [...map]) {
    if (to.length === 1 && key(to[0]) === k) continue;
    if (!english.includes(ver)) { if (selfDoubt.has(k)) { map.delete(k); dropped++; } continue; }
    const [, b, c, v] = /^(\S+) (\d+):(\d+)$/.exec(k); const from = std[b]?.[c - 1]?.vs[v]; if (!from) continue;
    const mapped = sim(from, to.map((r) => at(text, r)).join(' ')) ?? 0, plain = sim(from, at(text, { b, c: +c, v: +v })) ?? 0;
    if (plain > mapped + 0.1) { map.delete(k); dropped++; } else if (mapped > plain + 0.1) better++;
  }
  // What is still out of line: a verse whose neighbour matches far better than the verse we show.
  if (english.includes(ver)) for (const b of Object.keys(kjv)) kjv[b].forEach((ch, ci) => { for (const [v, t] of Object.entries(ch.vs)) {
    const r = { b, c: ci + 1, v: +v }; const to = map.get(key(r)) ?? [r]; const now = sim(t, to.map((x) => at(text, x)).join(' ')) ?? 0; if (now > 0.2 || !text[b]) continue;
    const near = Math.max(...[-1, 1].map((d) => sim(t, at(text, { ...to[0], v: to[0].v + d })) ?? 0)); if (near > 0.6) left.push(key(r)); } });
  if (map.size) console.log(ver, 'better', better, 'dropped', dropped, 'still out', left.length, left.slice(0, 14).join(', '));
}

// Only differences are written, as runs: [book, chapter, first, last, their chapter, their first verse], or for a verse
// that is split or joined: [book, chapter, verse, [[chapter, verse], ...]]. Titles (verse 0) are left out.
const out = { source: 'TVTMS, STEPBible.org (Tyndale House, Cambridge), CC BY 4.0. Changed: reduced to the differences for each version Gabr carries.', doubt: [...doubt].filter((k) => NT.has(k.slice(0, 3)) && !k.endsWith(':0')).sort(), versions: {} };
for (const [ver, { text, map }] of Object.entries(result)) {
  const runs = [];
  for (const [k, to] of map) {
    const [, b, c, v] = /^(\S+) (\d+):(\d+)$/.exec(k); if (+v === 0) continue;
    const real = to.filter((r) => r.b === b && r.v > 0 && text[b]?.[r.c - 1]?.vs[r.v]);
    if (!real.length || (real.length === 1 && real[0].c === +c && real[0].v === +v)) continue;
    const l = runs[runs.length - 1];
    if (real.length > 1) runs.push([b, +c, +v, real.map((r) => [r.c, r.v])]);
    else if (l && l.length === 6 && l[0] === b && l[1] === +c && l[3] === +v - 1 && l[4] === real[0].c && l[5] + (l[3] - l[2]) === real[0].v - 1) l[3] = +v;
    else runs.push([b, +c, +v, +v, real[0].c, real[0].v]);
  }
  if (runs.length) out.versions[ver] = runs;
}
writeFileSync('src/lib/scripture/numbering.json', JSON.stringify(out));
console.log('runs', Object.fromEntries(Object.entries(out.versions).map(([k, r]) => [k, r.length])), 'doubt', out.doubt.length);
if (process.argv.includes('--log')) console.log(log.join('\n'));
