import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Languages, Network } from 'lucide-react';
import { getChapter } from '../lib/bible';
import {
  CROSSREF_SOURCE, INTERLINEAR_SOURCE, LEXICON_SOURCE, connections, definitionParagraphs, interlinear, isRtl, langName, langTag,
  lexicon, linkLabel, linkRefs, strength, type Entry, type Link, type Word,
} from '../lib/study/original';
import { Sheet, tap } from '../ui/kit';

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
      <p className="srcs">{LEXICON_SOURCE}</p>
    </div>}
  </Sheet>;
}

/** Connections (STU-045): where else the Bible says this, strongest links first. */
export function ConnectionsLens({ book, chapter, verse }: { book: string; chapter: number; verse: number }) {
  const [links, setLinks] = useState<Load<Record<number, Link[]>>>(null);
  const [all, setAll] = useState(false);
  useEffect(() => { let live = true; setLinks(null); setAll(false); connections(book, chapter).then((l) => live && setLinks(l)).catch(() => live && setLinks('err')); return () => { live = false; }; }, [book, chapter]);
  useEffect(() => setAll(false), [verse]);
  if (links === null) return <p className="lens-empty" role="status">Finding connections…</p>;
  if (links === 'err') return <p className="lens-empty">{OFFLINE}</p>;
  const list = links[verse] ?? [];
  if (!list.length) return <p className="lens-empty">No one has linked verse {verse} to anything else yet. Try the verse either side.</p>;
  const shown = all ? list : list.slice(0, 6);
  return <>
    <p className="row-sub">Verse {verse} connects to {list.length} other {list.length === 1 ? 'passage' : 'passages'}. Read them before deciding what they have in common.</p>
    <ul className="links-list">{shown.map((l) => <LinkRow key={linkLabel(l)} l={l} />)}</ul>
    {list.length > 6 && !all && <button className="btn" onClick={() => setAll(true)}><Network size={16} />Show all {list.length}</button>}
    <p className="srcs">{CROSSREF_SOURCE}</p>
  </>;
}

function LinkRow({ l }: { l: Link }) {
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
    <button className="link-row" onClick={() => { tap(); go(`/bible?ref=${encodeURIComponent(`${l.book} ${l.chapter}:${l.verse}`)}`); }} aria-label={`${label}, ${strength(l.votes)}. ${text ?? ''} Open in the Bible`}>
      <span className="link-head" aria-hidden="true"><b>{label}</b><span className="chip2 gold">{strength(l.votes)}</span></span>
      <span className="link-text" aria-hidden="true">{text === null ? 'Loading…' : text || 'Open to read it.'}</span>
    </button>
  </li>;
}
