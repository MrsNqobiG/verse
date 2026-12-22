import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BadgeCheck, Columns2, Languages, Network, Quote, Route, Waypoints, type LucideIcon } from 'lucide-react';
import { BOOKS, getChapter, usfm } from '../lib/bible';
import {
  CONCORDANCE_SOURCE, CROSSREF_SOURCE, INTERLINEAR_SOURCE, LEXICON_SOURCE, connections, definitionParagraphs, interlinear, isRtl, langName, langTag,
  lexicon, linkLabel, linkRefs, occurrences, strength, type Entry, type Link, type Occurrences, type Word,
} from '../lib/study/original';
import { KIND_LABEL, LINK_LABEL, NOTES_SOURCE, chapterNotes, linkKind, type LinkKind, type Note, type NoteKind } from '../lib/study/notes';
import { Seg, Sheet, tap } from '../ui/kit';

type Load<T> = T | null | 'err';
const OFFLINE = 'This needs a connection the first time. Once it has loaded, it works offline.';

/** Language lens, word by word (STU-014, STU-042): the verse in Hebrew, Aramaic or Greek, each word tappable. */
export function WordsLens({ book, chapter, verse }: { book: string; chapter: number; verse: number }) {
  const [words, setWords] = useState<Load<Record<number, Word[]>>>(null);
  const [open, setOpen] = useState<Word | null>(null);
  useEffect(() => { let live = true; setWords(null); interlinear(book, chapter).then((w) => live && setWords(w)).catch(() => live && setWords('err')); return () => { live = false; }; }, [book, chapter]);
  if (words === null) return <p className="lens-empty" role="status">Fetching the original words…</p>;
  if (words === 'err') return <p className="lens-empty">{OFFLINE}</p>;
  const list = words[verse] ?? [];
  if (!list.length) return <p className="lens-empty">There's no word-by-word text for verse {verse}. Some verses are numbered differently in Hebrew; try the verse either side.</p>;
  const lang = list[0].language;
  return <>
    <p className="row-sub">Verse {verse} in {langName(lang)}{isRtl(lang) ? ', read right to left' : ''}. Tap a word to see what it means.</p>
    <ol className="iwords" dir={isRtl(lang) ? 'rtl' : 'ltr'} aria-label={`Verse ${verse}, word by word`}>
      {list.map((w) => <li key={w.pos}><button onClick={() => { tap(); setOpen(w); }} aria-label={`${w.translit}, ${w.gloss || 'no English word'}. Open the definition`}>
        <span className="orig" lang={langTag(w.language)} aria-hidden="true">{w.text}</span>
        <span className="tr" aria-hidden="true">{w.translit}</span>
        <span className="gl" aria-hidden="true">{w.gloss || '·'}</span>
      </button></li>)}
    </ol>
    <p className="srcs">{INTERLINEAR_SOURCE} {LEXICON_SOURCE}</p>
    <WordSheet word={open} onClose={() => setOpen(null)} />
  </>;
}

function WordSheet({ word, onClose }: { word: Word | null; onClose: () => void }) {
  const go = useNavigate();
  const [entry, setEntry] = useState<Load<Entry>>(null);
  useEffect(() => {
    if (!word) return; let live = true; setEntry(null);
    lexicon(word.strongs).then((e) => live && setEntry(e ?? 'err')).catch(() => live && setEntry('err'));
    return () => { live = false; };
  }, [word]);
  return <Sheet open={!!word} onClose={onClose} title={word ? word.translit : ''} icon={Languages} tall>
    {word && <div className="stack word-card">
      <p className="lemma" lang={langTag(word.language)} dir={isRtl(word.language) ? 'rtl' : 'ltr'}>{entry && entry !== 'err' ? entry.lemma : word.text}</p>
      <dl className="word-facts">
        <div><dt>Here it's</dt><dd>{word.text} <span lang="en">({word.translit})</span></dd></div>
        <div><dt>In this verse</dt><dd>{word.gloss || 'No English word: it shapes the sentence'}</dd></div>
        {word.parsingFull && <div><dt>Grammar</dt><dd>{word.parsingFull}</dd></div>}
        <div><dt>Language</dt><dd>{langName(word.language)}{word.strongs && <> · Strong's {word.strongs}</>}</dd></div>
      </dl>
      {entry === null ? <p className="hint" role="status">Looking it up…</p>
        : entry === 'err' ? <p className="hint">{word.strongs ? OFFLINE : 'This word has no dictionary entry.'}</p>
        : <section aria-label="Dictionary entry" className="definition">
          <h3>{entry.lemma} <span className="row-sub">{entry.translit} · usually "{entry.gloss}"</span></h3>
          {definitionParagraphs(entry.definition).map((line, i) => <p key={i} lang={/^[Ͱ-Ͽἀ-῿֐-׿]/.test(line) ? undefined : 'en'}>
            {linkRefs(line).map((p, j) => typeof p === 'string' ? <span key={j}>{p}</span>
              : <button key={j} className="link" onClick={() => { onClose(); go(`/bible?ref=${encodeURIComponent(p.ref)}`); }} aria-label={`Open ${p.ref}`}>{p.label}</button>)}
          </p>)}
        </section>}
      {word.strongs && <WordOccurrences strongs={word.strongs} onOpen={(ref) => { onClose(); go(`/bible?ref=${encodeURIComponent(ref)}`); }} />}
      <p className="srcs">{LEXICON_SOURCE} {CONCORDANCE_SOURCE}</p>
    </div>}
  </Sheet>;
}

/** Every place the word is used (STU-014): how often, how it is translated, where it clusters, and each verse in context. */
function WordOccurrences({ strongs, onOpen }: { strongs: string; onOpen: (ref: string) => void }) {
  const [occ, setOcc] = useState<Load<Occurrences>>(null);
  const [shown, setShown] = useState(10);
  useEffect(() => { let live = true; setOcc(null); setShown(10); occurrences(strongs).then((o) => live && setOcc(o ?? 'err')).catch(() => live && setOcc('err')); return () => { live = false; }; }, [strongs]);
  const byBook = useMemo(() => {
    if (!occ || occ === 'err') return [];
    const m = new Map<string, number>(); for (const v of occ.verses) m.set(v.book, (m.get(v.book) ?? 0) + 1);
    return [...m].sort((a, b) => b[1] - a[1]);
  }, [occ]);
  if (occ === null) return <p className="hint" role="status">Counting every place it's used…</p>;
  if (occ === 'err') return null;
  const top = byBook.slice(0, 5), max = top[0]?.[1] ?? 1;
  return <section className="occ" aria-labelledby="occ-h">
    <h3 id="occ-h">Every place it's used</h3>
    <p>{occ.count} {occ.count === 1 ? 'time' : 'times'} in {occ.verses.length} {occ.verses.length === 1 ? 'verse' : 'verses'}{byBook.length > 1 ? `, most often in ${top[0][0]}` : ''}.</p>
    {occ.renderings.length > 0 && <p className="row-sub">Translated as {occ.renderings.map(([g, n]) => `“${g}” ${n}`).join(', ')}.</p>}
    {byBook.length > 1 && <ul className="occ-bars" aria-label="Verses by book, most first">
      {top.map(([b, n]) => <li key={b}><span className="occ-book">{b}</span><span className="occ-bar" style={{ width: `${Math.max(6, (n / max) * 100)}%` }} aria-hidden="true" /><span className="occ-n">{n}</span></li>)}
      {byBook.length > 5 && <li className="row-sub">and {byBook.length - 5} more {byBook.length - 5 === 1 ? 'book' : 'books'}</li>}
    </ul>}
    <ol className="occ-list">{occ.verses.slice(0, shown).map((v) => <OccRow key={`${v.book}${v.chapter}:${v.verse}`} v={v} onOpen={onOpen} />)}</ol>
    {shown < occ.verses.length && <button className="btn" onClick={() => { tap(); setShown(shown + 10); }}>Show {Math.min(10, occ.verses.length - shown)} more</button>}
  </section>;
}

function OccRow({ v, onOpen }: { v: { book: string; chapter: number; verse: number }; onOpen: (ref: string) => void }) {
  const [text, setText] = useState<string | null>(null);
  useEffect(() => { let live = true; getChapter(v.book, v.chapter).then((vs) => live && setText(vs.find((x) => x.verse === v.verse)?.text ?? '')).catch(() => live && setText('')); return () => { live = false; }; }, [v]);
  const ref = linkLabel(v);
  return <li><button className="link-row" onClick={() => { tap(); onOpen(`${v.book} ${v.chapter}:${v.verse}`); }} aria-label={`${ref}. ${text ?? ''} Open in the Bible`}>
    <span className="link-head" aria-hidden="true"><b>{ref}</b></span>
    <span className="link-text" aria-hidden="true">{text === null ? 'Loading…' : text || 'Open to read it.'}</span>
  </button></li>;
}

const NOTE_ORDER: NoteKind[] = ['manuscript', 'translation', 'quote', 'note'];
/** Manuscripts and translation (STU-042): the translators' own footnotes for this verse, sorted, and where else the chapter has manuscript notes. */
export function VerseNotes({ book, chapter, verse, onVerse }: { book: string; chapter: number; verse: number; onVerse: (v: number) => void }) {
  const go = useNavigate();
  const [notes, setNotes] = useState<Load<Record<number, Note[]>>>(null);
  useEffect(() => { let live = true; setNotes(null); chapterNotes(book, chapter).then((n) => live && setNotes(n)).catch(() => live && setNotes('err')); return () => { live = false; }; }, [book, chapter]);
  if (notes === null || notes === 'err') return null;
  const here = notes[verse] ?? [];
  const mssElsewhere = Object.entries(notes).filter(([v, ns]) => +v !== verse && ns.some((n) => n.kind === 'manuscript')).map(([v]) => +v);
  return <section className="vnotes" aria-labelledby="vnotes-h">
    <div className="head"><h2 id="vnotes-h">Manuscripts and translation</h2><span className="badge-src">Sourced</span></div>
    {here.length === 0 ? <p className="lens-empty">The translators left no notes on verse {verse}.</p>
      : <ul className="vnote-list">{NOTE_ORDER.flatMap((k) => here.filter((n) => n.kind === k)).map((n, i) => <li key={i}>
        <span className={`chip2 vkind ${n.kind}`}>{KIND_LABEL[n.kind]}</span>
        <span>{n.text}</span>
        {n.cites.length > 0 && <span className="vcites">{n.cites.map((c) => { const r = `${c.book} ${c.chapter}:${c.verse}`; return <button key={r} className="link" onClick={() => go(`/bible?ref=${encodeURIComponent(r)}`)} aria-label={`Open ${linkLabel(c)}`}>{linkLabel(c)}</button>; })}</span>}
      </li>)}</ul>}
    {mssElsewhere.length > 0 && <p className="row-sub">Manuscript notes elsewhere in this chapter: {mssElsewhere.map((v, i) => <span key={v}>{i ? ', ' : ''}<button className="link" onClick={() => { tap(); onVerse(v); }} aria-label={`Study verse ${v}`}>verse {v}</button></span>)}.</p>}
    <p className="srcs">{NOTES_SOURCE}</p>
  </section>;
}

const KIND_ICON: Record<LinkKind, LucideIcon> = { fulfilment: BadgeCheck, quote: Quote, parallel: Columns2, theme: Waypoints };
const KIND_ORDER: LinkKind[] = ['fulfilment', 'quote', 'parallel', 'theme'];
const isNT = (b: string) => BOOKS.findIndex(([x]) => x === b) >= 39;
const keyOf = (l: Link) => linkLabel(l);
/** Two verses of text: the quoting verse and the one before it, where "to fulfil what was spoken" usually sits. */
const saysAt = async (book: string, chapter: number, verse: number) => {
  const vs = await getChapter(book, chapter, 'bsb').catch(() => []);
  return vs.filter((v) => v.verse === verse || v.verse === verse - 1).map((v) => v.text).join(' ');
};

/** Label each link from the footnotes on both ends (STU-045). Only Old-New Testament pairs can be quotations. */
function useLinkKinds(book: string, chapter: number, verse: number, list: Link[]) {
  const [kinds, setKinds] = useState<Map<string, LinkKind>>(new Map());
  useEffect(() => {
    let live = true; setKinds(new Map());
    (async () => {
      const here = (await chapterNotes(book, chapter).catch(() => ({} as Record<number, Note[]>)))[verse] ?? [];
      const from = { book, chapter, verse };
      const out = new Map<string, LinkKind>();
      await Promise.all(list.slice(0, 24).map(async (l) => {
        let notes = here, says = '';
        if (isNT(book) !== isNT(l.book)) {
          notes = here.concat((await chapterNotes(l.book, l.chapter).catch(() => ({} as Record<number, Note[]>)))[l.verse] ?? []);
          const nt = isNT(book) ? from : l;
          says = await saysAt(nt.book, nt.chapter, nt.verse);
        }
        out.set(keyOf(l), linkKind(from, l, notes, says));
      }));
      if (live) setKinds(out);
    })();
    return () => { live = false; };
  }, [book, chapter, verse, list]);
  return kinds;
}

/** Connections (STU-045): where else the Bible says this, as a web or a list, strongest links first. */
export function ConnectionsLens({ book, chapter, verse, onThread }: { onThread?: (links: Link[]) => void; book: string; chapter: number; verse: number }) {
  const go = useNavigate();
  const [links, setLinks] = useState<Load<Record<number, Link[]>>>(null);
  const [all, setAll] = useState(false);
  const [view, setView] = useState<'web' | 'list'>('web');
  const [only, setOnly] = useState<LinkKind | null>(null);
  useEffect(() => { let live = true; setLinks(null); setAll(false); connections(book, chapter).then((l) => live && setLinks(l)).catch(() => live && setLinks('err')); return () => { live = false; }; }, [book, chapter]);
  useEffect(() => { setAll(false); setOnly(null); }, [verse]);
  const list = useMemo(() => (links && links !== 'err' ? links[verse] ?? [] : []), [links, verse]);
  const kinds = useLinkKinds(book, chapter, verse, list);
  if (links === null) return <p className="lens-empty" role="status">Finding connections…</p>;
  if (links === 'err') return <p className="lens-empty">{OFFLINE}</p>;
  if (!list.length) return <p className="lens-empty">No one has linked verse {verse} to anything else yet. Try the verse either side.</p>;
  const counts = KIND_ORDER.map((k) => [k, list.filter((l) => kinds.get(keyOf(l)) === k).length] as const).filter(([, n]) => n > 0);
  const filtered = only ? list.filter((l) => kinds.get(keyOf(l)) === only) : list;
  const shown = view === 'web' ? filtered.slice(0, 8) : all ? filtered : filtered.slice(0, 6);
  const open = (l: Link) => { tap(); go(`/bible?ref=${encodeURIComponent(`${l.book} ${l.chapter}:${l.verse}`)}`); };
  return <>
    <p className="row-sub">Verse {verse} connects to {list.length} other {list.length === 1 ? 'passage' : 'passages'}. Read them before deciding what they have in common.</p>
    <Seg label="Show connections as" value={view} onChange={setView} options={[{ id: 'web', label: 'Web' }, { id: 'list', label: 'List' }]} />
    {counts.length > 0 && <div className="kind-chips" role="group" aria-label="Show only one kind of connection">
      {counts.map(([k, n]) => { const Ico = KIND_ICON[k]; return <button key={k} className="chip2" aria-pressed={only === k} onClick={() => { tap(); setOnly(only === k ? null : k); }}><Ico size={14} aria-hidden="true" />{LINK_LABEL[k]} {n}</button>; })}
    </div>}
    {view === 'web' ? <LinkWeb center={`${book === 'Psalms' ? 'Psalm' : book} ${chapter}:${verse}`} links={shown} kinds={kinds} onOpen={open} />
      : <ul className="links-list">{shown.map((l) => <LinkRow key={keyOf(l)} l={l} kind={kinds.get(keyOf(l))} />)}</ul>}
    {filtered.length > shown.length && !(all && view === 'list') && <button className="btn" onClick={() => { tap(); setView('list'); setAll(true); }}><Network size={16} />Show all {filtered.length}</button>}
    {onThread && <button className="btn" onClick={() => onThread(filtered.slice(0, 7))}><Route size={16} aria-hidden="true" />Follow this thread as a plan</button>}
    <p className="srcs">{CROSSREF_SOURCE} Labels: {NOTES_SOURCE.replace('Notes: ', '')}</p>
  </>;
}

const shortRef = (l: Link) => { const c = usfm(l.book); return `${c[0]}${/\d/.test(c[0]) ? ' ' + c[1] + c.slice(2).toLowerCase() : c.slice(1).toLowerCase()} ${l.chapter}:${l.verse}`; };
/** The web: this verse in the middle, its links around it, line weight by how many readers vote for the link. */
function LinkWeb({ center, links, kinds, onOpen }: { center: string; links: Link[]; kinds: Map<string, LinkKind>; onOpen: (l: Link) => void }) {
  const max = Math.max(...links.map((l) => l.votes), 1);
  // An upright ellipse: phones are narrow, and the labels are wider than they are tall.
  const at = (i: number) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / links.length; return { x: 50 + 30 * Math.cos(a), y: 50 + 42 * Math.sin(a) }; };
  return <div className="link-web">
    <svg viewBox="0 0 100 100" aria-hidden="true" preserveAspectRatio="none">
      {links.map((l, i) => { const p = at(i); return <line key={keyOf(l)} x1="50" y1="50" x2={p.x} y2={p.y} style={{ ['--w' as string]: 1 + (l.votes / max) * 4 }} className={`web-line ${kinds.get(keyOf(l)) ?? 'theme'}`} />; })}
    </svg>
    <span className="web-center" aria-hidden="true">{center}</span>
    <ul aria-label={`Connections from ${center}`}>
      {links.map((l, i) => { const p = at(i), k = kinds.get(keyOf(l)); const Ico = k ? KIND_ICON[k] : null; return <li key={keyOf(l)} style={{ left: `${p.x}%`, top: `${p.y}%` }}>
        <button className={`web-node ${k ?? ''}`} onClick={() => onOpen(l)} aria-label={`${linkLabel(l)}${k ? `, ${LINK_LABEL[k]}` : ''}, ${strength(l.votes)}. Open in the Bible`}>
          {Ico && k !== 'theme' && <Ico size={12} aria-hidden="true" />}<span aria-hidden="true">{shortRef(l)}</span>
        </button></li>; })}
    </ul>
  </div>;
}

function LinkRow({ l, kind }: { l: Link; kind?: LinkKind }) {
  const go = useNavigate();
  const [text, setText] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    getChapter(l.book, l.chapter).then((vs) => {
      if (!live) return;
      const end = l.endVerse ?? l.verse;
      setText(vs.filter((v) => v.verse >= l.verse && v.verse <= end).map((v) => v.text).join(' ') || '');
    }).catch(() => live && setText(''));
    return () => { live = false; };
  }, [l]);
  const label = linkLabel(l);
  return <li>
    <button className="link-row" onClick={() => { tap(); go(`/bible?ref=${encodeURIComponent(`${l.book} ${l.chapter}:${l.verse}`)}`); }} aria-label={`${label}${kind ? `, ${LINK_LABEL[kind]}` : ''}, ${strength(l.votes)}. ${text ?? ''} Open in the Bible`}>
      <span className="link-head" aria-hidden="true"><b>{label}</b><span className="link-chips">{kind && kind !== 'theme' && <span className={`chip2 vkind ${kind}`}>{LINK_LABEL[kind]}</span>}<span className="chip2 gold">{strength(l.votes)}</span></span></span>
      <span className="link-text" aria-hidden="true">{text === null ? 'Loading…' : text || 'Open to read it.'}</span>
    </button>
  </li>;
}
