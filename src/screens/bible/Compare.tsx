// Compare (BIB-020 to BIB-024): one verse in every version, or a whole chapter in several, lined up by the words
// themselves through the numbering table, never by verse number alone.
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowUpDown, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, GripVertical } from 'lucide-react';
import { VERSIONS, getChapter, refLabel, type Verse, type VersionId } from '../../lib/bible';
import { cellFor, chaptersBeside, leftOut, type Cell } from '../../lib/scripture/align';
import { byLanguage, hasBook, info, langTag, short, versionName } from '../../lib/scripture/catalog';
import { DOUBT, gapReason, NUMBERING_SOURCE, renumbers, toStandard } from '../../lib/scripture/numbering';
import { usePersist } from '../../lib/store';
import { tap } from '../../ui/kit';
import { VerseText, type VerseLook } from './Text';

type Loaded = Record<string, Verse[] | 'err'>;
type Side = Cell | 'loading' | 'err';
/** The other versions' words for each verse of the chapter being read. */
export function useBeside(version: VersionId, others: VersionId[], book: string, chapter: number, main: Verse[] | undefined) {
  const [got, setGot] = useState<Loaded>({}); const nums = (main ?? []).map((v) => v.verse);
  const want = main ? others.flatMap((v) => chaptersBeside(version, v, book, chapter, nums).map((c) => [v, c] as const)) : []; const list = want.map(([v, c]) => `${v}:${book}:${c}`).join();
  useEffect(() => {
    let live = true;
    for (const [v, c] of want) getChapter(book, c, v).then((vs) => vs, () => 'err' as const).then((x) => { if (live) setGot((g) => ({ ...g, [`${v}:${book}:${c}`]: x })); });
    return () => { live = false; };
  }, [list]);
  return (v: VersionId, verse: number): Side => {
    const need = chaptersBeside(version, v, book, chapter, [verse]).map((c) => got[`${v}:${book}:${c}`]);
    if (need.includes('err')) return 'err'; if (need.includes(undefined as never)) return 'loading';
    return cellFor(version, v, { book, chapter, verse }, (c) => { const x = got[`${v}:${book}:${c}`]; return Array.isArray(x) ? x : undefined; });
  };
}
const Beside = ({ v, side, stacked }: { v: VersionId; side: Side; stacked?: boolean }) => <p className="v-alt" dir={info(v).dir}>
  {stacked ? <span className="vlab">{short(v)}</span> : <span className="sr-only">{short(v)}: </span>}
  {side === 'loading' ? 'Loading…' : side === 'err' ? <em>Didn’t load. Check your connection.</em> : 'gap' in side ? <em className="gap">{side.gap}</em>
    : <>{side.at && <span className="moved" title={`Numbered ${side.at} in ${short(v)}`}><span className="sr-only">numbered </span>{side.at}</span>}<span lang={langTag(v)}>{side.text}</span></>}
</p>;

type Props = { version: VersionId; others: VersionId[]; book: string; chapter: number; main: Verse[]; layout: 'stack' | 'cols'; look: (n: number) => VerseLook; onOpen: (n: number, text: string) => void };
export function ChapterCompare({ version, others, book, chapter, main, layout, look, onOpen }: Props) {
  const beside = useBeside(version, others, book, chapter, main);
  // A verse this version leaves out still gets its row, so the others can show it (BIB-024).
  const gaps = renumbers(version, { book, chapter, verse: 1 }) ? [] : leftOut(version, book, chapter, main.map((v) => v.verse), DOUBT);
  const rows = [...main.map((v) => ({ n: v.verse, text: v.text as string | null })), ...gaps.map((n) => ({ n, text: null }))].sort((a, b) => a.n - b.n);
  const base = (n: number, text: string | null, lab: boolean) => (text === null
    ? <p className="v-alt"><sup aria-hidden="true">{n}</sup>{lab && <span className="vlab">{short(version)}</span>}<em className="gap">{gapReason(version, { book, chapter, verse: n }, short(version))}</em></p>
    : <VerseText version={version} id={`v${n}`} n={n} segs={[{ t: text }]} book="" label={short(version)} look={look(n)} onOpen={() => onOpen(n, text)} extra={lab ? <span className="vlab" aria-hidden="true">{short(version)}</span> : undefined} />);
  if (layout === 'stack') return <ol className="stacked verses verse">{rows.map(({ n, text }) => <li key={n} className="v-stack">{base(n, text, true)}{others.map((v) => <Beside key={v} v={v} side={beside(v, n)} stacked />)}</li>)}</ol>;
  // A scroll area keyboard users must be able to reach to scroll sideways (WCAG 2.1.1; axe scrollable-region-focusable).
  // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
  return <div className="cmp-scroll" role="region" tabIndex={0} aria-label={`${others.length + 1} versions, chapter by chapter. Scroll sideways to see them all.`}>
    <div className="cmp-grid" style={{ ['--cols' as string]: others.length + 1 }}>
      <div className="cmp-row cmp-head" aria-hidden="true">{[version, ...others].map((v) => <h3 key={v} title={versionName(v)[2]}>{short(v)}</h3>)}</div>
      <ol className="verses verse">{rows.map(({ n, text }) => <li key={n} className="cmp-row">{base(n, text, false)}{others.map((v) => <Beside key={v} v={v} side={beside(v, n)} />)}</li>)}</ol>
    </div>
  </div>;
}

/** Shown until the reader chooses: the English versions and Setswana. The rest are one tick away, so opening Verse Compare
 *  doesn't fetch every language at once. */
const FIRST = new Set<string>(['kjv', 'bsb', 'web', 'bbe', 'asv', 'ylt', 'dra', 'darby', 'lsv', 'fbv', 'tsn'].map((v) => short(v as VersionId)));
const language = (v: VersionId) => byLanguage().find(([, l]) => l.includes(v))?.[0] ?? '';
/** The reader's own order, with a heading each time the language changes. */
const runs = (vs: VersionId[]) => vs.reduce<[string, VersionId[]][]>((out, v) => { const l = language(v), last = out[out.length - 1]; if (last?.[0] === l) last[1].push(v); else out.push([l, [v]]); return out; }, []);
const idOf = (s: string) => VERSIONS.find(([, x]) => x === s)?.[0];

export function VerseCompare({ version, book, chapter, verse, canPrev, canNext, onStep, onBack, onRead, children }: { version: VersionId; book: string; chapter: number; verse: number; canPrev: boolean; canNext: boolean; onStep: (d: 1 | -1) => void; onBack: () => void; onRead: (v: VersionId) => void; children?: ReactNode }) {
  // Short codes, first is shown first. Versions never placed go at the end.
  const [order, setOrder] = usePersist<string[]>('verse-compare-order', []);
  const [hidden, setHidden] = usePersist<string[]>('verse-compare-hidden', []);
  const [added, setAdded] = usePersist<string[]>('verse-compare-added', []);
  const [edit, setEdit] = useState(false), [every, setEvery] = useState(false);
  const std = toStandard(version, { book, chapter, verse })[0];
  const at = (s: string) => { const i = order.indexOf(s); return i < 0 ? 999 + VERSIONS.findIndex(([, x]) => x === s) : i; };
  const all = VERSIONS.filter(([v]) => hasBook(v, book)).map(([, s]) => s as string).sort((a, b) => at(a) - at(b));
  const off = all.filter((s) => hidden.includes(s) || (!FIRST.has(s) && !added.includes(s)));
  const rest = all.filter((s) => off.includes(s) && !hidden.includes(s));
  const seen = [...all.filter((s) => !off.includes(s)), ...(every ? rest : [])].map((s) => idOf(s)!);
  const [cells, setCells] = useState<Record<string, Side>>({});
  useEffect(() => {
    let live = true; setCells({}); const spot = { book, chapter, verse };
    for (const v of seen) Promise.all(chaptersBeside(version, v, book, chapter, [verse]).map(async (c) => [c, await getChapter(book, c, v)] as const))
      .then((l): Side => cellFor(version, v, spot, (c) => l.find(([n]) => n === c)?.[1]), (): Side => 'err').then((x) => { if (live) setCells((o) => ({ ...o, [v]: x })); });
    return () => { live = false; };
  }, [version, book, chapter, verse, seen.join()]);
  const setOff = (s: string, hide: boolean) => { setHidden((h) => (hide ? [...h.filter((x) => x !== s), s] : h.filter((x) => x !== s))); if (!FIRST.has(s)) setAdded((a) => (hide ? a.filter((x) => x !== s) : [...a.filter((x) => x !== s), s])); };
  return <div className="cmp-list">
    <div className="cmp-nav">
      <button className="pace" onClick={onBack}><ChevronLeft size={16} aria-hidden="true" /> Back</button><span className="grow" />
      <button className="icon-btn" aria-label="Previous verse in every version" disabled={!canPrev} onClick={() => onStep(-1)}><ChevronLeft size={20} /></button>
      <button className="icon-btn" aria-label="Next verse in every version" disabled={!canNext} onClick={() => onStep(1)}><ChevronRight size={20} /></button>
    </div>
    {edit ? <CompareOrder versions={all} hidden={off} onOrder={setOrder} onHide={setOff} onDone={() => setEdit(false)} /> : <>
      <h3 id="vp-versions" tabIndex={-1}>Every version</h3>
      {runs(seen).map(([lang, vs]) => <Fragment key={vs[0]}>{(lang !== 'English' || seen.some((v) => language(v) !== 'English')) && <h4>{lang}</h4>}<ul aria-busy={vs.some((v) => !cells[v])}>{vs.map((v) => { const c = cells[v]; return <li key={v}><button className="ver-open" aria-label={`Read this chapter in ${versionName(v)[2]}`} onClick={() => { tap(); onRead(v); }}><b>{short(v)}</b> {versionName(v)[2]}</button><span dir={info(v).dir}>
        {!c || c === 'loading' ? 'Loading…' : c === 'err' ? <em>Didn’t load. Check your connection.</em> : 'gap' in c ? <em className="gap">{c.gap}</em> : <>{c.at && <span className="moved"><span className="sr-only">numbered </span>{c.at}</span>}<span lang={langTag(v)}>{c.text}</span></>}</span></li>; })}</ul></Fragment>)}
      {!every && rest.length > 0 && <button className="pace" onClick={() => { tap(); setEvery(true); }}>Show {rest.length} more, in other languages too</button>}
      <button className="pace cmp-edit" onClick={() => { tap(); setEdit(true); }}><ArrowUpDown size={16} aria-hidden="true" /> Choose and order versions</button>
      {(std.chapter !== chapter || std.verse !== verse) && <p className="set-hint">Most Bibles call this {refLabel(std)}.</p>}
      <p className="set-hint">A small number beside a verse is what that version calls it. {NUMBERING_SOURCE}.</p>
      {children}
    </>}
  </div>;
}

/** Choose and reorder Verse Compare (BIB-020). Three ways in: drag the grip, tap the arrows, or (with a screen reader or
 * voice control) say the button names, which are all spoken ("Move NIV earlier"). */
function CompareOrder({ versions, hidden, onOrder, onHide, onDone }: { versions: string[]; hidden: string[]; onOrder: (o: string[]) => void; onHide: (v: string, hide: boolean) => void; onDone: () => void }) {
  const [list, setList] = useState(versions);
  const [dragging, setDragging] = useState<string | null>(null);
  const [said, setSaid] = useState('');
  const ref = useRef<HTMLOListElement>(null);
  const commit = (next: string[]) => { setList(next); onOrder(next); };
  const move = (v: string, d: number) => { const i = list.indexOf(v), j = i + d; if (j < 0 || j >= list.length) return; tap(); const n = [...list]; [n[i], n[j]] = [n[j], n[i]]; commit(n); setSaid(`${v} moved to ${j + 1} of ${n.length}.`); };
  const onDrag = (e: React.PointerEvent) => {
    if (!dragging || !ref.current) return;
    const rows = [...ref.current.children] as HTMLElement[];
    const to = rows.findIndex((r) => { const b = r.getBoundingClientRect(); return e.clientY < b.top + b.height / 2; });
    const j = to < 0 ? rows.length - 1 : to, i = list.indexOf(dragging);
    if (j !== i) { const n = list.filter((x) => x !== dragging); n.splice(j, 0, dragging); setList(n); }
  };
  const drop = () => { if (dragging) { commit(list); setSaid(`${dragging} moved to ${list.indexOf(dragging) + 1} of ${list.length}.`); } setDragging(null); };
  return <div className="cmp-order">
    <p className="set-hint">Tick a version to show it. Drag the grip, or use the arrows, to change the order.</p>
    <ol ref={ref} onPointerMove={onDrag} onPointerUp={drop} onPointerCancel={drop}>{list.map((v, i) => <li key={v} className={dragging === v ? 'dragging' : undefined}>
      <span className="grip" aria-hidden="true" onPointerDown={(e) => { e.preventDefault(); (e.currentTarget.parentElement?.parentElement as HTMLElement | null)?.setPointerCapture?.(e.pointerId); tap(); setDragging(v); }}><GripVertical size={20} /></span>
      <label title={versionName(idOf(v)!)[2]}><input type="checkbox" checked={!hidden.includes(v)} onChange={(e) => { tap(); onHide(v, !e.target.checked); }} />{v}</label>
      <button className="icon-btn" aria-label={`Move ${v} earlier`} disabled={i === 0} onClick={() => move(v, -1)}><ChevronUp size={18} /></button>
      <button className="icon-btn" aria-label={`Move ${v} later`} disabled={i === list.length - 1} onClick={() => move(v, 1)}><ChevronDown size={18} /></button>
    </li>)}</ol>
    <p className="sr-only" role="status">{said}</p>
    <button className="btn-sunset" onClick={() => { tap(); onDone(); }}>Done</button>
  </div>;
}
