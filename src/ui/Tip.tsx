// Show first, tell on request (ACC-016): one ⓘ that explains the thing beside it. Opens on hover, on keyboard focus and
// on a tap or press, so it is never hover-only. Screen readers get the words with the button, open or not. Escape closes it.
// Consent, age, safety and money wording never goes in here: that stays in plain sight.
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Info, type LucideIcon } from 'lucide-react';
import { haptic } from '../lib/sound';

export function Tip({ about, text }: { about: string; text: string }) {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null), bub = useRef<HTMLSpanElement>(null), wait = useRef(0), pinned = useRef(false);
  const id = useId();
  const shut = () => { window.clearTimeout(wait.current); pinned.current = false; setOpen(false); };
  // In the browser's top layer, so no card, sheet or bottom bar can cut it off.
  useLayoutEffect(() => {
    const b = bub.current, a = btn.current; if (!open || !b || !a) return;
    try { b.showPopover?.(); } catch { /* older browser: it still shows, just not above everything */ }
    const r = a.getBoundingClientRect(), w = b.offsetWidth, h = b.offsetHeight, mid = r.left + r.width / 2;
    const left = Math.max(12, Math.min(document.documentElement.clientWidth - w - 12, mid - w / 2)), above = r.top - h - 8 > 8 && r.bottom + h + 110 > window.innerHeight;
    b.style.left = `${left}px`; b.style.top = `${above ? r.top - h - 6 : r.bottom + 6}px`;
    b.style.setProperty('--from', `${mid - left}px ${above ? '100%' : '0'}`);
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); shut(); } };
    const out = (e: Event) => { if (!(e.target instanceof Node && btn.current?.parentElement?.contains(e.target))) shut(); };
    window.addEventListener('keydown', key, true); window.addEventListener('pointerdown', out, true); window.addEventListener('scroll', shut, true);
    return () => { window.removeEventListener('keydown', key, true); window.removeEventListener('pointerdown', out, true); window.removeEventListener('scroll', shut, true); };
  }, [open]);
  useEffect(() => () => window.clearTimeout(wait.current), []);
  const mouse = (over: boolean) => (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    window.clearTimeout(wait.current);
    wait.current = window.setTimeout(() => { if (over) setOpen(true); else if (!pinned.current) setOpen(false); }, over ? 90 : 160);
  };
  return <span className="tip" onPointerEnter={mouse(true)} onPointerLeave={mouse(false)}>
    <button ref={btn} type="button" className="ibtn info" aria-label={`About ${about}`} aria-describedby={id} aria-expanded={open}
      onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) setOpen(true); }} onBlur={shut}
      onClick={() => { haptic(8); if (open && pinned.current) shut(); else { pinned.current = true; setOpen(true); } }}><Info size={18} aria-hidden="true" /></button>
    <span id={id} hidden>{text}</span>
    {open && <span ref={bub} className="tip-bub" popover="manual" aria-hidden="true">{text}</span>}
  </span>;
}

/** How something works, as pictures in order with a few words each. */
export function Steps({ label, items }: { label: string; items: [LucideIcon, string][] }) {
  return <ol className="steps" aria-label={label}>{items.map(([I, t]) => <li key={t}><span className="step-ic" aria-hidden="true"><I size={24} strokeWidth={1.6} /></span><span>{t}</span></li>)}</ol>;
}
