import { useEffect, useState, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Icon, Logo } from '../components/Icons';
import { BOOKS, VERSIONS, type VersionId, type Verse, getChapter, parseRef, refLabel, chapterAudio } from '../lib/bible';
import { speakVerses, stopSpeaking } from '../lib/a11y';
import { canHear, hearOnce, TROUBLE } from '../lib/hearing';
import { naturalOn, naturalReady, preferHuman, prepareNatural } from '../lib/naturalVoice';
import { usePersist } from '../lib/store';
import { play } from '../lib/sound';
import { Bookmark, BookmarkCheck, ArrowUpDown, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Copy, GripVertical, Download, Eraser, Focus, Gauge, Headphones, Highlighter, Languages, Library, NotebookPen, Share2, BookOpen, Check } from 'lucide-react';
import { downloadTranslation, isDownloaded, loadTranslation, searchIn, type Hit } from '../lib/offlineBible';
import { notify, Row, Seg, Sheet, tap } from '../ui/kit';

// Mockup set-1/03 (Cloudlight). Plain, distraction-free reader; search = "Shazam for the Bible" (references now; story/semantic search next).
// Tap a verse for highlight colours, copy and share.
const HUES = [['rose', 'Love'], ['gold', 'Hope'], ['violet', 'Peace'], ['green', 'Growth']] as const;
// Poetry (Job–Song of Solomon) is set one clause per line, breaking after each colon, as in the approved reader mockup.
const POETIC = new Set(['Job', 'Psalms', 'Proverbs', 'Ecclesiastes', 'Song of Solomon', 'Lamentations']);

export default function Bible() {
  const [params, setParams] = useSearchParams();
  const [pos, setPos] = usePersist('reader', { book: 'Psalms', chapter: 23 });
  const [version, setVersion] = usePersist<VersionId>('version', 'kjv');
  const [marks, setMarks] = usePersist<Record<string, string>>('highlights', { 'Psalms 23:2': 'rose' });
  const [compare, setCompare] = useState(false);
  const [notes, setNotes] = usePersist<Record<string, string>>('notes', {});
  const [bookmarks, setBookmarks] = usePersist<string[]>('bookmarks', []);
  const [panel, setPanel] = useState<'menu' | 'note' | 'compare'>('menu');
  const [draft, setDraft] = useState('');
  const [cmp, setCmp] = useState<[string, string][] | null>(null);
  // Verse Compare order and choice (BIB-020): short codes, first is shown first. Versions never placed go at the end.
  const [cmpOrder, setCmpOrder] = usePersist<string[]>('verse-compare-order', []);
  const [cmpHidden, setCmpHidden] = usePersist<string[]>('verse-compare-hidden', []);
  const [cmpEdit, setCmpEdit] = useState(false);
  const [picker, setPicker] = useState<string | null>(null);
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [savedOpen, setSavedOpen] = useState(false);
  const [savedTab, setSavedTab] = useState<'marks' | 'notes' | 'bookmarks'>('marks');
  const [found, setFound] = useState<{ q: string; hits: Hit[]; total: number } | null>(null);
  const [dl, setDl] = useState<number | null>(null);
  // Keep your place (research: the top complaint): the verse at the top of the screen is saved and restored.
  const [place, setPlace] = usePersist<{ key: string; verse: number }>('reader-place', { key: '', verse: 1 });
  const [focus, setFocus] = usePersist('reader-focus', false);
  const [rate, setRate] = usePersist('listen-rate', 0.86);
  const [reading, setReading] = useState<number | null>(null);
  const jump = useRef<number | null>(null);
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<ReturnType<typeof parseRef>>([]);
  const [verses, setVerses] = useState<Record<string, Verse[] | 'err' | undefined>>({});
  const [listening, setListening] = useState(false);
  // Chapter Compare (BIB-022, BIB-023): your own choice of up to three other versions, side by side or verse by verse.
  const [others, setOthers] = usePersist<VersionId[]>('compare-versions', ['web', 'ylt']);
  const [layout, setLayout] = usePersist<'stack' | 'cols'>('compare-layout', 'stack');
  const nt = BOOKS.findIndex(([b]) => b === pos.book) >= 39;
  const usable = (v: VersionId) => v !== 'tsn' || nt; // the Setswana text is New Testament only
  const shown: VersionId[] = compare ? [version, ...others.filter((v) => v !== version && usable(v)).slice(0, 3)] : [version];
  const toggleOther = (v: VersionId) => { tap(); setOthers((o) => (o.includes(v) ? o.filter((x) => x !== v) : [...o.filter((x) => x !== version), v].slice(-3))); };

  useEffect(() => { const r = parseRef(params.get('ref') ?? '')[0]; if (r) { jump.current = r.verse ?? null; setPos({ book: r.book, chapter: r.chapter }); } }, [params]);
  useEffect(() => {
    shown.forEach((v) => getChapter(pos.book, pos.chapter, v)
      .then((vs) => setVerses((s) => ({ ...s, [`${v}:${pos.book}:${pos.chapter}`]: vs })))
      .catch(() => setVerses((s) => ({ ...s, [`${v}:${pos.book}:${pos.chapter}`]: 'err' }))));
  }, [pos.book, pos.chapter, version, compare, shown.join()]);
  useEffect(() => () => { stopSpeaking(); stopHear.current?.(); }, []);
  useEffect(() => {
    const h = (e: Event) => { const s = (e as CustomEvent<string>).detail; if (/next chapter/.test(s)) step(1); else if (/previous chapter|last chapter/.test(s)) step(-1); else { const r = parseRef(s)[0]; if (r) setPos({ book: r.book, chapter: r.chapter }); } };
    window.addEventListener('verse-voice', h); return () => window.removeEventListener('verse-voice', h);
  });

  const bookIdx = BOOKS.findIndex(([b]) => b === pos.book);
  const step = (d: number) => {
    let bi = bookIdx, ch = pos.chapter + d;
    if (ch < 1) { bi = (bi + 65) % 66; ch = BOOKS[bi][1]; } else if (ch > BOOKS[bi][1]) { bi = (bi + 1) % 66; ch = 1; }
    setPos({ book: BOOKS[bi][0], chapter: ch }); window.scrollTo({ top: 0 });
  };
  const search = (e: React.FormEvent) => { e.preventDefault(); runSearch(q); };
  const runSearch = (text: string) => {
    const r = parseRef(text);
    setHits(r); setFound(null);
    if (!r.length && text.trim().length > 1) { findWords(text.trim()); return; }
    if (r.length === 1) { jump.current = r[0].verse ?? null; setPos({ book: r[0].book, chapter: r[0].chapter }); setParams({}); setQ(''); }
  };
  // The mic: say "Romans 8 28" or "peace be still" and it searches as if you'd typed it.
  const [hearing, setHearing] = useState(false);
  const [micTold, setMicTold] = usePersist('mic-told', false);
  const stopHear = useRef<(() => void) | null>(null);
  const ask = () => {
    if (hearing) { stopHear.current?.(); return; }
    tap(); setHearing(true);
    if (!micTold) { setMicTold(true); notify('Your browser turns your voice into text, and may do that online.'); }
    stopHear.current = hearOnce({
      onPartial: setQ, onText: (said) => { tap(); setQ(said); runSearch(said); },
      onEnd: (t) => { setHearing(false); stopHear.current = null; if (t) { setQ(''); notify(TROUBLE[t]); } },
    });
    if (!stopHear.current) setHearing(false);
  };
  // Word search runs on a downloaded translation, so it works offline and never leaves the phone.
  const findWords = async (text: string) => {
    if (!isDownloaded(version)) { setFound({ q: text, hits: [], total: -1 }); return; }
    const d = await loadTranslation(version);
    setFound(d ? { q: text, ...searchIn(d, text) } : { q: text, hits: [], total: -1 });
  };
  const getOffline = async () => {
    setDl(0);
    const ok = await downloadTranslation(version, setDl); setDl(null);
    if (ok) { notify(`${label} is on your phone now. Every chapter works offline.`); if (found) findWords(found.q); }
    else notify("The download didn't finish. Check your connection and try again.");
  };
  const goTo = (book: string, chapter: number, verse?: number) => { jump.current = verse ?? null; setPos({ book, chapter }); if (params.get('ref')) setParams({}); setPicker(null); setSavedOpen(false); setFound(null); setQ(''); window.scrollTo({ top: 0 }); };
  const main = verses[`${version}:${pos.book}:${pos.chapter}`];
  const chapKey = `${pos.book} ${pos.chapter}`;
  // When a chapter's text arrives: go to the verse you searched for, or back to where you left off.
  useEffect(() => {
    if (!Array.isArray(main)) return;
    const target = jump.current ?? (place.key === chapKey ? place.verse : null); jump.current = null;
    if (target && target > 1) requestAnimationFrame(() => document.getElementById(`v${target}`)?.scrollIntoView({ block: 'start' }));
    let t = 0;
    const onScroll = () => { clearTimeout(t); t = window.setTimeout(() => {
      const top = [...document.querySelectorAll<HTMLElement>('.verses .v[id]')].find((el) => el.getBoundingClientRect().bottom > 90);
      if (top) setPlace({ key: chapKey, verse: Number(top.dataset.verse) });
    }, 250); };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { window.removeEventListener('scroll', onScroll); clearTimeout(t); };
  }, [main, chapKey]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const stopAll = () => { stopSpeaking(); audioRef.current?.pause(); audioRef.current = null; setReading(null); };
  useEffect(() => () => stopAll(), []);
  useEffect(() => { stopAll(); setListening(false); setReading(null); }, [pos.book, pos.chapter, version]);
  // Recorded narration when the translation has it (Free Use Bible API, e.g. BSB); the device voice otherwise.
  // Read along: each verse lights up as it is spoken, and the page follows it.
  const follow = (k: number) => { if (!Array.isArray(main)) return; setReading(main[k].verse); document.getElementById(`v${main[k].verse}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }); };
  // Human narration first (KJV and BSB have it). The recording has no verse timings, so the verse being read is
  // estimated from how far through the chapter's text the narrator is, after a short spoken chapter title.
  const playRecorded = (src: string, from: number) => {
    if (!Array.isArray(main)) return;
    const cum = main.reduce<number[]>((acc, v) => [...acc, acc[acc.length - 1] + v.text.length], [0]);
    const total = cum[cum.length - 1] || 1; const LEAD = 2.5;
    const a = new Audio(src); a.playbackRate = rate; audioRef.current = a; let last = -1;
    a.onloadedmetadata = () => { if (from > 0) a.currentTime = LEAD + (a.duration - LEAD) * (cum[from] / total); };
    a.ontimeupdate = () => {
      if (!a.duration) return;
      const f = Math.max(0, (a.currentTime - LEAD) / (a.duration - LEAD)) * total;
      const k = Math.min(main.length - 1, Math.max(0, cum.findIndex((c, i) => f >= c && f < cum[i + 1])));
      if (k !== last) { last = k; follow(k); }
    };
    a.onended = () => { setListening(false); setReading(null); }; a.onerror = () => { audioRef.current = null; listenSynth(from); };
    a.play().then(() => setListening(true)).catch(() => setListening(false));
  };
  const listenSynth = (i: number) => {
    if (!Array.isArray(main)) return;
    setListening(speakVerses(main.map((v) => v.text), i, follow, () => { setListening(false); setReading(null); }));
  };
  // One voice for the whole app: Heart reads everything once downloaded. Human narrators only if chosen in You,
  // or as a stand-in until Heart is on this phone.
  const listenFrom = (i: number) => {
    const src = chapterAudio(version, pos.book, pos.chapter);
    const heart = naturalOn() && naturalReady();
    if (src && (preferHuman() || !heart)) playRecorded(src, i); else listenSynth(i);
  };
  const [getting, setGetting] = useState<number | null>(null);
  const getHeart = async () => {
    setGetting(0); localStorage.setItem('verse:voice-natural', 'true');
    const ok = await prepareNatural((p) => setGetting(p)); setGetting(null);
    if (ok) { notify('Heart is ready. She reads everything now, even offline.'); const k = reading && Array.isArray(main) ? main.findIndex((v) => v.verse === reading) : 0; stopAll(); listenFrom(Math.max(0, k)); }
    else { localStorage.setItem('verse:voice-natural', 'false'); notify("Heart didn't download. Check your connection and try again."); }
  };
  const listen = () => {
    if (listening || !Array.isArray(main)) { stopAll(); setListening(false); return; }
    const at = place.key === chapKey ? Math.max(0, main.findIndex((v) => v.verse === place.verse)) : 0;
    listenFrom(at);
  };
  const [sel, setSelRaw] = useState<Verse | null>(null);
  const setSel = (v: Verse | null) => { setSelRaw(v); setPanel('menu'); setCmp(null); };
  const selId = sel ? `${pos.book} ${pos.chapter}:${sel.verse}` : '';
  const marked = bookmarks.includes(selId);
  const toggleBookmark = () => { tap(10); play(marked ? 'toggleOff' : 'success'); setBookmarks((b) => (marked ? b.filter((x) => x !== selId) : [...b, selId])); notify(marked ? 'Bookmark removed.' : 'Bookmarked. Find it in Saved.'); };
  const saveNote = () => { const t = draft.trim(); setNotes((n) => { const o = { ...n }; if (t) o[selId] = t; else delete o[selId]; return o; }); play('success'); setSel(null); notify(t ? 'Note saved on this phone.' : 'Note deleted.'); };
  // Verse Compare (BIB-020, BIB-021): every version stacked; one arrow moves them all to the next verse.
  const openCompare = (v: Verse | null = sel) => {
    if (!v) return; setPanel('compare'); setCmp(null);
    Promise.all(VERSIONS.filter(([id]) => usable(id)).map(async ([id, short]) => {
      try { const vs = await getChapter(pos.book, pos.chapter, id); return [short, vs.find((x) => x.verse === v.verse)?.text ?? ''] as [string, string]; } catch { return [short, ''] as [string, string]; }
    })).then((r) => setCmp(r.filter(([, t]) => t)));
  };
  const sortCmp = (r: [string, string][]) => { const at = (v: string) => { const i = cmpOrder.indexOf(v); return i < 0 ? 999 + VERSIONS.findIndex(([, s]) => s === v) : i; }; return [...r].sort((a, b) => at(a[0]) - at(b[0])); };
  const cmpStep = (d: number) => {
    if (!sel || !Array.isArray(main)) return;
    const next = main[main.findIndex((x) => x.verse === sel.verse) + d];
    if (!next) return;
    tap(); setSelRaw(next); openCompare(next);
  };
  const mark = (hue: string | null) => {
    tap(10); play(hue ? 'success' : 'toggleOff');
    setMarks((m) => { const n = { ...m }; if (hue) n[selId] = hue; else delete n[selId]; return n; }); setSel(null);
  };
  const selText = sel ? `"${sel.text.replace(/\s+/g, ' ').trim()}" ${refLabel(pos)}:${sel.verse} (${(VERSIONS.find(([id]) => id === version) ?? VERSIONS[0])[1]})` : '';
  const copy = async () => { try { await navigator.clipboard.writeText(selText); notify('Copied. Go bless a group chat.'); } catch { notify("This browser won't let us copy. Press and hold the verse to copy it instead."); } setSel(null); };
  const share = async () => { try { if (navigator.share) await navigator.share({ text: selText }); else await copy(); } catch { /* share sheet closed */ } setSel(null); };
  const poetic = (t: string) => (POETIC.has(pos.book) ? t.replace(/: /g, ':\n') : t);
  const label = (VERSIONS.find(([id]) => id === version) ?? VERSIONS[0])[1];

  const renderVerses = (v: VersionId) => {
    const vs = verses[`${v}:${pos.book}:${pos.chapter}`];
    if (vs === 'err') return <p className="status-msg" role="alert">This chapter didn't load. Check your connection. Chapters you've opened before still work offline.</p>;
    if (!vs) return <p className="status-msg" aria-busy="true">Turning the pages…</p>;
    return <div className="verses">{vs.map(({ verse, text }) => {
      const id = `${pos.book} ${pos.chapter}:${verse}`;
      return <button key={verse} id={v === version ? `v${verse}` : undefined} data-verse={verse} className={`v${reading === verse && v === version ? ' reading' : ''}`} aria-current={reading === verse && v === version ? 'true' : undefined} data-sound="none" data-hue={marks[id]} data-note={notes[id] ? '' : undefined} data-bm={bookmarks.includes(id) ? '' : undefined} aria-haspopup="dialog"
        onClick={() => { tap(); setSel({ verse, text } as Verse); }} aria-label={`Verse ${verse}${marks[id] ? ', highlighted' : ''}${bookmarks.includes(id) ? ', bookmarked' : ''}${notes[id] ? ', has a note' : ''}. ${text}`}>
        <sup aria-hidden="true">{verse}</sup><span aria-hidden="true">{poetic(text.replace(/\s*\n\s*/g, ' '))}</span></button>;
    })}</div>;
  };

  const baseVerse = (verse: number, text: string) => { const id = `${pos.book} ${pos.chapter}:${verse}`; return <button id={`v${verse}`} data-verse={verse} className={`v${reading === verse ? ' reading' : ''}`} aria-current={reading === verse ? 'true' : undefined} data-sound="none" data-hue={marks[id]} data-note={notes[id] ? '' : undefined} data-bm={bookmarks.includes(id) ? '' : undefined} aria-haspopup="dialog"
    onClick={() => { tap(); setSel({ verse, text }); }} aria-label={`Verse ${verse}, ${label}${marks[id] ? ', highlighted' : ''}${bookmarks.includes(id) ? ', bookmarked' : ''}${notes[id] ? ', has a note' : ''}. ${text}`}>
    <sup aria-hidden="true">{verse}</sup><span aria-hidden="true">{text}</span></button>; };

  /** Side by side, one row per verse (BIB-022, BIB-023): every column stays on the same verse as you scroll, and on a phone
   * one sideways swipe moves all the rows together. Verses one version lacks leave a gap rather than shifting the rest. */
  const renderColumns = () => {
    const base = verses[`${version}:${pos.book}:${pos.chapter}`];
    if (base === 'err') return <p className="status-msg" role="alert">This chapter didn't load. Check your connection. Chapters you've opened before still work offline.</p>;
    if (!base) return <p className="status-msg" aria-busy="true">Turning the pages…</p>;
    const extra = shown.slice(1).map((v) => [v, verses[`${v}:${pos.book}:${pos.chapter}`]] as const);
    const name = (v: VersionId) => VERSIONS.find(([id]) => id === v)!;
    // A scroll area keyboard users must be able to reach to scroll sideways (WCAG 2.1.1; axe scrollable-region-focusable).
    // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
    return <div className="cmp-scroll" role="region" tabIndex={0} aria-label={`${shown.length} versions side by side. Swipe sideways to see them all.`}>
      <div className="cmp-grid" style={{ ['--cols' as string]: shown.length }}>
        <div className="cmp-row cmp-head" aria-hidden="true">{shown.map((v) => <h3 key={v} title={name(v)[2]}>{name(v)[1]}</h3>)}</div>
        <ol className="verses">{base.map(({ verse, text }) => <li key={verse} className="cmp-row">
          {baseVerse(verse, text)}
          {extra.map(([v, vs]) => { const t = Array.isArray(vs) ? vs.find((x) => x.verse === verse)?.text : undefined;
            return <p key={v} className="v-alt" lang="en"><span className="sr-only">{name(v)[1]}: </span>{vs === undefined ? 'Loading…' : t ?? <em>{vs === 'err' ? 'Didn\'t load.' : 'Not in this version.'}</em>}</p>; })}
        </li>)}</ol>
      </div>
    </div>;
  };

  /** Each verse in every chosen version before the next verse: on a phone this keeps them in step (BIB-022, BIB-023). */
  const renderStacked = () => {
    const base = verses[`${version}:${pos.book}:${pos.chapter}`];
    if (base === 'err') return <p className="status-msg" role="alert">This chapter didn't load. Check your connection. Chapters you've opened before still work offline.</p>;
    if (!base) return <p className="status-msg" aria-busy="true">Turning the pages…</p>;
    const extra = shown.slice(1).map((v) => [v, verses[`${v}:${pos.book}:${pos.chapter}`]] as const);
    return <ol className="stacked verses">{base.map(({ verse, text }) => { const id = `${pos.book} ${pos.chapter}:${verse}`; return <li key={verse} className="v-stack">
      <button id={`v${verse}`} data-verse={verse} className={`v${reading === verse ? ' reading' : ''}`} aria-current={reading === verse ? 'true' : undefined} data-sound="none" data-hue={marks[id]} data-note={notes[id] ? '' : undefined} data-bm={bookmarks.includes(id) ? '' : undefined} aria-haspopup="dialog"
        onClick={() => { tap(); setSel({ verse, text }); }} aria-label={`Verse ${verse}, ${label}${marks[id] ? ', highlighted' : ''}${bookmarks.includes(id) ? ', bookmarked' : ''}${notes[id] ? ', has a note' : ''}. ${text}`}>
        <sup aria-hidden="true">{verse}</sup><span className="vlab" aria-hidden="true">{label}</span><span aria-hidden="true">{text}</span></button>
      {extra.map(([v, vs]) => { const short = VERSIONS.find(([id]) => id === v)![1]; const t = Array.isArray(vs) ? vs.find((x) => x.verse === verse)?.text : undefined;
        return <p key={v} className="v-alt" lang="en"><span className="vlab">{short}</span>{vs === undefined ? 'Loading…' : t ?? <em>{vs === 'err' ? 'Didn\'t load.' : `Not in ${short}: some versions number this verse differently or leave it out.`}</em>}</p>; })}
    </li>; })}</ol>;
  };

  return (
    <div className={`page px frame bg-cloud bible${compare ? ' cmp' : ''}${focus ? ' focus-read' : ''}`} style={{ minHeight: '100dvh' }}>
      <div className="art" aria-hidden="true" />
      <div className="page-inner">
        <div className="brand-row"><Logo size={44} color="#B8692A" markStroke="#B8692A" /></div>
        <div className="pickers">
          <button className="pick pick-btn" aria-haspopup="dialog" aria-label={`Book and chapter: ${refLabel(pos)}. Choose another`} onClick={() => { tap(); setPicker(''); }}><BookOpen size={19} aria-hidden="true" /><span>{refLabel(pos)}</span><ChevronDown size={18} aria-hidden="true" /></button>
          <button className="pick pick-btn pick-v" aria-haspopup="dialog" aria-label={`Version: ${label}. Choose another`} onClick={() => { tap(); setVersionsOpen(true); }}><span>{(VERSIONS.find(([id]) => id === version) ?? VERSIONS[0])[1]}</span><ChevronDown size={18} aria-hidden="true" /></button>
          <span className="pickers-gap" />
          <button className="round" data-label="Compare" aria-pressed={compare} aria-label="Compare versions side by side" onClick={() => setCompare(!compare)}><Icon n="compare" /></button>
          <button className="round" data-label="Focus" aria-pressed={focus} aria-label="Focus mode: hide verse numbers and extras" onClick={() => { tap(); setFocus(!focus); }}><Focus size={22} /></button>
          <button className="round" data-label="Saved" aria-label="Saved: highlights, notes and bookmarks" onClick={() => { tap(); setSavedOpen(true); }}><Library size={21} /></button>
          <button className="round" data-label="Listen" aria-pressed={listening} aria-label={listening ? 'Stop listening' : 'Listen to this chapter'} onClick={listen}><Icon n="headphones" /></button>
        </div>
        <form className="search" role="search" data-hearing={hearing} onSubmit={search}>
          <Icon n="search" />
          <label className="sr-only" htmlFor="q">Search the Bible</label>
          <input id="q" value={q} onChange={(e) => setQ(e.target.value)} placeholder={hearing ? 'Listening…' : 'Say a verse, like John 3:16…'} autoComplete="off" />
          {canHear() && <button type="button" className="mic" aria-pressed={hearing} aria-label={hearing ? 'Stop listening' : 'Say a verse or words to search'} onClick={ask}><Icon n="voice" /></button>}
        </form>
        {found && <section className="found" aria-live="polite" aria-label="Search results">
          {found.total === -1 ? <div className="found-offer">
            <p>Search every verse for “{found.q}”. It needs {label} on your phone first: one download, about 7 MB, and it reads offline after that.</p>
            <button className="btn-sunset" disabled={dl !== null} onClick={getOffline}><Download size={18} aria-hidden="true" /> {dl !== null ? `Downloading ${Math.round(dl * 100)}%` : `Download ${label}`}</button>
          </div> : <>
            <p className="found-count">{found.total === 0 ? `No verses with “${found.q}” in ${label}. Try fewer words.` : `${found.total.toLocaleString()} verse${found.total === 1 ? '' : 's'} with “${found.q}”${found.total > found.hits.length ? `, first ${found.hits.length} shown` : ''}`}</p>
            <ol>{found.hits.map((h) => <li key={`${h.book}${h.chapter}:${h.verse}`}><button onClick={() => goTo(h.book, h.chapter, h.verse)}><b>{refLabel({ book: h.book, chapter: h.chapter })}:{h.verse}</b><span>{h.text}</span></button></li>)}</ol>
          </>}
          <button className="found-close" onClick={() => setFound(null)}>Close results</button>
        </section>}
        {hits.length > 1 && <div role="group" aria-label="Possible matches" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', margin: '-28px 0 32px' }}>
          {hits.map((h) => <button key={h.book} className="reader-foot-btn round" style={{ width: 'auto', padding: '0 18px', height: 48, borderRadius: 999 }} onClick={() => { setPos({ book: h.book, chapter: h.chapter }); setHits([]); }}>{refLabel(h)}</button>)}
        </div>}
        
        {compare && <div className="cmp-tools">
          <div className="cmp-chips" role="group" aria-label="Versions to compare with, up to three">
            {VERSIONS.filter(([id]) => id !== version && usable(id)).map(([id, short, name]) => <button key={id} className="chip2" aria-pressed={others.includes(id)} aria-label={`${short}, ${name}`} onClick={() => toggleOther(id)}>{short}</button>)}
          </div>
          <Seg label="Layout" value={layout} onChange={(l) => { tap(); setLayout(l); }} options={[{ id: 'stack', label: 'Verse by verse' }, { id: 'cols', label: 'Side by side' }]} />
        </div>}
        {compare && layout === 'stack' ? renderStacked()
          : compare ? renderColumns() : renderVerses(version)}
        <div className="reader-foot">
          <button onClick={() => step(-1)}>‹ Previous chapter</button>
          <button onClick={() => step(1)}>Next chapter ›</button>
        </div>
        <p style={{ textAlign: 'center', color: '#6E6894', fontSize: 13, marginTop: 18 }}>{(VERSIONS.find(([id]) => id === version) ?? VERSIONS[0])[2]} · {(VERSIONS.find(([id]) => id === version) ?? VERSIONS[0])[5]} · Text via the Free Use Bible API</p>
      </div>
      <Sheet open={!!sel} onClose={() => setSel(null)} title={sel ? `${refLabel(pos)}:${sel.verse}` : 'Verse'} icon={Highlighter}>
        {sel && panel !== 'compare' && <p className="sel-text">{sel.text}</p>}
        {panel === 'menu' && <>
          <div className="hues" role="group" aria-label="Highlight colour">
            {HUES.map(([h, l]) => <button key={h} className="hue" data-hue={h} aria-pressed={marks[selId] === h} onClick={() => mark(h)}><span aria-hidden="true" />{l}</button>)}
            <button className="hue" onClick={() => mark(null)}><span className="none" aria-hidden="true"><Eraser size={16} /></span>Clear</button>
          </div>
          <div className="group">
            <Row icon={Headphones} tint="violet" label="Listen from here" onClick={() => { const i = Array.isArray(main) ? main.findIndex((v) => v.verse === sel?.verse) : 0; setSel(null); stopAll(); listenFrom(Math.max(0, i)); }} />
            <Row icon={marked ? BookmarkCheck : Bookmark} tint="gold" label={marked ? 'Bookmarked' : 'Bookmark'} onClick={toggleBookmark} />
            <Row icon={NotebookPen} tint="rose" label={notes[selId] ? 'Edit your note' : 'Add a note'} value={notes[selId] ? <span className="note-peek">{notes[selId]}</span> : undefined} onClick={() => { setDraft(notes[selId] ?? ''); setPanel('note'); }} />
            <Row icon={Languages} tint="ocean" label="Compare translations" onClick={() => openCompare()} />
            <Row icon={Copy} tint="violet" label="Copy" onClick={copy} />
            <Row icon={Share2} tint="ocean" label="Share" onClick={share} />
          </div>
        </>}
        {panel === 'note' && <div className="note-edit">
          <label htmlFor="note" className="sr-only">Your note on this verse</label>
          <textarea id="note" autoFocus rows={5} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="What's this verse saying to you?" />
          <div className="note-actions">
            <button className="pace" onClick={() => setPanel('menu')}><ChevronLeft size={16} aria-hidden="true" /> Back</button>
            {notes[selId] && <button className="pace" onClick={() => { setDraft(''); setNotes((n) => { const o = { ...n }; delete o[selId]; return o; }); setSel(null); notify('Note deleted.'); }}>Delete</button>}
            <button className="btn-sunset" onClick={saveNote}>Save note</button>
          </div>
          <p className="set-hint">Notes stay on this phone.</p>
        </div>}
        {panel === 'compare' && <div className="cmp-list">
          <div className="cmp-nav">
            <button className="pace" onClick={() => setPanel('menu')}><ChevronLeft size={16} aria-hidden="true" /> Back</button>
            <span style={{ flex: 1 }} />
            <button className="icon-btn" aria-label="Previous verse in every version" disabled={!Array.isArray(main) || main[0]?.verse === sel?.verse} onClick={() => cmpStep(-1)}><ChevronLeft size={20} /></button>
            <button className="icon-btn" aria-label="Next verse in every version" disabled={!Array.isArray(main) || main[main.length - 1]?.verse === sel?.verse} onClick={() => cmpStep(1)}><ChevronRight size={20} /></button>
          </div>
          {cmp === null ? <p className="status-msg" aria-busy="true">Opening every translation…</p>
            : cmpEdit ? <CompareOrder versions={sortCmp(cmp).map(([v]) => v)} hidden={cmpHidden} onOrder={setCmpOrder} onHidden={setCmpHidden} onDone={() => setCmpEdit(false)} />
            : <>
              <ul>{sortCmp(cmp).filter(([v]) => !cmpHidden.includes(v)).map(([v, t]) => <li key={v}><b>{v}</b><span>{t}</span></li>)}</ul>
              <button className="pace cmp-edit" onClick={() => { tap(); setCmpEdit(true); }}><ArrowUpDown size={16} aria-hidden="true" /> Choose and order versions</button>
            </>}
        </div>}
      </Sheet>
      <Sheet open={picker !== null} onClose={() => setPicker(null)} title={picker ? picker : 'Choose a book'} icon={Library} tall>
        {picker === '' && [['Old Testament', BOOKS.slice(0, 39)], ['New Testament', BOOKS.slice(39)]].map(([t, bs]) => <section key={t as string} className="book-pick">
          <h3>{t as string}</h3>
          <div className="book-grid">{(bs as [string, number][]).map(([b, n]) => <button key={b} aria-current={b === pos.book ? 'true' : undefined} onClick={() => (n === 1 ? goTo(b, 1) : setPicker(b))}>{b}</button>)}</div>
        </section>)}
        {picker && <section className="book-pick">
          <button className="pace" onClick={() => setPicker('')}><ChevronLeft size={16} aria-hidden="true" /> All books</button>
          <div className="ch-grid">{Array.from({ length: BOOKS.find(([b]) => b === picker)![1] }, (_, i) => <button key={i} aria-label={`${picker} ${i + 1}`} aria-current={picker === pos.book && i + 1 === pos.chapter ? 'true' : undefined} onClick={() => goTo(picker, i + 1)}>{i + 1}</button>)}</div>
        </section>}
      </Sheet>
      <Sheet open={versionsOpen} onClose={() => setVersionsOpen(false)} title="Choose a version" icon={BookOpen} tall>
        <div className="ver-list" role="radiogroup" aria-label="Bible version">{VERSIONS.map(([id, short, name, , , rights]) => <button key={id} role="radio" aria-checked={id === version} disabled={!usable(id)}
          onClick={() => { tap(); setVersion(id); setVersionsOpen(false); }}>
          <b>{short}</b><span>{name}<small>{usable(id) ? rights : 'New Testament only, so not for this book'}</small></span>
          {isDownloaded(id) && <Download size={18} aria-label="On your phone" />}{id === version && <Check size={20} aria-hidden="true" />}</button>)}</div>
      </Sheet>
      <Sheet open={savedOpen} onClose={() => setSavedOpen(false)} title="Saved" icon={Library} tall>
        <Seg label="Show" value={savedTab} onChange={setSavedTab} options={[{ id: 'marks', label: `Highlights ${Object.keys(marks).length}` }, { id: 'notes', label: `Notes ${Object.keys(notes).length}` }, { id: 'bookmarks', label: `Bookmarks ${bookmarks.length}` }]} />
        {(() => {
          const ids = savedTab === 'marks' ? Object.keys(marks) : savedTab === 'notes' ? Object.keys(notes) : bookmarks;
          const order = (id: string) => { const m = id.match(/^(.+) (\d+):(\d+)$/); return m ? BOOKS.findIndex(([b]) => b === m[1]) * 1e6 + +m[2] * 1e3 + +m[3] : 0; };
          if (!ids.length) return <p className="saved-empty">{savedTab === 'marks' ? 'Tap any verse and pick a colour to highlight it.' : savedTab === 'notes' ? 'Tap any verse and choose "Add a note".' : 'Tap any verse and choose "Bookmark".'}</p>;
          return <ul className="saved-list">{[...ids].sort((a, b) => order(a) - order(b)).map((id) => { const m = id.match(/^(.+) (\d+):(\d+)$/)!; return <li key={id}><button onClick={() => goTo(m[1], +m[2], +m[3])} data-hue={savedTab === 'marks' ? marks[id] : undefined}><b>{refLabel({ book: m[1], chapter: +m[2] })}:{m[3]}</b>{savedTab === 'notes' && <span>{notes[id]}</span>}</button></li>; })}</ul>;
        })()}
      </Sheet>
      {listening && <div className="listen-bar" role="group" aria-label="Listening">
        <Gauge size={18} aria-hidden="true" />
        <span className="sr-only" id="pace">Reading pace</span>
        {[[0.7, 'Slow'], [0.86, 'Calm'], [1, 'Normal'], [1.2, 'Brisk']].map(([r, l]) => <button key={l} className="pace" aria-pressed={rate === r} aria-describedby="pace" onClick={() => { tap(); setRate(r as number); localStorage.setItem('verse:listen-rate', String(r)); if (audioRef.current) audioRef.current.playbackRate = r as number; else if (reading) { const i = (main as Verse[]).findIndex((v) => v.verse === reading); stopSpeaking(); setTimeout(() => listenFrom(Math.max(0, i)), 60); } }}>{l}</button>)}
        {!(naturalOn() && naturalReady()) && <button className="pace heart" disabled={getting !== null} onClick={getHeart} aria-label="Use the Heart voice everywhere. One-time 90 MB download">{getting !== null ? `${Math.round(getting * 100)}%` : 'Heart'}</button>}
        <button className="pace stop" onClick={() => { stopAll(); setListening(false); }}>Stop</button>
      </div>}
    </div>
  );
}

/** Choose and reorder Verse Compare (BIB-020). Three ways in: drag the grip, tap the arrows, or (with a screen reader or
 * voice control) say the button names, which are all spoken ("Move NIV earlier"). */
function CompareOrder({ versions, hidden, onOrder, onHidden, onDone }: { versions: string[]; hidden: string[]; onOrder: (o: string[]) => void; onHidden: (h: string[]) => void; onDone: () => void }) {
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
    <p className="set-hint">Untick a version to hide it. Drag the grip, or use the arrows, to change the order.</p>
    <ol ref={ref} onPointerMove={onDrag} onPointerUp={drop} onPointerCancel={drop}>{list.map((v, i) => <li key={v} className={dragging === v ? 'dragging' : undefined}>
      <span className="grip" aria-hidden="true" onPointerDown={(e) => { e.preventDefault(); (e.currentTarget.parentElement?.parentElement as HTMLElement | null)?.setPointerCapture?.(e.pointerId); tap(); setDragging(v); }}><GripVertical size={20} /></span>
      <label><input type="checkbox" checked={!hidden.includes(v)} onChange={(e) => { tap(); onHidden(e.target.checked ? hidden.filter((x) => x !== v) : [...hidden, v]); }} />{v}</label>
      <button className="icon-btn" aria-label={`Move ${v} earlier`} disabled={i === 0} onClick={() => move(v, -1)}><ChevronUp size={18} /></button>
      <button className="icon-btn" aria-label={`Move ${v} later`} disabled={i === list.length - 1} onClick={() => move(v, 1)}><ChevronDown size={18} /></button>
    </li>)}</ol>
    <p className="sr-only" role="status">{said}</p>
    <button className="btn-sunset" onClick={() => { tap(); onDone(); }}>Done</button>
  </div>;
}
