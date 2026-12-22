// Search results (BIB-030 to BIB-034): every likely match, ranked, each with its version and the verses around it. Three ways
// of looking run side by side: by the words, by theme, and by what happened in the story.
import { useEffect, useState, type ReactNode } from 'react';
import { Download } from 'lucide-react';
import { getChapter, refLabel, VERSIONS, type Ref, type VersionId } from '../../lib/bible';
import { downloadTranslation, isDownloaded, loadTranslation, searchIn, type Hit } from '../../lib/offlineBible';
import { hasBook, info, langTag, mayMatch, short, versionWith } from '../../lib/scripture/catalog';
import { findStories, findWords, getStoryModel, matchable, storyReady, STORY_SOURCE, type Story } from '../../lib/scripture/find';
import type { Match } from '../../lib/scripture/fuzzy';
import { toNative, toStandard } from '../../lib/scripture/numbering';
import { findThemes, THEME_SOURCE, type Theme } from '../../lib/scripture/themes';
import { notify, tap } from '../../ui/kit';

export type GoTo = (std: Ref) => void;
const LIST = 5;
/** A reference in standard numbering, shown in the version being read. */
export function RefHit({ r, version, title, text, label, onGo }: { r: Ref; version: VersionId; title?: ReactNode; text?: string; label?: string; onGo: GoTo }) {
  const v = versionWith(r.book, version) ?? version; const at = toNative(v, { book: r.book, chapter: r.chapter, verse: r.verse ?? 1 })[0];
  const [near, setNear] = useState<{ verse: number; text: string }[] | null>(null), [open, setOpen] = useState(false), [failed, setFailed] = useState(false);
  const key = `${v}${r.book}${r.chapter}:${r.verse}`;
  useEffect(() => { if (text && !open) return; let live = true; getChapter(at.book, at.chapter, v).then((l) => { if (live) setNear(l); }, () => { if (live) setFailed(true); }); return () => { live = false; }; }, [key, open, !!text]);
  const words = text ?? near?.find((x) => x.verse === at.verse)?.text;
  const around = near?.filter((x) => Math.abs(x.verse - at.verse) <= 2);
  return <li>
    <button className="hit" onClick={() => onGo(r)}><b>{refLabel(r)} <span className="hit-v">{label ?? short(v)}</span>{title && <span className="hit-t">{title}</span>}</b><span {...(words ? { lang: langTag(v), dir: info(v).dir } : {})}>{words ?? (failed ? 'Open it to read it. The words need a connection.' : 'Loading…')}</span></button>
    <button className="around" aria-expanded={open} aria-label={`${open ? 'Hide' : 'Show'} the verses around ${refLabel(r)}`} onClick={() => { tap(); setOpen(!open); }}>{open ? 'Hide the verses around it' : 'Verses around it'}</button>
    {open && <div className="context" lang={langTag(v)} dir={info(v).dir}>{around?.map((x) => <p key={x.verse} className={x.verse === at.verse ? 'here' : undefined}><sup>{x.verse}</sup>{x.text}</p>) ?? <p>{failed ? 'These need a connection.' : 'Loading…'}</p>}</div>}
  </li>;
}
function Part({ title, children, note }: { title: string; children: ReactNode; note?: string }) { return <section className="find-part"><h3>{title}</h3>{children}{note && <p className="src">{note}</p>}</section>; }
export function More<T>({ items, render, name }: { items: T[]; render: (x: T, i: number) => ReactNode; name: string }) {
  const [n, setN] = useState(LIST);
  return <><ol>{items.slice(0, n).map(render)}</ol>{items.length > n && <button className="around" aria-label={`Show more ${name}`} onClick={() => { tap(); setN(n + 10); }}>Show {Math.min(10, items.length - n)} more</button>}</>;
}

export function Find({ q, version, onGo, onClose }: { q: string; version: VersionId; onGo: GoTo; onClose: () => void }) {
  const [words, setWords] = useState<Match[] | null>(null), [exact, setExact] = useState<{ hits: Hit[]; total: number } | null>(null);
  const [themes, setThemes] = useState<Theme[] | null>(null), [stories, setStories] = useState<Story[] | null>(null);
  const [ready, setReady] = useState(storyReady), [pull, setPull] = useState<{ what: 'bible' | 'story'; p: number } | null>(null), [kept, setKept] = useState(0), [broke, setBroke] = useState(false);
  const versions = matchable(version), own = isDownloaded(version), get = mayMatch(version) ? version : 'kjv';
  useEffect(() => { let live = true; setWords(null); setBroke(false); if (versions.length) findWords(q, versions).then((m) => { if (live) setWords(m); }, () => { if (live) { setWords([]); setBroke(true); } }); return () => { live = false; }; }, [q, versions.join()]);
  useEffect(() => { let live = true; setExact(null); if (own) loadTranslation(version).then((d) => { if (live && d) setExact(searchIn(d, q)); }); return () => { live = false; }; }, [q, version, own, kept]);
  useEffect(() => { let live = true; setThemes(null); findThemes(q).then((t) => { if (live) setThemes(t); }, () => { if (live) setThemes([]); }); return () => { live = false; }; }, [q]);
  useEffect(() => { let live = true; setStories(null); findStories(q, ready).then((s) => { if (live) setStories(s); }, () => { if (live) setStories([]); }); return () => { live = false; }; }, [q, ready]);
  const bible = async () => { setPull({ what: 'bible', p: 0 }); const ok = await downloadTranslation(get, (p) => setPull({ what: 'bible', p })); setPull(null); setKept((n) => n + 1); notify(ok ? `${short(get)} is on your phone now. It reads offline too.` : 'The download didn’t finish. Check your connection and try again.'); };
  const story = async () => { setPull({ what: 'story', p: 0 }); const ok = await getStoryModel((p) => setPull({ what: 'story', p })); setPull(null); setReady(ok); if (!ok) notify('That didn’t download. Check your connection and try again.'); };

  const wordPart = <Part key="w" title="By the words">
    {!versions.length ? <div className="found-offer"><p>To match half-remembered words, {short(get)} needs to be on your phone: one download, about 7 MB. Then it works offline, and what you search for stays with you.</p>
      <button className="btn-sunset" disabled={!!pull} onClick={bible}><Download size={18} aria-hidden="true" /> {pull?.what === 'bible' ? `Downloading ${Math.round(pull.p * 100)}%` : `Download ${short(get)}`}</button></div>
      : words === null ? <p aria-busy="true">Looking through {versions.map(short).join(', ')}…</p>
        : words.length ? <More name="verses by the words" items={words} render={(m) => { const v = VERSIONS.find(([, s]) => s === m.v)![0]; const r = toStandard(v, m)[0]; return <RefHit key={`${m.book}${m.chapter}:${m.verse}`} r={r} version={v} text={m.text} label={m.v} onGo={onGo} />; }} />
          : <p>{broke ? 'The search stopped before it finished. Try again.' : 'No verse comes close. Try other words, or tell the story instead.'}</p>}
    {exact && exact.total > 0 && q.trim().split(/\s+/).length < 7 && <details className="exact"><summary>{exact.total.toLocaleString()} {exact.total === 1 ? 'verse has' : 'verses have'} every one of these words in {short(version)}</summary>
      <More name="verses with every word" items={exact.hits} render={(h) => <RefHit key={`${h.book}${h.chapter}:${h.verse}`} r={toStandard(version, h)[0]} version={version} text={h.text} onGo={onGo} />} />{exact.total > exact.hits.length && <p className="src">The first {exact.hits.length} are listed.</p>}</details>}
  </Part>;
  const themePart = themes && themes.length > 0 && <Part key="t" title="By theme" note={THEME_SOURCE}>
    {themes.map((t) => <details key={t.source + t.name} className="theme" open={t === themes[0]}><summary>{t.name} <small>{t.source === 'nave' ? 'Nave’s Topical Bible' : 'OpenBible.info'}</small></summary>
      {t.groups.map((g) => <ThemeGroup key={g.title} title={g.title} refs={g.refs.filter((r) => hasBook(version, r.book) || r.book)} version={version} onGo={onGo} folded={t.groups.length > 1} />)}
      {!!t.see?.length && <p className="src">See also: {t.see.map((s) => s[0] + s.slice(1).toLowerCase()).join(', ')}</p>}</details>)}
  </Part>;
  const storyPart = <Part key="s" title="By what happened" note={stories?.length ? STORY_SOURCE : undefined}>
    {stories === null ? <p aria-busy="true">Thinking through the stories…</p> : stories.length > 0 ? <More name="stories" items={stories} render={(s) => <RefHit key={`${s.book}${s.chapter}:${s.verse}`} r={{ book: s.book, chapter: s.chapter, verse: s.verse, ...(s.verseEnd > s.verse ? { verseEnd: s.verseEnd } : {}) }} title={s.title} version={version} onGo={onGo} />} />
      : <p>{ready ? 'No story comes close to that. Try saying who was there, or what they did.' : 'No story has those words.'}</p>}
    {!ready && <div className="found-offer"><p>Want to tell it your own way, like “the short man who climbed a tree”? One download, about 27 MB from Hugging Face and jsDelivr, helps your phone match by meaning, even offline. Your words never leave it.</p>
      <button className="btn-sunset" disabled={!!pull} onClick={story}><Download size={18} aria-hidden="true" /> {pull?.what === 'story' ? `Downloading ${Math.round(pull.p * 100)}%` : 'Match by meaning'}</button></div>}
  </Part>;
  const topical = !!themes?.length && q.trim().split(/\s+/).length <= 3 || /\b(about|on)\b/i.test(q) && !!themes?.length;
  return <section className="found" aria-label="Search results"><p className="sr-only" role="status">{words || themes ? 'Results are ready.' : 'Searching.'}</p>
    <div className="found-head"><h2>“{q}”</h2><button className="found-close" onClick={onClose}>Close results</button></div>
    {topical ? [themePart, wordPart, storyPart] : [wordPart, storyPart, themePart]}
  </section>;
}
/** Nave's lists run long, so each heading opens on its own and only then are its verses fetched. */
function ThemeGroup({ title, refs, version, onGo, folded }: { title: string; refs: Ref[]; version: VersionId; onGo: GoTo; folded: boolean }) {
  const [open, setOpen] = useState(!folded);
  return <div className="theme-group">{folded && <button className="around" aria-expanded={open} onClick={() => { tap(); setOpen(!open); }}>{title || 'General'} ({refs.length})</button>}{open && <More name={`verses for ${title}`} items={refs} render={(r, i) => <RefHit key={i} r={r} version={version} onGo={onGo} />} />}</div>;
}
