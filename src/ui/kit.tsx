// Verse UI kit: the few pieces every screen shares. Visual-first, details on demand, phone-native gestures.
import { Link } from 'react-router-dom';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Drawer } from 'vaul';
import { ChevronRight, X, type LucideIcon } from 'lucide-react';
import { haptic } from '../lib/sound';
import { Tip } from './Tip';

/** A light tap on the phone's motor (Android now; iPhone once packaged). Respects the Sounds switch. */
export const tap = (ms: number | number[] = 8) => haptic(ms);

/** Show a short message above the tab bar. */
export const notify = (msg: string) => window.dispatchEvent(new CustomEvent('verse-note', { detail: msg }));

/** Listens for notify() and shows one message at a time. Mounted once in the shell. */
export function Toaster() {
  const [msg, setMsg] = useState('');
  useEffect(() => {
    let t: number | undefined;
    const held: string[] = [];
    const show = (m: string) => { setMsg(m); clearTimeout(t); t = window.setTimeout(() => setMsg(''), 3600); };
    // Focus mode (STU-095): while a focus round runs, messages wait for the break.
    const on = (e: Event) => { const m = (e as CustomEvent).detail as string; if (document.documentElement.dataset.focus === 'on') held.push(m); else show(m); };
    const off = () => { if (!held.length) return; show(held.length === 1 ? held[0] : `${held.length} messages waited for your break. Latest: ${held[held.length - 1]}`); held.length = 0; };
    window.addEventListener('verse-note', on); window.addEventListener('verse-focus-off', off);
    return () => { window.removeEventListener('verse-note', on); window.removeEventListener('verse-focus-off', off); clearTimeout(t); };
  }, []);
  return <div className="toaster" role="status" aria-live="polite">{msg && <button className="toast-pill" onClick={() => setMsg('')}>{msg}</button>}</div>;
}

/** Bottom sheet that drags closed, like the phone's own. */
export function Sheet({ open, onClose, title, icon: Ico, children, tall }: { open: boolean; onClose: () => void; title: string; icon?: LucideIcon; children: ReactNode; tall?: boolean }) {
  return (
    <Drawer.Root open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <Drawer.Portal>
        <Drawer.Overlay className="sheet-scrim" />
        <Drawer.Content className={`sheet${tall ? ' tall' : ''}`} aria-describedby={undefined}>
          <Drawer.Handle className="sheet-grip" />
          <header className="sheet-head">
            {Ico && <span className="ic sm"><Ico size={18} /></span>}
            <Drawer.Title className="sheet-title">{title}</Drawer.Title>
            <button className="ibtn ghost" aria-label="Close" onClick={onClose}><X size={20} /></button>
          </header>
          <div className="sheet-body">{children}</div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

/** Section heading: icon + short title, an optional info tap that reveals one explanation, and an optional action. */
export function Head({ id: hid, icon: Ico, title, info, action, as: H = 'h2' }: { id?: string; icon: LucideIcon; title: string; info?: string; action?: { label: string; onClick: () => void }; as?: 'h2' | 'h3' }) {
  return (
    <div className="head">
      <div className="head-row">
        <Ico className="head-ic" size={19} strokeWidth={1.75} aria-hidden="true" />
        <H id={hid} className="head-title">{title}</H>
        {info && <Tip about={title} text={info} />}
        <span className="grow" />
        {action && <button className="link" onClick={action.onClick}>{action.label}<ChevronRight size={16} /></button>}
      </div>
    </div>
  );
}

/** Text that shows a few lines and opens fully on "Read more". */
export function Clamp({ text, lines = 3, className = '' }: { text: string; lines?: number; className?: string }) {
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(false);
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => { const el = ref.current; if (el) setLong(el.scrollHeight > el.clientHeight + 2); }, [text]);
  return <>
    <p ref={ref} className={`clamp ${className}`} style={open ? undefined : { WebkitLineClamp: lines }}>{text}</p>
    {(long || open) && <button className="link small" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Show less' : 'Read more'}</button>}
  </>;
}

/** Folding section: a row you tap to open. */
export function Fold({ icon: Ico, title, children, defaultOpen = false }: { icon: LucideIcon; title: string; children: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return <div className="fold">
    <button className="fold-row" aria-expanded={open} aria-controls={id} onClick={() => { tap(); setOpen(!open); }}>
      <span className="ic sm" aria-hidden="true"><Ico size={17} /></span><span className="grow">{title}</span>
      <ChevronRight size={18} className="chev" aria-hidden="true" />
    </button>
    {/* Shut means shut: nothing inside can be tabbed to or read out until it opens (WCAG 2.4.3). */}
    <div id={id} className="reveal" data-open={open} inert={!open}><div>{children}</div></div>
  </div>;
}

/** Segmented control with a sliding thumb. */
export function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: { id: T; label: string; icon?: LucideIcon }[]; onChange: (v: T) => void; label: string }) {
  const i = Math.max(0, options.findIndex((o) => o.id === value));
  return (
    <div className="seg2" role="tablist" aria-label={label} style={{ ['--n' as string]: options.length, ['--i' as string]: i }}>
      <span className="seg2-thumb" aria-hidden="true" />
      {options.map(({ id, label: l, icon: Ico }) => (
        <button key={id} role="tab" aria-selected={id === value} onClick={() => { if (id !== value) { tap(); onChange(id); } }}>
          {Ico && <Ico size={16} aria-hidden="true" />}<span>{l}</span>
        </button>
      ))}
    </div>
  );
}

/** Settings-style row: coloured icon tile, label, optional value, and a switch or a chevron. */
export function Row({ icon: Ico, tint = 'violet', label, value, onClick, to, sw, disabled }: { icon: LucideIcon; tint?: string; label: string; value?: ReactNode; onClick?: () => void; /** Somewhere to go: a real link. */ to?: string; sw?: { on: boolean; set: (v: boolean) => void }; disabled?: boolean }) {
  const inner = <>
    <span className={`ic ${tint}`} aria-hidden="true"><Ico size={18} /></span>
    <span className="row-label">{label}</span>
    {value != null && <span className="row-value">{value}</span>}
    {sw ? <span className="sw" data-on={sw.on} aria-hidden="true"><i /></span> : (onClick || to) && <ChevronRight size={18} className="chev" aria-hidden="true" />}
  </>;
  if (sw) return <button className="row" role="switch" aria-checked={sw.on} aria-label={label} disabled={disabled} onClick={() => { tap(); sw.set(!sw.on); }}>{inner}</button>;
  if (to) return <Link className="row" to={to}>{inner}</Link>;
  if (onClick) return <button className="row" disabled={disabled} onClick={onClick}>{inner}</button>;
  return <div className="row">{inner}</div>;
}

/** Horizontal swipe rail with snap points. */
export const Rail = ({ children, label }: { children: ReactNode; label: string }) => <div className="rail-x" role="group" aria-label={label}>{children}</div>;

/** Horizontal swipe on an element: calls back past a threshold, ignores vertical scrolls. */
export function useSwipe(onLeft?: () => void, onRight?: () => void, threshold = 70) {
  const start = useRef<{ x: number; y: number } | null>(null);
  return {
    onPointerDown: (e: React.PointerEvent) => { if (e.pointerType !== 'mouse') start.current = { x: e.clientX, y: e.clientY }; },
    onPointerUp: (e: React.PointerEvent) => {
      const s = start.current; start.current = null; if (!s) return;
      const dx = e.clientX - s.x, dy = e.clientY - s.y;
      if (Math.abs(dx) < threshold || Math.abs(dy) > Math.abs(dx) * 0.6) return;
      tap(); if (dx < 0) onLeft?.(); else onRight?.();
    },
    onPointerCancel: () => { start.current = null; },
  };
}

/** Screen header: large title, optional back button and trailing icon buttons. */
export function TitleBar({ title, info, lead, trail }: { title: string; info?: string; lead?: ReactNode; trail?: ReactNode }) {
  return <header className="titlebar">{lead}<h1 className="title">{title}</h1>{info && <Tip about={title} text={info} />}<span className="grow" />{trail}</header>;
}
