// The words on the page: one chapter in one version, however the reader likes it laid out (BIB-010, BIB-011).
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode, type Ref as ReactRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { VersionId } from '../../lib/bible';
import { ReadingRuler } from './Ruler';
import { info, langTag } from '../../lib/scripture/catalog';
import type { ChapterText, Seg } from '../../lib/scripture/provider';
import { segText } from '../../lib/scripture/provider';
import { pageCount, type ReadOptions } from '../../lib/scripture/options';
import { tap } from '../../ui/kit';

// Poetry is set one clause per line, as in the approved reader mockup: at the translators' own line breaks where they
// marked them, otherwise after each colon.
const POETIC = new Set(['Job', 'Psalms', 'Proverbs', 'Ecclesiastes', 'Song of Solomon', 'Lamentations', 'Sirach', 'Wisdom of Solomon']);
const lines = (t: string, book: string, broken: boolean) => (!POETIC.has(book) ? t.replace(/\s*\n\s*/g, ' ') : broken ? t : t.replace(/: /g, ':\n'));

export type VerseLook = { hue?: string; name?: string; note?: boolean; bookmarked?: boolean; reading?: boolean };
/** One verse. A span with a button's role, because real buttons can't flow inside a paragraph or break across pages.
 *  A tap, a long press, Enter or Space opens its menu (BIB-014). */
export function VerseText({ id, n, segs, book, label, look, onOpen, extra, version }: { id?: string; version?: VersionId; n: number; segs: Seg[]; book: string; label?: string; look: VerseLook; onOpen: () => void; extra?: ReactNode }) {
  const text = segText(segs), broken = text.includes('\n'); const hold = useRef(0);
  const key = (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(); } };
  const drop = () => clearTimeout(hold.current);
  return <span id={id} data-verse={n} lang={version && langTag(version)} dir={version && info(version).dir} role="button" tabIndex={0} aria-haspopup="dialog" className={`v${look.reading ? ' reading' : ''}${look.hue ? ' lit' : ''}`} style={look.hue ? { ['--mk' as string]: look.hue } as CSSProperties : undefined}
    aria-current={look.reading ? 'true' : undefined} data-sound="none" data-note={look.note ? '' : undefined} data-bm={look.bookmarked ? '' : undefined} data-hue={look.name}
    aria-label={`Verse ${n}${label ? `, ${label}` : ''}${look.hue ? ', highlighted' : ''}${look.bookmarked ? ', bookmarked' : ''}${look.note ? ', has a note' : ''}. ${text}`}
    onClick={onOpen} onKeyDown={key} onContextMenu={(e) => { e.preventDefault(); drop(); onOpen(); }}
    onPointerDown={(e) => { if (e.pointerType === 'touch') { drop(); hold.current = window.setTimeout(onOpen, 550); } }} onPointerUp={drop} onPointerMove={(e) => { if (Math.abs(e.movementY) + Math.abs(e.movementX) > 3) drop(); }} onPointerCancel={drop} onPointerLeave={drop}>
    <sup aria-hidden="true">{n}</sup>{extra}<span aria-hidden="true">{segs.map((s, i) => { const t = lines(s.t, book, broken); return s.j ? <span key={i} className="jesus">{t}</span> : t; })}</span></span>;
}

export function Chapter({ text, version, book, options, look, onOpen }: { text: ChapterText; version: VersionId; book: string; options: ReadOptions; look: (n: number) => VerseLook; onOpen: (n: number, text: string) => void }) {
  const groups: ReactNode[] = []; let run: ReactNode[] = [], k = 0;
  const flush = () => { if (run.length) groups.push(options.layout === 'paragraph' ? <p key={`p${k++}`} className="para">{run}</p> : <div key={`p${k++}`} className="lines">{run}</div>); run = []; };
  for (const b of text.blocks) {
    if (b.k === 'v') run.push(<VerseText key={b.n} id={`v${b.n}`} n={b.n} segs={b.segs} book={book} look={look(b.n)} onOpen={() => onOpen(b.n, segText(b.segs))} />, options.layout === 'paragraph' ? ' ' : null);
    else if (b.k === 'p') { if (options.layout === 'paragraph') flush(); }
    else if (b.k === 's') { flush(); groups.push(<p key={`s${k++}`} className="psalm-title">{b.t}</p>); }
    else if (options.headings) { flush(); groups.push(<h2 key={`h${k++}`} className="sec-head">{b.t}</h2>); }
  }
  flush();
  return <div className={`verses ${options.layout}`} lang={langTag(version)} dir={info(version).dir}>{groups}</div>;
}

export type Pager = { show: (verse: number) => void };
const GAP = 40;
/** Page-turn reading: the chapter flows into screen-high columns and one page shows at a time. Swipe, tap the arrows or
 *  use the arrow keys; past the last page is the next chapter. */
export function Pages({ children, onPast, onPlace, ref, resetKey, chapterKey, dir, ruler }: { chapterKey: string; dir: string; ruler: boolean; children: ReactNode; onPast: (d: 1 | -1) => void; onPlace: (verse: number) => void; ref?: ReactRef<Pager>; resetKey: string }) {
  const box = useRef<HTMLDivElement>(null); const [page, setPage] = useState(0), [count, setCount] = useState(1); const from = useRef<{ x: number; y: number } | null>(null);
  const width = () => box.current?.clientWidth ?? 1;
  // Written right to left, the pages run the other way, so distance is taken without its sign.
  const rtl = dir === 'rtl';
  const pageOf = (el: HTMLElement) => { const b = box.current!; const a = el.getClientRects()[0] ?? el.getBoundingClientRect(), o = b.getBoundingClientRect(); return Math.max(0, Math.round((rtl ? o.right - a.right - b.scrollLeft : a.left - o.left + b.scrollLeft) / (width() + GAP) - 0.2)); };
  const measure = () => { const b = box.current; if (b) setCount(pageCount(b.scrollWidth, b.clientWidth, GAP)); };
  // A new chapter starts at its first page. The same one laid out differently (bigger text, say) keeps the verse you were on.
  const at = useRef<{ chapter: string; verse: number } | null>(null);
  const find = (verse?: number) => (verse ? box.current?.querySelector<HTMLElement>(`#v${verse}`) ?? null : null);
  useLayoutEffect(() => { const el = at.current?.chapter === chapterKey ? find(at.current.verse) : null; if (!el) at.current = null; measure(); setPage(el ? pageOf(el) : 0); }, [resetKey]);
  useEffect(() => { const b = box.current; if (!b || typeof ResizeObserver === 'undefined') return; const r = new ResizeObserver(measure); r.observe(b); if (b.firstElementChild) r.observe(b.firstElementChild); return () => r.disconnect(); }, [resetKey]);
  useLayoutEffect(() => { const b = box.current; if (!b) return; b.scrollLeft = (rtl ? -1 : 1) * page * (width() + GAP); const held = at.current?.chapter === chapterKey ? find(at.current.verse) : null, top = held && pageOf(held) === page ? held : [...b.querySelectorAll<HTMLElement>('.v[id]')].find((el) => pageOf(el) >= page); if (top) { at.current = { chapter: chapterKey, verse: Number(top.dataset.verse) }; onPlace(at.current.verse); } }, [page, count]);
  useImperativeHandle(ref, () => ({ show: (verse) => { const el = find(verse); if (el) { at.current = { chapter: chapterKey, verse }; onPlace(verse); setPage(pageOf(el)); } } }));
  const turn = (d: 1 | -1) => { tap(); const p = page + d; if (p < 0 || p >= count) onPast(d); else setPage(p); };
  return <div className={`pages${ruler ? ' ruled' : ''}`}>
    {/* The text itself is what the arrow keys turn, so it can be focused (WCAG 2.1.1). */}
    {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/no-noninteractive-tabindex */}
    <div ref={box} className="pages-box" dir={dir} role="region" aria-label="Chapter, one page at a time" tabIndex={0} style={{ columnGap: GAP }}
      onKeyDown={(e) => { if (e.key === (rtl ? 'ArrowLeft' : 'ArrowRight') || e.key === 'PageDown') { e.preventDefault(); turn(1); } else if (e.key === (rtl ? 'ArrowRight' : 'ArrowLeft') || e.key === 'PageUp') { e.preventDefault(); turn(-1); } }}
      onFocus={(e) => { const v = (e.target as HTMLElement).closest<HTMLElement>('.v[id]'); if (v) setPage(pageOf(v)); }}
      onPointerDown={(e) => { from.current = e.pointerType === 'mouse' ? null : { x: e.clientX, y: e.clientY }; }}
      onPointerUp={(e) => { const s = from.current; from.current = null; if (s && Math.abs(e.clientX - s.x) > 50 && Math.abs(e.clientX - s.x) > Math.abs(e.clientY - s.y)) turn(e.clientX < s.x !== rtl ? 1 : -1); }}>{children}</div>
    {ruler && <ReadingRuler key={page} page={() => box.current} />}
    <div className="pages-nav" dir={dir}><button className="round" aria-label={page ? 'Previous page' : 'Previous chapter'} onClick={() => turn(-1)}>{rtl ? <ChevronRight size={20} /> : <ChevronLeft size={20} />}</button><span role="status" dir="ltr">Page {page + 1} of {count}</span><button className="round" aria-label={page < count - 1 ? 'Next page' : 'Next chapter'} onClick={() => turn(1)}>{rtl ? <ChevronLeft size={20} /> : <ChevronRight size={20} />}</button></div>
  </div>;
}
