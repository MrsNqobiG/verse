import { useEffect, useMemo, useRef, useState } from 'react';
import { CareCard } from '../components/CareNote';
import { useCare } from '../lib/care/useCare';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AudioLines, Bookmark, BookmarkCheck, BookOpen, ChevronDown, ChevronLeft, Columns3, Copy, Gauge, Headphones, Highlighter, ImageIcon, Languages, Layers, Library, Moon, NotebookPen, Eraser, Share2, Type } from 'lucide-react';
import { Icon, Logo } from '../components/Icons';
import { BOOKS, VERSIONS, getChapterText, parseRef, refLabel, chapterAudio, versesOf, type Ref, type Verse, type VersionId } from '../lib/bible';
import { speakVerses, stopSpeaking } from '../lib/a11y';
import { clearWord, paintWord } from '../lib/spokenWords';
import { canHear, hearOnce, noticeGiven, TROUBLE } from '../lib/hearing';
import { naturalOn, naturalReady, preferHuman, prepareNatural } from '../lib/naturalVoice';
import { play } from '../lib/sound';
import { FULL, kept } from '../lib/pending';
import { usePersist } from '../lib/store';
import { onQuiet, quiet } from '../lib/quiet';
import { cardCredit, verseLink } from '../lib/scripture/card';
import { chaptersOf, extraBooks, hasBook, info, langTag, nearest, notice, short, stepChapter, versionName, versionWith, type Canon } from '../lib/scripture/catalog';
import { hueOf, LOG_KEY, markId, readId, stamp, type Hue, type Log } from '../lib/scripture/marks';
import { carry, NUMBERING_SOURCE, toNative, toStandard } from '../lib/scripture/numbering';
import { cleanOptions, type ReadOptions } from '../lib/scripture/options';
import { eventsIn } from '../lib/scripture/parallels';
import type { ChapterText } from '../lib/scripture/provider';
import { spokenRefs } from '../lib/scripture/spoken';
import { cardRef, withCard, type Card as MemoryCard } from '../lib/study/cards';
import { toDay } from '../lib/study/plans';
import { notify, Row, Seg, Sheet, tap, useSwipe } from '../ui/kit';
import { CardSheet } from './bible/Card';
import { ChapterCompare } from './bible/Compare';
import { Find } from './bible/Find';
import { LiveSheet } from './bible/Live';
import { ParallelSheet } from './bible/Parallel';
import { BookSheet, HuePicker, OptionsSheet, SavedSheet, VersionSheet } from './bible/Sheets';
import { MicSheet } from './bible/Speech';
import { Chapter, Pages, type Pager, type VerseLook } from './bible/Text';
import { VersePage } from './bible/Verse';

// Mockup set-1/03 (Cloudlight). A plain, distraction-free reader with "Shazam for the Bible" search (spec section 5).
// The page is in the chosen version's own numbering; everything saved or shared is in standard numbering (BIB-006).
const SLEEP: [number, string][] = [[0, 'End of this chapter'], [5, '5 minutes'], [10, '10 minutes'], [15, '15 minutes'], [30, '30 minutes'], [45, '45 minutes'], [60, '1 hour']];
type Open = 'books' | 'versions' | 'others' | 'options' | 'saved' | 'live' | 'parallel' | 'card' | 'mic' | 'sleep' | null;

/** Room for two or more whole chapters next to each other. */
function useWide() {
  const [w, setW] = useState(() => matchMedia('(min-width: 1024px)').matches);
  useEffect(() => { const m = matchMedia('(min-width: 1024px)'), h = () => setW(m.matches); m.addEventListener('change', h); return () => m.removeEventListener('change', h); }, []);
  return w;
}

export default function Bible() {
  const go = useNavigate();
  const [params, setParams] = useSearchParams();
  const [pos, setPos] = usePersist('reader', { book: 'Psalms', chapter: 23 });
  const [version, setVersion] = usePersist<VersionId>('version', 'kjv');
  const [canon, setCanon] = usePersist<Canon>('canon', 'protestant');
  const [rawOptions, setOptions] = usePersist<Partial<ReadOptions>>('reader-options', {});
  const o = useMemo(() => cleanOptions(rawOptions), [rawOptions]);
  const [marks, setMarks] = usePersist<Record<string, string>>('highlights', {});
  const [notes, setNotes] = usePersist<Record<string, string>>('notes', {});
  const [bookmarks, setBookmarks] = usePersist<string[]>('bookmarks', []), [, setDeck] = usePersist<MemoryCard[]>('study:cards', []);
  const [own, setOwn] = usePersist<Hue[]>('highlight-colours', []);
  const [, setLog] = usePersist<Log>(LOG_KEY, {});
  const [open, setOpen] = useState<Open>(null);
  const [panel, setPanel] = useState<'menu' | 'note' | 'compare'>('menu');
  const [draft, setDraft] = useState(''); const care = useCare(panel === 'note' ? draft : ''); // SUP-009
  // Keep your place (research: the top complaint): the verse at the top of the screen is saved and restored.
  const [place, setPlace] = usePersist<{ key: string; verse: number }>('reader-place', { key: '', verse: 1 });
  const [focus, setFocus] = usePersist('reader-focus', false);
  const [rate, setRate] = usePersist('listen-rate', 0.86);
  const [reading, setReading] = useState<number | null>(null);
  const jump = useRef<number | null>(null), pager = useRef<Pager>(null);
  const [q, setQ] = useState(''), [asked, setAsked] = useState('');
  const [hits, setHits] = useState<{ r: Ref; label: string; std?: boolean }[]>([]);
  const [chapters, setChapters] = useState<Record<string, ChapterText | 'err' | undefined>>({}), [tries, setTries] = useState(0);
  const [listening, setListening] = useState(false);
  // Compare (BIB-022, BIB-023; user, 22 Dec 2026): verse by verse, or chapter by chapter as in any Bible app: the whole
  // chapter in one version, with the others a tap away. A wide screen has room to show the chapters next to each other.
  const [compare, setCompare] = useState(false);
  const [others, setOthers] = usePersist<VersionId[]>('compare-versions', ['web', 'ylt']);
  const [layout, setLayout] = usePersist<'stack' | 'cols'>('compare-layout', 'stack');
  const beside = others.filter((v) => v !== version && hasBook(v, pos.book)).slice(0, 3);
  const wide = useWide(), grid = compare && (layout === 'stack' || wide);
  const tabs = [version, ...beside].sort((a, b) => VERSIONS.findIndex(([v]) => v === a) - VERSIONS.findIndex(([v]) => v === b));

  const { book, chapter } = pos, here = `${version}:${book}:${chapter}`, chapKey = `${book} ${chapter}`, label = short(version);
  const text = chapters[here], main = useMemo(() => (text && text !== 'err' ? versesOf(text) : undefined), [text]);
  /** Open a place given in a version's own numbering. A book this version lacks opens in one that has it, and says so. */
  const openAt = (b: string, c: number, verse?: number, v: VersionId = version) => {
    const w = versionWith(b, v) ?? v; if (w !== v) notify(`${short(v)} doesn’t have ${b}, so this is ${versionName(w)[2]}.`);
    const near = nearest(w, b, c), same = b === book && near === chapter && w === version;
    jump.current = same && main ? null : verse ?? 1; if (w !== version) setVersion(w); setPos({ book: b, chapter: near });
    if (params.get('ref')) setParams({}, { replace: true });
    if (same && verse) bring(verse); else window.scrollTo({ top: 0 });
  };
  /** Open a place in standard numbering: links, saved verses and search results. */
  const openStd = (r: Ref, v: VersionId = version) => { const w = versionWith(r.book, v) ?? v; const n = toNative(w, { book: r.book, chapter: r.chapter, verse: r.verse ?? 1 })[0]; openAt(n.book, n.chapter, r.verse ? n.verse : undefined, v); setOpen(null); setHits([]); };
  /** Changing version keeps the verse, even where the new one numbers it differently (BIB-006). */
  const changeVersion = (v: VersionId) => {
    if (v === version) return;
    if (!hasBook(v, book)) { const first = BOOKS.find(([b]) => hasBook(v, b))![0]; setVersion(v); jump.current = 1; setPos({ book: first, chapter: 1 }); notify(`${versionName(v)[2]} doesn’t have ${book}, so it opens at ${first}.`); return; }
    const verse = place.key === chapKey ? place.verse : 1, to = carry(version, v, { book, chapter, verse }); to.chapter = nearest(v, book, to.chapter); jump.current = to.verse; setVersion(v);
    if (to.chapter !== chapter) { setPos({ book, chapter: to.chapter }); notify(`Same words, different number: this is ${refLabel({ book, chapter: to.chapter })} in ${short(v)}.`); }
  };
  /** Chapter by chapter: swap the version being read with one of the compared ones, at the same words. */
  const flip = (v: VersionId) => { if (v === version) return; setOthers((l) => [...l.filter((x) => x !== v && x !== version), version].slice(-3)); changeVersion(v); };
  useEffect(() => { if (params.get('listen')) { setOpen('live'); setParams({}, { replace: true }); } }, [params]); // from Sermon Notes (STU-017)
  useEffect(() => {
    const r = parseRef(params.get('ref') ?? '')[0]; if (!r) return;
    const wanted = params.get('v') as VersionId | null, v = wanted && versionName(wanted)[0] === wanted && params.get('v') ? wanted : version;
    const w = versionWith(r.book, v) ?? v, n = toNative(w, { book: r.book, chapter: r.chapter, verse: r.verse ?? 1 })[0];
    // Already open: nothing new will load, so go straight to the verse.
    if (main && w === version && n.book === book && n.chapter === chapter) { if (r.verse) requestAnimationFrame(() => bring(n.verse)); return; }
    jump.current = r.verse ? n.verse : 1; if (w !== version) setVersion(w); setPos({ book: n.book, chapter: n.chapter });
  }, [params]);
  useEffect(() => {
    if (chapters[here] && chapters[here] !== 'err') return; let live = true;
    getChapterText(book, chapter, version).then((t) => t, () => 'err' as const).then((t) => { if (live) setChapters((s) => ({ ...s, [here]: t })); }); return () => { live = false; };
  }, [here, tries]);

  const step = (d: 1 | -1) => { const n = stepChapter(version, book, chapter, d, canon); jump.current = 1; setPos(n); window.scrollTo({ top: 0 }); };
  const swipe = useSwipe(() => step(1), () => step(-1), 80);
  useEffect(() => {
    const h = (e: Event) => { const s = (e as CustomEvent<string>).detail; if (/next chapter/.test(s)) step(1); else if (/previous chapter|last chapter/.test(s)) step(-1); else { const r = parseRef(s)[0] ?? spokenRefs(s)[0]; if (r) openAt(r.book, r.chapter, r.verse); } };
    window.addEventListener('verse-voice', h); return () => window.removeEventListener('verse-voice', h);
  });

  // ── Search (BIB-030 to BIB-034). A reference opens at once; anything else is looked up every way we know.
  const typed = (t: string): Ref[] => {
    const more: [string, number][] = [...extraBooks(canon).map((b): [string, number] => [b, chaptersOf(versionWith(b, version) ?? version, b)]), ...BOOKS.map(([b]) => [b, chaptersOf(version, b)] as [string, number])];
    const seen = new Set<string>(), all = parseRef(t, more), said = all.length ? all : t.trim().split(/\s+/).length <= 9 ? spokenRefs(t) : [];
    return said.filter((r) => { const k = refLabel(r); return !seen.has(k) && !!seen.add(k); });
  };
  const runSearch = (t: string) => {
    const r = typed(t); setHits([]); setAsked('');
    if (!r.length) { if (t.trim().length > 1) setAsked(t.trim()); return; }
    if (r.length > 1) { setHits(r.map((x) => ({ r: x, label: refLabel(x) }))); return; }
    const x = r[0]; openAt(x.book, x.chapter, x.verse); setQ('');
    // A typed number is read as this version's own. Where most Bibles mean another place by it, that is offered too (BIB-031).
    const w = versionWith(x.book, version) ?? version, n = toNative(w, { book: x.book, chapter: x.chapter, verse: x.verse ?? 1 })[0];
    if (n.chapter !== x.chapter) setHits([{ r: x, std: true, label: `${refLabel(x)} in most Bibles is ${refLabel({ ...n, verse: x.verse ? n.verse : undefined })} in ${short(w)}` }]);
  };
  // The mic: say "Romans 8 28", or a verse as you remember it, and it searches as if you'd typed it.
  const [speechOk, setSpeechOk] = usePersist('speech-ok', false);
  const [hearing, setHearing] = useState(false), stopHear = useRef<(() => void) | null>(null);
  const hear = () => {
    tap(); setHearing(true);
    stopHear.current = hearOnce({ onPartial: setQ, onText: (said) => { tap(); setQ(said); runSearch(said); },
      onEnd: (t) => { setHearing(false); stopHear.current = null; if (t) { setQ(''); notify(TROUBLE[t]); } } });
    if (!stopHear.current) setHearing(false);
  };
  const ask = () => { if (hearing) stopHear.current?.(); else if (speechOk) hear(); else setOpen('mic'); };

  // ── Place on the page
  const bring = (verse: number, smooth = false) => { if (o.move === 'pages' && !grid) pager.current?.show(verse); else document.getElementById(`v${verse}`)?.scrollIntoView({ block: smooth ? 'center' : 'start', behavior: smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto' }); };
  // When a chapter's text arrives: go to the verse you searched for, or back to where you left off.
  useEffect(() => {
    if (!main) return;
    const target = jump.current ?? (place.key === chapKey ? place.verse : null); jump.current = null;
    if (target && target > 1) requestAnimationFrame(() => bring(target));
    if (o.move === 'pages' && !grid) return;
    let t = 0;
    const onScroll = () => { clearTimeout(t); t = window.setTimeout(() => {
      const top = [...document.querySelectorAll<HTMLElement>('.verses .v[id]')].find((el) => el.getBoundingClientRect().bottom > 90);
      if (top) setPlace({ key: chapKey, verse: Number(top.dataset.verse) });
    }, 250); };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { window.removeEventListener('scroll', onScroll); clearTimeout(t); };
  }, [main, chapKey, o.move, grid]);

  // ── Listening (BIB-013)
  const audioRef = useRef<HTMLAudioElement | null>(null), carryOn = useRef(false);
  const [sleep, setSleep] = useState(0), sleepAt = useRef(0);
  const talk = useRef(0); // which reading aloud is the current one, so a stopped one can't carry on or start the next chapter
  const stopAll = () => { talk.current++; stopSpeaking(); audioRef.current?.pause(); audioRef.current = null; clearWord(); setReading(null); setListening(false); };
  const away = useRef(false); useEffect(() => { away.current = false; return () => { away.current = true; stopSpeaking(); clearWord(); stopHear.current?.(); audioRef.current?.pause(); }; }, []);
  useEffect(() => { stopAll(); }, [here]);
  const hush = useRef(stopAll); hush.current = stopAll;
  useEffect(() => onQuiet('reading', () => { carryOn.current = false; hush.current(); }), []);
  // The sleep timer: reading runs on through the chapters until the time is up, then stops.
  useEffect(() => { if (!sleep) { sleepAt.current = 0; return; } sleepAt.current = Date.now() + sleep * 60_000; const t = setTimeout(() => { carryOn.current = false; stopAll(); setSleep(0); notify('Sleep timer done. Rest well.'); }, sleep * 60_000); return () => clearTimeout(t); }, [sleep]);
  const ended = () => { clearWord(); setListening(false); setReading(null); if (Date.now() < sleepAt.current) { carryOn.current = true; step(1); } };
  const follow = (k: number) => { if (!main?.[k]) return; clearWord(); setReading(main[k].verse); bring(main[k].verse, true); };
  // The words sit in the verse's last span, after its number. Beside another version, each verse is laid out differently but keeps its id.
  const followWord = (k: number, w: number) => { const n = main?.[k]?.verse; if (n) paintWord(document.querySelector(`#v${n} > span[aria-hidden]:last-child`), w); };
  // Human narration (KJV and BSB have it). The recording has no verse timings, so the verse being read is
  // estimated from how far through the chapter's text the narrator is, after a short spoken chapter title.
  const playRecorded = (src: string, from: number) => {
    if (!main) return; quiet('reading');
    const cum = main.reduce<number[]>((acc, v) => [...acc, acc[acc.length - 1] + v.text.length], [0]);
    const total = cum[cum.length - 1] || 1; const LEAD = 2.5;
    audioRef.current?.pause(); const a = new Audio(src); a.playbackRate = rate; audioRef.current = a; let last = -1; const now = () => audioRef.current === a;
    a.onloadedmetadata = () => { if (from > 0) a.currentTime = LEAD + (a.duration - LEAD) * (cum[from] / total); };
    a.ontimeupdate = () => {
      if (!a.duration || !now()) return;
      const f = Math.max(0, (a.currentTime - LEAD) / (a.duration - LEAD)) * total;
      const k = Math.min(main.length - 1, Math.max(0, cum.findIndex((c, i) => f >= c && f < cum[i + 1])));
      if (k !== last) { last = k; follow(k); }
    };
    a.onended = () => { if (now()) ended(); }; a.onerror = () => { if (!now()) return; audioRef.current = null; listenSynth(from); };
    // Listening from the tap, not from the first sound, so a second tap on a slow connection stops it.
    setListening(true); a.play().catch(() => { if (now()) setListening(false); });
  };
  const shown = useRef(here); shown.current = here; // what is on the page: words are only ever marked in the passage being read
  const listenSynth = (i: number) => {
    if (!main) return; const mine = ++talk.current, now = () => talk.current === mine && shown.current === here;
    const ok = speakVerses(main.map((v) => v.text), i, (k) => { if (now()) follow(k); }, () => { if (now()) ended(); }, langTag(version), (k, w) => { if (now()) followWord(k, w); });
    setListening(ok); if (!ok) notify(langTag(version) === 'en' ? 'This browser can’t read aloud.' : `This phone has no voice for ${versionName(version)[2]} yet. Add one in the phone’s text-to-speech settings.`);
  };
  // One voice for the whole app: Heart reads everything once downloaded. Human narrators only if chosen in You,
  // or as a stand-in until Heart is on this phone.
  const listenFrom = (i: number) => { const src = chapterAudio(version, book, chapter), heart = naturalOn() && naturalReady(); if (src && (preferHuman() || !heart)) playRecorded(src, i); else listenSynth(i); };
  useEffect(() => { if (main && carryOn.current) { carryOn.current = false; listenFrom(0); } }, [main]);
  // Reading again after a wait, from the verse being read now, in the chapter and version on the page now. The one the wait
  // began in may be gone, and its words must not be read or marked over these.
  const again = useRef(() => {});
  again.current = () => { if (away.current || !listening || !main) return; const k = reading ? main.findIndex((v) => v.verse === reading) : 0; stopAll(); listenFrom(Math.max(0, k)); };
  const [getting, setGetting] = useState<number | null>(null);
  const getHeart = async () => {
    setGetting(0); localStorage.setItem('verse:voice-natural', 'true');
    const ok = await prepareNatural((p) => setGetting(p)); setGetting(null);
    if (ok) { notify('Heart is ready. She reads everything now, even offline.'); again.current(); }
    else { localStorage.setItem('verse:voice-natural', 'false'); notify("Heart didn't download. Check your connection and try again."); }
  };
  const listen = () => {
    if (listening || !main) { stopAll(); return; }
    listenFrom(place.key === chapKey ? Math.max(0, main.findIndex((v) => v.verse === place.verse)) : 0);
  };
  const setPace = (r: number) => { tap(); setRate(r); if (audioRef.current) audioRef.current.playbackRate = r; else if (reading && main) { talk.current++; stopSpeaking(); setTimeout(() => again.current(), 60); } };

  // ── The verse menu (BIB-014)
  const [sel, setSelRaw] = useState<Verse | null>(null);
  const setSel = (v: Verse | null) => { setSelRaw(v); setPanel('menu'); };
  const stdOf = (verse: number) => toStandard(version, { book, chapter, verse })[0];
  const selStd = stdOf(sel?.verse ?? 1), selId = markId(selStd), marked = bookmarks.includes(selId), selLabel = `${refLabel(pos)}:${sel?.verse ?? 1}`;
  const look = (verse: number): VerseLook => { const id = markId(stdOf(verse)), h = hueOf(marks[id], own) ?? (marks[id] ? { id: 'removed', hex: '#8E93A8' } : undefined); return { hue: h?.hex, name: h?.id, // a highlight outlives the colour it was made in
     note: !!notes[id], bookmarked: bookmarks.includes(id), reading: reading === verse }; };
  const openVerse = (verse: number, t: string) => { tap(); setSel({ verse, text: t }); };
  const toggleBookmark = () => { tap(10); play(marked ? 'toggleOff' : 'success'); setLog((l) => stamp(l, 'bookmarks', selId)); setBookmarks((b) => (marked ? b.filter((x) => x !== selId) : [...b, selId])); notify(marked ? 'Bookmark removed.' : 'Bookmarked. Find it in Saved.'); };
  const putNote = (t: string) => { setLog((l) => stamp(l, 'notes', selId)); setNotes((n) => { const x = { ...n }; if (t) x[selId] = t; else delete x[selId]; return x; }); setSel(null); notify(t ? 'Note saved.' : 'Note deleted.'); };
  const mark = (hue: string | null) => { tap(10); play(hue ? 'success' : 'toggleOff'); setLog((l) => stamp(l, 'highlights', selId)); setMarks((m) => { const n = { ...m }; if (hue) n[selId] = hue; else delete n[selId]; return n; }); setSel(null); };
  const addHue = (h: { name: string; hex: string }) => { const id = `own-${Date.now().toString(36)}`; setOwn((l) => [...l, { id, ...h }]); setLog((l) => stamp(l, 'highlight-colours', id)); notify(`${h.name} added.`); };
  const dropHue = (id: string) => { setOwn((l) => l.filter((h) => h.id !== id)); setLog((l) => stamp(l, 'highlight-colours', id)); };
  const stepSel = (d: 1 | -1) => { const next = main?.[main.findIndex((x) => x.verse === sel?.verse) + d]; if (next) { tap(); setSelRaw(next); } };
  const credit = cardCredit(version), selText = sel ? `"${sel.text.replace(/\s+/g, ' ').trim()}" ${selLabel} (${label})${credit ? `\n${credit}` : ''}` : '';
  const copy = async () => { try { await navigator.clipboard.writeText(selText); notify('Copied. Go bless a group chat.'); setSel(null); } catch { notify("This browser won't let us copy. Select the verse at the top of this menu and copy it there."); } };
  const share = async () => { const url = verseLink(location.origin, selStd, version); try { if (navigator.share) await navigator.share({ text: selText, url }); else { await navigator.clipboard.writeText(`${selText}\n${url}`); notify('Copied with its link. Paste it anywhere.'); } setSel(null); } catch { /* share sheet closed */ } };
  const [card, setCard] = useState<{ text: string; std: Ref; label: string } | null>(null);

  const events = useMemo(() => { const s = toStandard(version, { book, chapter, verse: 1 })[0]; return eventsIn(book, s.chapter).length; }, [version, book, chapter]);
  const n = notice(version), pages = o.move === 'pages' && !grid;
  const page = text === 'err' ? <div className="status-msg" role="alert"><p>This chapter didn't load. Check your connection. Chapters you've opened before still work offline.</p><button className="pace" onClick={() => { setChapters((s) => ({ ...s, [here]: undefined })); setTries((t) => t + 1); }}>Try again</button></div>
    : !text || !main ? <p className="status-msg" aria-busy="true">Turning the pages…</p>
      : grid ? <ChapterCompare version={version} others={beside} book={book} chapter={chapter} main={main} layout={layout} look={look} onOpen={openVerse} />
        : <Chapter text={text} version={version} book={book} options={o} look={look} onOpen={openVerse} />;

  return (
    <div className={`page px frame bg-cloud bible font-${o.font}${grid ? ' cmp' : ''}${focus ? ' focus-read' : ''}${o.red ? ' red' : ''}${o.numbers ? '' : ' no-nums'}`} style={{ minHeight: '100dvh', ['--rd-size' as string]: o.size, ['--rd-line' as string]: o.line, ['--rd-margin' as string]: `${o.margin}px` }}>
      <div className="art" aria-hidden="true" />
      <div className="page-inner">
        <h1 className="sr-only">{refLabel(pos)}, {versionName(version)[2]}</h1>
        <div className="brand-row"><Logo size={44} color="var(--rd-brand)" markStroke="var(--rd-brand)" /></div>
        <div className="pickers">
          <button className="pick pick-btn" aria-haspopup="dialog" aria-label={`Book and chapter: ${refLabel(pos)}. Choose another`} onClick={() => { tap(); setOpen('books'); }}><BookOpen size={19} aria-hidden="true" /><span>{refLabel(pos)}</span><ChevronDown size={18} aria-hidden="true" /></button>
          <button className="pick pick-btn pick-v" aria-haspopup="dialog" aria-label={`Version: ${versionName(version)[2]}. Choose another`} onClick={() => { tap(); setOpen('versions'); }}><span>{label}</span><ChevronDown size={18} aria-hidden="true" /></button>
          <span className="pickers-gap" />
          <button className="round" data-label="Compare" aria-pressed={compare} aria-label="Compare versions" onClick={() => setCompare(!compare)}><Icon n="compare" /></button>
          <button className="round" data-label="Text" aria-haspopup="dialog" aria-label="Text and reading options" onClick={() => { tap(); setOpen('options'); }}><Type size={21} /></button>
          <button className="round" data-label="Saved" aria-haspopup="dialog" aria-label="Saved: highlights, notes and bookmarks" onClick={() => { tap(); setOpen('saved'); }}><Library size={21} /></button>
          <button className="round" data-label="Listen" aria-pressed={listening} aria-label={listening ? 'Stop listening' : 'Listen to this chapter'} onClick={listen}><Icon n="headphones" /></button>
        </div>
        <form className="search" role="search" data-hearing={hearing} onSubmit={(e) => { e.preventDefault(); runSearch(q); }}>
          <Icon n="search" />
          <label className="sr-only" htmlFor="q">Search the Bible: a reference, words you remember, a theme or a story</label>
          <input id="q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="A verse, a theme, a story…" autoComplete="off" enterKeyHint="search" />
          {canHear() && <button type="button" className="mic" aria-pressed={hearing} aria-label={hearing ? 'Stop listening' : 'Say a verse or words to search'} onClick={ask}><Icon n="voice" /></button>}
        </form>
        <div className="quick" role="group" aria-label="More ways in">
          <button className="chip2" aria-haspopup="dialog" onClick={() => { tap(); setOpen('live'); }}><AudioLines size={16} aria-hidden="true" /> Listen for verses</button>
          <button className="chip2" aria-haspopup="dialog" onClick={() => { tap(); setOpen('parallel'); }}><Columns3 size={16} aria-hidden="true" /> {events ? `Told elsewhere too (${events})` : 'Same event, different books'}</button>
        </div>
        {asked && <Find q={asked} version={version} onGo={(r) => { openStd(r); setAsked(''); setQ(''); }} onClose={() => setAsked('')} />}
        {hits.length > 0 && <div className="maybe" role="group" aria-label="Possible matches">{hits.map((h) => <button key={h.label} className="chip2" onClick={() => { setHits([]); setQ(''); if (h.std) openStd(h.r); else openAt(h.r.book, h.r.chapter, h.r.verse); }}>{h.label}</button>)}</div>}
        {compare && <div className="cmp-tools">
          <div className="cmp-chips" role="group" aria-label="Versions to compare with, up to three">
            {beside.map((v) => <button key={v} className="chip2" aria-pressed="true" aria-label={`Take out ${versionName(v)[2]}`} onClick={() => { tap(); setOthers((l) => l.filter((x) => x !== v)); }}>{short(v)} ×</button>)}
            <button className="chip2" aria-haspopup="dialog" onClick={() => { tap(); setOpen('others'); }}>{beside.length ? 'Change versions' : 'Choose versions'}</button>
          </div>
          <Seg label="Compare" value={layout} onChange={setLayout} options={[{ id: 'stack', label: 'Verse by verse' }, { id: 'cols', label: 'Chapter by chapter' }]} />
          {!grid && <div className="ver-tabs" role="group" aria-label="Read this chapter in">{tabs.map((v) => <button key={v} aria-pressed={v === version} aria-label={versionName(v)[2]} onClick={() => { tap(); flip(v); }}>{short(v)}</button>)}</div>}
        </div>}
        {pages && main ? <Pages ref={pager} chapterKey={here} dir={info(version).dir} resetKey={`${here}${JSON.stringify(o)}`} onPast={(d) => step(d)} onPlace={(verse) => setPlace({ key: chapKey, verse })}>{page}</Pages>
          : <div className="reading-area" {...(grid && layout === 'cols' ? {} : swipe)}>{page}</div>}
        <div className="reader-foot">
          <button onClick={() => step(-1)}>‹ Previous chapter</button>
          <button onClick={() => step(1)}>Next chapter ›</button>
        </div>
        {/* The notice each version's licence asks for, beside its text (BIB-003). */}
        <footer className="notices">{(compare ? [version, ...beside] : [version]).map((v) => { const x = v === version ? n : notice(v); return <p key={v}>{x.name} · {x.licence}</p>; })}<p>Text via the Free Use Bible API{compare ? `. ${NUMBERING_SOURCE}` : ''}</p></footer>
      </div>

      <div className="care-float"><CareCard care={care} here={!sel} /></div>
      <Sheet open={!!sel} onClose={() => setSel(null)} title={sel ? selLabel : 'Verse'} icon={Highlighter} tall={panel === 'compare'}>
        {sel && panel !== 'compare' && <p className="sel-text" lang={langTag(version)} dir={info(version).dir}>{sel.text}</p>}
        {panel === 'menu' && <>
          <HuePicker now={marks[selId]} own={own} onPick={mark} onAdd={addHue} onRemove={dropHue} />
          <div className="group">
            {marks[selId] && <Row icon={Eraser} tint="rose" label="Clear the highlight" onClick={() => mark(null)} />}
            <Row icon={Headphones} tint="violet" label="Listen from here" onClick={() => { const i = main ? main.findIndex((v) => v.verse === sel?.verse) : 0; setSel(null); stopAll(); listenFrom(Math.max(0, i)); }} />
            <Row icon={marked ? BookmarkCheck : Bookmark} tint="gold" label={marked ? 'Bookmarked' : 'Bookmark'} onClick={toggleBookmark} />
            <Row icon={NotebookPen} tint="rose" label={notes[selId] ? 'Edit your note' : 'Add a note'} value={notes[selId] ? <span className="note-peek">{notes[selId]}</span> : undefined} onClick={() => { setDraft(notes[selId] ?? ''); setPanel('note'); }} />
            <Row icon={Languages} tint="ocean" label="Compare translations, links and words" onClick={() => setPanel('compare')} />
            {BOOKS.some(([b]) => b === book) && <Row icon={BookOpen} tint="gold" label="Open in Study" onClick={() => go(`/study?ref=${encodeURIComponent(refLabel(selStd))}`)} />}
            {BOOKS.some(([b]) => b === book) && <Row icon={Layers} tint="violet" label="Learn it by heart" onClick={() => { tap(10); let fresh = false; setDeck((now) => { const d = withCard(now, cardRef(selStd), toDay(new Date())); fresh = !!d; return d ?? now; }); setSel(null); notify(!kept('study:cards') ? FULL : fresh ? 'Added to your memory cards in Study.' : "You've already got that one."); }} />}
            <Row icon={ImageIcon} tint="rose" label="Make a card" onClick={() => { setCard({ text: sel!.text, std: selStd, label: selLabel }); setSel(null); setOpen('card'); }} />
            <Row icon={Copy} tint="violet" label="Copy" onClick={copy} />
            <Row icon={Share2} tint="ocean" label="Share" onClick={share} />
          </div>
        </>}
        <CareCard care={care} />
        {panel === 'note' && <div className="note-edit">
          <label htmlFor="note" className="sr-only">Your note on this verse</label>
          <textarea id="note" autoFocus rows={5} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="What's this verse saying to you?" />
          <div className="note-actions">
            <button className="pace" onClick={() => setPanel('menu')}><ChevronLeft size={16} aria-hidden="true" /> Back</button>
            {notes[selId] && <button className="pace" onClick={() => putNote('')}>Delete</button>}
            <button className="btn-sunset" onClick={() => { play('success'); putNote(draft.trim()); }}>Save note</button>
          </div>
          <p className="set-hint">Notes stay on this phone unless you turn on Back up and sync in You.</p>
        </div>}
        {panel === 'compare' && sel && <VersePage version={version} book={book} chapter={chapter} verse={sel.verse} canPrev={!!main && main[0]?.verse !== sel.verse} canNext={!!main && main[main.length - 1]?.verse !== sel.verse} onStep={stepSel} onBack={() => setPanel('menu')} onGo={(r) => { setSel(null); openStd(r); }} onRead={(v) => { const n = sel.verse; setSel(null); changeVersion(v); jump.current = carry(version, v, { book, chapter, verse: n }).verse; }} onStudy={() => go(`/study?ref=${encodeURIComponent(refLabel(selStd))}`)} />}
      </Sheet>
      <BookSheet open={open === 'books'} onClose={() => setOpen(null)} version={version} canon={canon} setCanon={setCanon} pos={pos} onGo={openAt} />
      <VersionSheet open={open === 'versions'} onClose={() => setOpen(null)} version={version} book={book} onPick={changeVersion} />
      <VersionSheet open={open === 'others'} onClose={() => setOpen(null)} version={version} book={book} many={others} onPick={(v) => setOthers((l) => (l.includes(v) ? l.filter((x) => x !== v) : [...l.filter((x) => x !== version && hasBook(x, book)), v].slice(-3)))} />
      <OptionsSheet open={open === 'options'} onClose={() => setOpen(null)} o={o} set={(p) => setOptions({ ...o, ...p })} focus={focus} setFocus={setFocus} />
      <SavedSheet open={open === 'saved'} onClose={() => setOpen(null)} saved={{ marks, notes, bookmarks, own }} version={version} onGo={(id) => { const r = readId(id); if (r) openStd(r); }} />
      <LiveSheet open={open === 'live'} onClose={() => setOpen(null)} version={version} onGo={openStd} />
      <ParallelSheet open={open === 'parallel'} onClose={() => setOpen(null)} version={version} book={book} chapter={stdOf(1).chapter} onGo={openStd} />
      <CardSheet open={open === 'card' && !!card} onClose={() => setOpen(null)} text={card?.text ?? ''} std={card?.std ?? selStd} label={card?.label ?? ''} version={version} />
      <MicSheet open={open === 'mic'} onClose={() => setOpen(null)} onYes={() => { setSpeechOk(true); noticeGiven(); setOpen(null); hear(); }} />
      <Sheet open={open === 'sleep'} onClose={() => setOpen(null)} title="Stop reading after" icon={Moon}><div className="canon sleep" role="radiogroup" aria-label="Stop reading after">{SLEEP.map(([m, l]) => <button key={m} role="radio" aria-checked={sleep === m} onClick={() => { tap(); setSleep(m); setOpen(null); notify(m ? `Reading on through the chapters for ${l.replace('1 hour', 'an hour')}.` : 'Stopping at the end of this chapter.'); }}><b>{l}</b></button>)}</div></Sheet>
      {listening && <div className="listen-bar" role="group" aria-label="Listening">
        <Gauge size={18} aria-hidden="true" />
        <span className="sr-only" id="pace">Reading pace</span>
        {([[0.7, 'Slow'], [0.86, 'Calm'], [1, 'Normal'], [1.2, 'Brisk']] as [number, string][]).map(([r, l]) => <button key={l} className="pace" aria-pressed={rate === r} aria-describedby="pace" onClick={() => setPace(r)}>{l}</button>)}
        {langTag(version) === 'en' && !(naturalOn() && naturalReady()) && <button className="pace heart" disabled={getting !== null} onClick={getHeart} aria-label="Use the Heart voice everywhere. One-time 90 MB download">{getting !== null ? `${Math.round(getting * 100)}%` : 'Heart'}</button>}
        <button className="pace" aria-haspopup="dialog" aria-label={`Sleep timer: ${SLEEP.find(([m]) => m === sleep)![1]}`} onClick={() => setOpen('sleep')}><Moon size={18} aria-hidden="true" />{sleep > 0 && <span> {sleep}m</span>}</button>
        <button className="pace stop" onClick={stopAll}>Stop</button>
      </div>}
    </div>
  );
}
