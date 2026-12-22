// One verse, looked at from every side (BIB-020, BIB-021, BIB-024; user, 22 Dec 2026: "Bible Hub has the verse by verse
// comparison that I want us to model after"). Every version, the verses around it, the verses it points to with their words
// written out, the same event elsewhere, its themes and the original words. All of it from the open sources named on screen.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { BookOpen } from 'lucide-react';
import { getChapter, refLabel, type Ref, type Verse, type VersionId } from '../../lib/bible';
import { info, langTag, short } from '../../lib/scripture/catalog';
import { toNative, toStandard } from '../../lib/scripture/numbering';
import { eventsIn, passageLabel, PARALLEL_SOURCE, within } from '../../lib/scripture/parallels';
import { loadThemes, readRefs, themesOf } from '../../lib/scripture/themes';
import { connections, CROSSREF_SOURCE, INTERLINEAR_SOURCE, interlinear, isRtl, langName, langTag as wordLang, lexicon, LEXICON_SOURCE, strength, type Entry, type Link, type Word } from '../../lib/study/original';
import { tap } from '../../ui/kit';
import { VerseCompare } from './Compare';
import { More, RefHit } from './Find';

type Props = { version: VersionId; book: string; chapter: number; verse: number; canPrev: boolean; canNext: boolean; onStep: (d: 1 | -1) => void; onBack: () => void; onGo: (r: Ref) => void; onRead: (v: VersionId) => void; onStudy: () => void };
/** Load something for this verse; `null` while it loads, 'err' when it can't. */
function useLoad<T>(key: string, get: () => Promise<T>): T | 'err' | null {
  const [got, setGot] = useState<{ key: string; x: T | 'err' } | null>(null);
  useEffect(() => { let live = true; get().then((x) => { if (live) setGot({ key, x }); }, () => { if (live) setGot({ key, x: 'err' }); }); return () => { live = false; }; }, [key]);
  return got?.key === key ? got.x : null;
}
const Wait = ({ x, none }: { x: unknown; none: string }) => (x === null ? <p aria-busy="true">Loading…</p> : <p className="gap">{x === 'err' ? 'This didn’t load. Check your connection.' : none}</p>);
const jumpTo = (id: string) => { tap(); const el = document.getElementById(id); el?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); el?.focus({ preventScroll: true }); };

export function VersePage(p: Props) {
  const { version, book, chapter, verse, onGo } = p; const std = toStandard(version, { book, chapter, verse })[0], key = refLabel(std);
  const near = useLoad<Verse[]>(`${version}:${book}:${chapter}`, () => getChapter(book, chapter, version));
  const links = useLoad<Link[]>(key, async () => (await connections(std.book, std.chapter))[std.verse] ?? []);
  const b = toNative('bsb', std)[0]; const words = useLoad<Word[]>(key, async () => (await interlinear(b.book, b.chapter))[b.verse] ?? []);
  const themes = useLoad<{ names: string[]; open: Record<string, string> }>(key, async () => { const [, open] = await loadThemes(); return { names: themesOf(open, std), open }; });
  const events = useMemo(() => eventsIn(std.book, std.chapter).filter((e) => e.passages.some((x) => x.book === std.book && within(x, std.chapter, std.verse))), [key]);
  const [theme, setTheme] = useState(''); useEffect(() => setTheme(''), [key]);
  const parts: [string, string][] = [['vp-versions', 'Versions'], ['vp-around', 'Around it'], ['vp-links', 'Cross references'], ...(events.length ? [['vp-events', 'Told elsewhere'] as [string, string]] : []), ['vp-words', 'Original words'], ['vp-themes', 'Themes']];
  return <div className="verse-page">
    <nav className="vp-jump" aria-label="On this page">{parts.map(([id, l]) => <button key={id} className="chip2" onClick={() => jumpTo(id)}>{l}</button>)}</nav>
    <VerseCompare {...p}>
      <Sec id="vp-around" title="Around it">
        {Array.isArray(near) ? <div className="context" lang={langTag(version)} dir={info(version).dir}>{near.filter((x) => Math.abs(x.verse - verse) <= 3).map((x) => <p key={x.verse} className={x.verse === verse ? 'here' : undefined}><sup>{x.verse}</sup>{x.text}</p>)}</div> : <Wait x={near} none="" />}
      </Sec>
      <Sec id="vp-links" title="Cross references" src={CROSSREF_SOURCE}>
        {Array.isArray(links) && links.length ? <More key={key} name="cross references" items={links} render={(l) => <RefHit key={`${l.book}${l.chapter}:${l.verse}`} r={{ book: l.book, chapter: l.chapter, verse: l.verse, ...(l.endVerse && l.endVerse > l.verse ? { verseEnd: l.endVerse } : {}) }} title={<small>{strength(l.votes)}</small>} version={version} onGo={onGo} />} /> : <Wait x={links} none="No cross references are listed for this verse." />}
      </Sec>
      {events.length > 0 && <Sec id="vp-events" title="Told elsewhere" src={PARALLEL_SOURCE}>{events.map((e) => <div key={e.id}><h4>{e.title}</h4><ol>{e.passages.filter((x) => !(x.book === std.book && within(x, std.chapter, std.verse))).map((x) => <RefHit key={passageLabel(x)} r={{ book: x.book, chapter: x.chapter, verse: x.verse }} version={version} onGo={onGo} />)}</ol></div>)}</Sec>}
      <Sec id="vp-words" title="Original words" src={`${INTERLINEAR_SOURCE} ${LEXICON_SOURCE}`}>
        {Array.isArray(words) && words.length ? <Words key={key} words={words} /> : <Wait x={words} none="There is no word list for this verse." />}
        <button className="pace" onClick={() => { tap(); p.onStudy(); }}><BookOpen size={16} aria-hidden="true" /> Go deeper in Study</button>
      </Sec>
      <Sec id="vp-themes" title="Themes" src="Themes: OpenBible.info (CC BY 4.0).">
        {themes && themes !== 'err' && themes.names.length ? <><div className="vp-themes">{themes.names.map((n) => <button key={n} className="chip2" aria-pressed={theme === n} onClick={() => { tap(); setTheme(theme === n ? '' : n); }}>{n}</button>)}</div>
          {theme && <More key={theme} name={`verses about ${theme}`} items={readRefs(themes.open[theme])} render={(r, i) => <RefHit key={i} r={r} version={version} onGo={onGo} />} />}</> : <Wait x={themes} none="No theme lists this verse yet." />}
      </Sec>
      <p className="set-hint">Verses here open in {short(version)}.</p>
    </VerseCompare>
  </div>;
}
function Sec({ id, title, src, children }: { id: string; title: string; src?: string; children: ReactNode }) { return <section className="find-part found-in" aria-labelledby={id}><h3 id={id} tabIndex={-1}>{title}</h3>{children}{src && <p className="src">{src}</p>}</section>; }

function Words({ words }: { words: Word[] }) {
  const [at, setAt] = useState<Word | null>(null), [entry, setEntry] = useState<Entry | null | 'wait'>(null);
  useEffect(() => { if (!at) return; let live = true; setEntry('wait'); lexicon(at.strongs).then((e) => { if (live) setEntry(e); }, () => { if (live) setEntry(null); }); return () => { live = false; }; }, [at]);
  return <><p className="set-hint">{langName(words[0].language)}, in its own order. Tap a word for its meaning.</p>
    <div className="vp-words" dir={isRtl(words[0].language) ? 'rtl' : 'ltr'}>{words.map((w) => <button key={w.pos} aria-pressed={at?.pos === w.pos} onClick={() => { tap(); setAt(at?.pos === w.pos ? null : w); }}><b lang={wordLang(w.language)}>{w.text}</b><i dir="ltr">{w.translit}</i><span dir="ltr">{w.gloss || '–'}</span></button>)}</div>
    {at && <div className="vp-word" role="status"><b>{at.translit}</b> {at.parsingFull || at.parsing}{at.strongs && ` · Strong’s ${at.strongs}`}<br />{entry === 'wait' ? 'Looking it up…' : entry ? <>{entry.lemma}: {entry.gloss}</> : 'No dictionary entry for this word.'}</div>}</>;
}
