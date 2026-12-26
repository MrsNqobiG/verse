// The reader's sheets: books, versions, reading options and everything saved (BIB-001, 003, 005, 007, 010 to 012, 035).
import { useEffect, useState } from 'react';
import { BookOpen, Check, ChevronLeft, Download, FileDown, Library, Minus, Plus, Ruler, Trash2, Type } from 'lucide-react';
import { BOOKS, getChapter, refLabel, type VersionId } from '../../lib/bible';
import { downloadTranslation, isDownloaded, removeTranslation } from '../../lib/offlineBible';
import { byLanguage, CANONS, CANON_SOURCE, chaptersOf, firstChapter, extraBooks, hasBook, notice, short, versionName, versionWith, type Canon } from '../../lib/scripture/catalog';
import { allHues, exportMarks, hueOf, inOrder, readId, type Hue, type Saved } from '../../lib/scripture/marks';
import { toNative } from '../../lib/scripture/numbering';
import { GAPS, LINES, MARGINS, SIZES, stepSize, type ReadOptions } from '../../lib/scripture/options';
import { A11Y, type ThemeChoice } from '../../lib/theme';
import { usePersist } from '../../lib/store';
import { notify, Row, Seg, Sheet, tap } from '../../ui/kit';

/** Book → chapter → verse (BIB-010, BIB-035). The chapter opens as soon as it is chosen; the verse is an extra step. */
export function BookSheet({ open, onClose, version, canon, setCanon, pos, onGo }: { open: boolean; onClose: () => void; version: VersionId; canon: Canon; setCanon: (c: Canon) => void; pos: { book: string; chapter: number }; onGo: (book: string, chapter: number, verse?: number, v?: VersionId) => void }) {
  const [book, setBook] = useState(''), [chapter, setChapter] = useState(0), [verses, setVerses] = useState<number[] | null>(null);
  useEffect(() => { if (open) { setBook(''); setChapter(0); } }, [open]);
  const v = book ? versionWith(book, version) ?? version : version;
  useEffect(() => { if (!book || !chapter) return; let live = true; setVerses(null); getChapter(book, chapter, v).then((l) => { if (live) setVerses(l.map((x) => x.verse)); }, () => { if (live) setVerses([]); }); return () => { live = false; }; }, [book, chapter, v]);
  const pick = (b: string) => { tap(); if (chaptersOf(versionWith(b, version) ?? version, b) === 1) choose(b, 1); else { setBook(b); setChapter(0); } };
  const choose = (b: string, c: number) => { tap(); setBook(b); setChapter(c); onGo(b, c, undefined, versionWith(b, version) ?? version); };
  const group = (t: string, list: string[]) => list.length > 0 && <section key={t} className="book-pick"><h3>{t}</h3>
    <div className="book-grid">{list.map((b) => { const w = hasBook(version, b) ? null : versionWith(b, version); return <button key={b} aria-current={b === pos.book ? 'true' : undefined} onClick={() => pick(b)}>{b}{w && <small>in {short(w)}</small>}</button>; })}</div></section>;
  return <Sheet open={open} onClose={onClose} title={book ? (chapter ? refLabel({ book, chapter }) : book) : 'Choose a book'} icon={Library} tall>
    {!book && <>
      {group('Old Testament', BOOKS.slice(0, 39).map(([b]) => b))}
      {group('Books some churches also read', extraBooks(canon))}
      {group('New Testament', BOOKS.slice(39).map(([b]) => b))}
      <section className="book-pick"><h3 id="canon">Which Bible does your church read?</h3>
        <div className="canon" role="radiogroup" aria-labelledby="canon">{CANONS.map(([id, name, about]) => <button key={id} role="radio" aria-checked={canon === id} onClick={() => { tap(); setCanon(id); }}><b>{name}</b><span>{about}</span></button>)}</div>
        <p className="set-hint">{CANON_SOURCE}</p></section>
    </>}
    {book && <section className="book-pick">
      <button className="pace" onClick={() => { if (chapter && chaptersOf(v, book) > 1) setChapter(0); else { setBook(''); setChapter(0); } }}><ChevronLeft size={16} aria-hidden="true" /> {chapter && chaptersOf(v, book) > 1 ? 'All chapters' : 'All books'}</button>
      {v !== version && <p className="set-hint">{short(version)} doesn’t have {book}, so it opens in {versionName(v)[2]}.</p>}
      {!chapter ? <div className="ch-grid">{Array.from({ length: chaptersOf(v, book) - firstChapter(v, book) + 1 }, (_, i) => i + firstChapter(v, book)).map((c) => <button key={c} aria-label={`${book} ${c}`} aria-current={book === pos.book && c === pos.chapter ? 'true' : undefined} onClick={() => choose(book, c)}>{c}</button>)}</div>
        : <><button className="btn-sunset wide" onClick={onClose}>Read from the start</button>
          <h3>Or go to a verse</h3>
          {verses === null ? <p className="set-hint" aria-busy="true">Counting verses…</p> : <div className="ch-grid">{verses.map((n) => <button key={n} aria-label={`Verse ${n}`} onClick={() => { tap(); onGo(book, chapter, n, v); onClose(); }}>{n}</button>)}</div>}</>}
    </section>}
  </Sheet>;
}

/** Every version, by language, with its licence and a way to keep it on the phone (BIB-001, BIB-003, BIB-007). `many`
 *  turns the same list into the choice for Compare. */
export function VersionSheet({ open, onClose, version, book, onPick, many }: { open: boolean; onClose: () => void; version: VersionId; book: string; onPick: (v: VersionId) => void; many?: VersionId[] }) {
  const [busy, setBusy] = useState<{ v: VersionId; p: number } | null>(null), [, redraw] = useState(0);
  const get = async (v: VersionId) => { setBusy({ v, p: 0 }); const ok = await downloadTranslation(v, (p) => setBusy({ v, p })); setBusy(null); notify(ok ? `${short(v)} is on your phone now. Every chapter works offline.` : 'The download didn’t finish. Check your connection and try again.'); };
  const drop = async (v: VersionId) => { await removeTranslation(v); redraw((n) => n + 1); notify(`${short(v)} is off your phone. You can still read it online.`); };
  return <Sheet open={open} onClose={onClose} title={many ? 'Compare with, up to three' : 'Choose a version'} icon={BookOpen} tall>
    {byLanguage().map(([lang, vs]) => <section key={lang} className="ver-group"><h3>{lang}</h3><ul>{vs.filter((v) => !many || v !== version).map((v) => {
      const n = notice(v), on = many ? many.includes(v) : v === version, kept = isDownloaded(v), has = hasBook(v, book);
      return <li key={v}>
        <button className="ver" aria-pressed={on} disabled={!!many && !has} onClick={() => { tap(); onPick(v); if (!many) onClose(); }}>
          <span className="ver-short">{short(v)}</span><span className="ver-name"><b>{n.name}</b><small>{!has ? `No ${book}. ` : ''}{n.licence}</small></span>{on && <Check size={18} aria-hidden="true" />}</button>
        {!many && (busy?.v === v ? <span className="ver-busy" role="status">{Math.round(busy.p * 100)}%</span>
          : kept ? <button className="icon-btn" aria-label={`Remove ${short(v)} from this phone`} onClick={() => drop(v)}><Trash2 size={18} /></button>
            : <button className="icon-btn" aria-label={`Download ${short(v)} to read offline`} disabled={!!busy} onClick={() => get(v)}><Download size={18} /></button>)}
      </li>; })}</ul></section>)}
    <p className="set-hint sheet-note">Each download is about 7 MB and works with no signal. Texts come from the Free Use Bible API, each under the licence shown.</p>
    {many && <div className="sheet-foot"><button className="btn-sunset" onClick={onClose}>Done</button></div>}
  </Sheet>;
}

const THEMES: { id: ThemeChoice; label: string }[] = [{ id: 'auto', label: 'Auto' }, { id: 'light', label: 'Light' }, { id: 'sepia', label: 'Sepia' }, { id: 'dark', label: 'Dark' }];
/** Reading options (BIB-011). */
export function OptionsSheet({ open, onClose, o, set, focus, setFocus }: { open: boolean; onClose: () => void; o: ReadOptions; set: (p: Partial<ReadOptions>) => void; focus: boolean; setFocus: (f: boolean) => void }) {
  const [prefs, setPrefs] = usePersist('a11y', A11Y);
  return <Sheet open={open} onClose={onClose} title="Reading options" icon={Type} tall>
    <div className="read-opts">
      <h3>Theme</h3><Seg label="Theme" value={prefs.theme} onChange={(theme) => setPrefs({ ...prefs, theme })} options={THEMES} />
      {!prefs.easy && <><h3>Lettering</h3><Seg label="Font" value={o.font} onChange={(font) => set({ font })} options={[{ id: 'sans', label: 'Clean' }, { id: 'serif', label: 'Bookish' }, { id: 'easy', label: 'Easy read' }]} /></>}
      <div className="size-row"><span id="rs">Text size</span><button className="icon-btn" aria-label="Smaller text" disabled={o.size === SIZES[0]} onClick={() => { tap(); set({ size: stepSize(o.size, -1) }); }}><Minus size={18} /></button><output aria-labelledby="rs">{Math.round(o.size * 100)}%</output><button className="icon-btn" aria-label="Bigger text" disabled={o.size === SIZES[SIZES.length - 1]} onClick={() => { tap(); set({ size: stepSize(o.size, 1) }); }}><Plus size={18} /></button></div>
      <h3>Space between letters</h3><Seg label="Letter spacing" value={String(o.gap)} onChange={(x) => set({ gap: Number(x) })} options={GAPS.map(([n, label]) => ({ id: String(n), label }))} />
      <h3>Space between lines</h3><Seg label="Line spacing" value={String(o.line)} onChange={(x) => set({ line: Number(x) })} options={LINES.map(([n, label]) => ({ id: String(n), label }))} />
      <h3>Margins</h3><Seg label="Margins" value={String(o.margin)} onChange={(x) => set({ margin: Number(x) })} options={MARGINS.map(([n, label]) => ({ id: String(n), label }))} />
      <h3>Layout</h3><Seg label="Layout" value={o.layout} onChange={(layout) => set({ layout })} options={[{ id: 'verse', label: 'A line per verse' }, { id: 'paragraph', label: 'Paragraphs' }]} />
      <h3>Moving through a chapter</h3><Seg label="Scroll or turn pages" value={o.move} onChange={(move) => set({ move })} options={[{ id: 'scroll', label: 'Scroll' }, { id: 'pages', label: 'Turn pages' }]} />
    </div>
    <div className="group">
      <Row icon={Ruler} label="Reading ruler" sw={{ on: o.ruler, set: (ruler) => set({ ruler }) }} />
      <Row icon={Type} label="Easy-read letters on every screen" sw={{ on: !!prefs.easy, set: (easy) => setPrefs({ ...prefs, easy }) }} />
      <Row icon={Type} label="Verse numbers" sw={{ on: o.numbers, set: (numbers) => set({ numbers }) }} />
      <Row icon={Type} label="Section headings" sw={{ on: o.headings, set: (headings) => set({ headings }) }} />
      <Row icon={Type} label="Words of Jesus in red" sw={{ on: o.red, set: (red) => set({ red }) }} />
      <Row icon={Type} label="Focus: just the words" sw={{ on: focus, set: setFocus }} />
    </div>
    <p className="set-hint sheet-note">The ruler stays put while you scroll. Move it up or down a line with its two arrows. Headings and red letters show in versions whose translators marked them. Your theme choice carries to the other paper pages in the app.</p>
  </Sheet>;
}

/** Highlight colours: the four that come with the app and the reader's own (BIB-012). */
export function HuePicker({ now, own, onPick, onAdd, onRemove }: { now?: string; own: Hue[]; onPick: (id: string) => void; onAdd: (h: { name: string; hex: string }) => void; onRemove: (id: string) => void }) {
  const [adding, setAdding] = useState(false), [name, setName] = useState(''), [hex, setHex] = useState('#7EC4CF');
  return <><div className="hues" role="group" aria-label="Highlight colour">
    {allHues(own).map((h) => <button key={h.id} className="hue" aria-pressed={now === h.id} onClick={() => onPick(h.id)}><span aria-hidden="true" style={{ background: h.hex }} />{h.name}</button>)}
    <button className="hue" aria-expanded={adding} onClick={() => { tap(); setAdding(!adding); }}><span className="none" aria-hidden="true"><Plus size={18} /></span>New</button></div>
    {adding && <form className="hue-new" onSubmit={(e) => { e.preventDefault(); onAdd({ name: name.trim() || 'My colour', hex }); setName(''); setAdding(false); }}>
      <label>Colour <input type="color" value={hex} onChange={(e) => setHex(e.target.value)} /></label>
      <label className="grow">What it means to you <input className="field2" value={name} maxLength={16} onChange={(e) => setName(e.target.value)} placeholder="Promises" /></label>
      <button className="btn-sunset">Add colour</button>
      {own.length > 0 && <ul className="hue-own">{own.map((h) => <li key={h.id}>{h.name}<button type="button" className="icon-btn" aria-label={`Remove the colour ${h.name}`} onClick={() => onRemove(h.id)}><Trash2 size={16} /></button></li>)}</ul>}
    </form>}</>;
}

export function SavedSheet({ open, onClose, saved, version, onGo }: { open: boolean; onClose: () => void; saved: Saved; version: VersionId; onGo: (id: string) => void }) {
  const [tab, setTab] = useState<'marks' | 'notes' | 'bookmarks'>('marks'), [busy, setBusy] = useState(false);
  const { marks, notes, bookmarks, own } = saved; const ids = inOrder(tab === 'marks' ? Object.keys(marks) : tab === 'notes' ? Object.keys(notes) : bookmarks).filter(readId);
  const any = Object.keys(marks).length + Object.keys(notes).length + bookmarks.length;
  const out = async () => {
    setBusy(true); const words = new Map<string, string>();
    // The verse's words are added where they load; a missing one never stops the file.
    for (const id of new Set([...Object.keys(marks), ...Object.keys(notes), ...bookmarks])) { const r = readId(id); if (!r || !hasBook(version, r.book)) continue; const n = toNative(version, r)[0]; const t = await getChapter(n.book, n.chapter, version).then((l) => l.find((x) => x.verse === n.verse)?.text, () => undefined); if (t) words.set(id, t.replace(/\s+/g, ' ')); }
    const url = URL.createObjectURL(new Blob([exportMarks(saved, (id) => words.get(id), short(version), notice(version).licence)], { type: 'text/markdown' }));
    const a = document.createElement('a'); a.href = url; a.download = 'my-bible-notes.md'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); setBusy(false); notify('Saved to your downloads. It opens in any text app.');
  };
  return <Sheet open={open} onClose={onClose} title="Saved" icon={Library} tall>
    <Seg label="Show" value={tab} onChange={setTab} options={[{ id: 'marks', label: `Highlights ${Object.keys(marks).length}` }, { id: 'notes', label: `Notes ${Object.keys(notes).length}` }, { id: 'bookmarks', label: `Bookmarks ${bookmarks.length}` }]} />
    {!ids.length ? <p className="saved-empty">{tab === 'marks' ? 'Tap any verse and pick a colour to highlight it.' : tab === 'notes' ? 'Tap any verse and choose "Add a note".' : 'Tap any verse and choose "Bookmark".'}</p>
      : <ul className="saved-list">{ids.map((id) => { const h = hueOf(marks[id], own); return <li key={id}><button onClick={() => onGo(id)} style={tab === 'marks' && h ? { borderLeftColor: h.hex } : undefined}><b>{refLabel(readId(id)!)}</b>{tab === 'marks' && h && <span>{h.name}</span>}{tab === 'notes' && <span>{notes[id]}</span>}</button></li>; })}</ul>}
    {any > 0 && <div className="sheet-foot"><button className="pace" disabled={busy} onClick={out}><FileDown size={18} aria-hidden="true" /> {busy ? 'Gathering the verses…' : 'Save everything as a file'}</button></div>}
  </Sheet>;
}
