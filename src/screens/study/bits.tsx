// Small shared pieces for the Study screens.
import { useCallback, useEffect, useState, type DependencyList, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ChevronRight, Pause, Volume2, type LucideIcon } from 'lucide-react';
import { getChapter, parseRef, type Verse } from '../../lib/bible';
import { speakVerses, stopSpeaking } from '../../lib/a11y';
import { usePersist } from '../../lib/store';
import { trim, type Activity } from '../../lib/study/growth';
import { toDay } from '../../lib/study/plans';
import { TitleBar, notify, tap } from '../../ui/kit';

export function Page({ title, hint, children, back, className = '' }: { className?: string; title: string; hint?: ReactNode; children: ReactNode; back?: () => void }) {
  const go = useNavigate();
  return <div className={`scr st ${className}`.trim()}><div className="scr-in">
    <TitleBar title={title} lead={<button className="ibtn" aria-label="Back" onClick={() => { tap(); if (back) back(); else go(-1); }}><ArrowLeft size={20} /></button>} />
    {hint && <p className="hint">{hint}</p>}
    {children}
  </div></div>;
}
export type Load<T> = T | null | 'err';
/** Load something once per change of `deps`. A late answer for an older question is dropped. */
export function useLoad<T>(fn: () => Promise<T>, deps: DependencyList): Load<T> {
  const [v, setV] = useState<Load<T>>(null);
  useEffect(() => { let live = true; setV(null); fn().then((x) => live && setV(x)).catch(() => live && setV('err')); return () => { live = false; }; }, deps);
  return v;
}
export const OFFLINE = 'This needs a connection the first time. After that it works offline.';
export const Waiting = ({ v, what = 'Fetching that…' }: { v: Load<unknown>; what?: string }) => (v === null ? <p className="hint" role="status">{what}</p> : v === 'err' ? <p className="hint">{OFFLINE}</p> : null);
export const Draft = () => <span className="badge-draft">Draft · awaiting expert review</span>;
export const Sourced = () => <span className="badge-src">Sourced</span>;

export function Go({ icon: Ico, tint = 'violet', label, sub, onClick, to }: { icon: LucideIcon; tint?: string; label: ReactNode; sub?: ReactNode; onClick?: () => void; to?: string }) {
  const go = useNavigate();
  return <button className="row plan-row" onClick={() => { tap(); if (to) go(to); else onClick?.(); }}><span className={`ic ${tint}`} aria-hidden="true"><Ico size={20} /></span>
    <span className="row-label">{label}{sub && <small className="row-sub">{sub}</small>}</span><ChevronRight size={18} className="chev" aria-hidden="true" /></button>;
}
export const readUrl = (ref: string) => `/bible?ref=${encodeURIComponent(ref.replace('–', '-'))}`;
export function RefLink({ to, children }: { to: string; children?: ReactNode }) {
  const go = useNavigate();
  return <button className="chip ref-chip" onClick={() => { tap(); go(readUrl(to)); }}>{children ?? to}</button>;
}

/** The verses of a reference: a whole chapter, or the range in it. */
export function usePassage(ref: string): Load<Verse[]> {
  return useLoad(async () => {
    const r = parseRef(ref.replace('–', '-'))[0]; if (!r) throw new Error('ref');
    const all = await getChapter(r.book, r.chapter);
    return r.verse ? all.filter((v) => v.verse >= r.verse! && v.verse <= (r.verseEnd ?? r.verse!)) : all;
  }, [ref]);
}
export function Passage({ of, listen }: { of: string; listen?: boolean }) {
  const v = usePassage(of);
  if (!v || v === 'err') return <Waiting v={v} what={`Opening ${of}…`} />;
  return <><blockquote className="passage" lang="en">{v.map((x) => <span key={x.verse}><sup aria-hidden="true">{x.verse}</sup>{x.text} </span>)}</blockquote>
    <div className="btn-row"><RefLink to={of}>{of} · KJV</RefLink>{listen && <Listen texts={v.map((x) => x.text)} />}</div></>;
}
export function Listen({ texts, onVerse }: { texts: string[]; onVerse?: (i: number) => void }) {
  const [on, setOn] = useState(false);
  useEffect(() => () => stopSpeaking(), []);
  const flip = () => {
    tap(); if (on) { stopSpeaking(); setOn(false); return; }
    setOn(true); if (speakVerses(texts, 0, (i) => onVerse?.(i), () => setOn(false)) === false) { setOn(false); notify("This phone has no voice to read with. You can add one in its settings."); }
  };
  return <button className="chip" aria-pressed={on} onClick={flip}>{on ? <Pause size={15} aria-hidden="true" /> : <Volume2 size={15} aria-hidden="true" />}{on ? 'Stop' : 'Listen'}</button>;
}

/** What was studied (STU-101). On this phone, newest last. */
export function useLog() {
  const [log, setLog] = usePersist<Activity[]>('study:log', []);
  const add = useCallback((a: Omit<Activity, 'day' | 'at'>) => { const now = new Date(), day = toDay(now); setLog((l) => trim([...l, { ...a, day, at: now.getTime() }], day)); }, [setLog]);
  return { log, add };
}
/** Minutes since a screen opened, for the log. Long gaps count as being away, not studying. */
export function useMinutes() { const [t0] = useState(() => Date.now()); return () => Math.min(120, (Date.now() - t0) / 60_000); }
/** Share text with whatever the phone offers, or copy it. */
export async function shareText(title: string, text: string, url?: string) {
  try { if (navigator.share) { await navigator.share({ title, text, ...(url ? { url } : {}) }); return; } } catch (e) { if ((e as Error).name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url ? `${text}\n${url}` : text); notify('Copied. Paste it anywhere.'); } catch { notify("Your phone wouldn't let us copy that. Try again, or write it down the old way."); }
}
