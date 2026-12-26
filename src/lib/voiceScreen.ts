// Reads the page the way someone using voice sees it (ACC-003): what can be pressed, what each thing is called, and
// whether it is in view. Works from the page itself, so every screen is covered without listing its buttons.
import { flat, type Named, type Screen } from './voiceCommands';

export type Control = Named & { el: HTMLElement; /** Set for a choice inside the list that has focus. */ option?: string };
const PRESSABLE = 'button,a[href],input:not([type=hidden]),textarea,select,summary,[role=button],[role=link],[role=tab],[role=radio],[role=switch],[role=checkbox],[role=menuitem],[role=option]';
const ANSWERS = '.answers .answer, .bq-opts .bq-opt, .cv-opts .cv-opt';
const TYPED = /^(text|search|email|tel|url|number)$/;
export const isBox = (el: Element | null): el is HTMLInputElement | HTMLTextAreaElement => el instanceof HTMLTextAreaElement ? !el.readOnly && !el.disabled : el instanceof HTMLInputElement && TYPED.test(el.type) && !el.readOnly && !el.disabled;

/** The open sheet if there is one, otherwise the whole page. */
export const scope = (): HTMLElement => [...document.querySelectorAll<HTMLElement>('[role=dialog],[role=alertdialog]')].filter((d) => d.dataset.state !== 'closed' && d.getClientRects().length).pop() ?? document.body;

/** Where it shows. A hidden tick box shows as its label. */
export function boxOf(el: HTMLElement): DOMRect {
  const r = el.getBoundingClientRect(), label = r.width < 8 && el instanceof HTMLInputElement ? el.labels?.[0] : null;
  return label ? label.getBoundingClientRect() : r;
}
const inView = (r: DOMRect) => r.width > 0 && r.bottom > 4 && r.top < innerHeight - 4 && r.right > 4 && r.left < innerWidth - 4;
/** In view, and not behind the tab bar or anything else drawn over it. */
function showing(el: HTMLElement, r: DOMRect): boolean {
  if (!inView(r)) return false;
  const line = r.width < 8 ? r : el.getClientRects()[0] ?? r, box = line.width < 8 ? r : line; // a link over two lines is under its first line, not between them
  const hit = document.elementFromPoint(Math.min(innerWidth - 2, Math.max(2, box.left + box.width / 2)), Math.min(innerHeight - 2, Math.max(2, box.top + box.height / 2)));
  return !!hit && (el.contains(hit) || hit.contains(el) || [...((el as HTMLInputElement).labels ?? [])].some((l) => l.contains(hit)));
}
const text = (id: string) => document.getElementById(id)?.textContent ?? '';

function namesOf(el: HTMLElement): string[] {
  const shown = el instanceof HTMLSelectElement ? '' : el.innerText ?? '', field = el as HTMLInputElement;
  const all = [el.getAttribute('aria-labelledby')?.split(/\s+/).map(text).join(' '), el.getAttribute('aria-label'), ...[...(field.labels ?? [])].map((l) => l.textContent), el.dataset.label, field.placeholder, el.title,
    shown, shown.split('\n').find((l) => l.trim()), el.querySelector('b,strong,h2,h3,.row-label')?.textContent];
  return [...new Set(all.map((n) => flat(n ?? '')).filter(Boolean))];
}
const stateOf = (el: HTMLElement) => el instanceof HTMLInputElement && el.type === 'checkbox' ? el.checked : el.getAttribute('role') === 'switch' ? el.getAttribute('aria-checked') === 'true' : undefined;

export function readScreen(): Omit<Screen, 'controls'> & { controls: Control[] } {
  const root = scope(), controls: Control[] = [], answers: number[] = [];
  // Staff tools act on other people, so they are pressed by hand only.
  if (location.pathname.startsWith('/admin')) return { controls, answers, numbered: null };
  for (const el of root.querySelectorAll<HTMLElement>(PRESSABLE)) {
    if (el.closest('[inert],[aria-hidden=true],[data-voice-bar]') || (el as HTMLButtonElement).disabled || el.getAttribute('aria-disabled') === 'true') continue;
    const r = boxOf(el); if (!r.width || !r.height || getComputedStyle(el).visibility === 'hidden') continue;
    if (el.matches(ANSWERS)) answers.push(controls.length);
    controls.push({ el, names: namesOf(el), seen: showing(el, r), on: stateOf(el) });
    if (el instanceof HTMLSelectElement && el === document.activeElement) for (const o of el.options) if (!o.disabled && o.value !== el.value) controls.push({ el, option: o.value, names: [flat(o.text)].filter(Boolean), seen: true });
  }
  return { controls, answers, numbered: null };
}

/** Puts a value in a field so the screen hears about it, as if it had been typed. */
function put(el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, value: string) {
  const kind = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement : el instanceof HTMLSelectElement ? HTMLSelectElement : HTMLInputElement;
  Object.getOwnPropertyDescriptor(kind.prototype, 'value')!.set!.call(el, value);
  el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
}

/** Presses it, and says what happened if that isn't plain from the screen. */
export function press(c: Control): string {
  const { el } = c;
  if (!inView(boxOf(el))) el.scrollIntoView({ block: 'center' });
  if (c.option !== undefined) { put(el as HTMLSelectElement, c.option); return `Chose ${(el as HTMLSelectElement).selectedOptions[0]?.text ?? 'it'}`; }
  if (isBox(el)) { el.focus(); return 'Say “type”, then your words'; }
  if (el instanceof HTMLSelectElement) { el.focus(); return 'Say the one you want, like “choose” and its name'; }
  if (el instanceof HTMLInputElement && !/^(checkbox|radio|button|submit)$/.test(el.type)) { el.focus(); return 'That one needs a tap or the keyboard'; }
  // Browsers only open another site from a touch, and block it without a word otherwise.
  if (el instanceof HTMLAnchorElement && el.target === '_blank' && el.origin !== location.origin && navigator.userActivation && !navigator.userActivation.isActive) return 'That opens another site, so your browser needs a tap for it';
  el.classList.add('voice-hit'); window.setTimeout(() => el.classList.remove('voice-hit'), 600);
  const name = (el.getAttribute('aria-label') ?? (el.innerText ?? '').split('\n').find((l) => l.trim()) ?? '').trim(); el.click();
  return name && name.length < 40 ? `Pressed “${name}”` : 'Pressed it';
}

let before: { el: HTMLInputElement | HTMLTextAreaElement; value: string } | null = null;
/** Writes in the box that has focus, or the only one there is. */
export function type(words: string): string {
  const boxes = [...scope().querySelectorAll('input,textarea')].filter(isBox).filter((b) => b.getClientRects().length && !b.closest('[inert],[aria-hidden=true]'));
  const el = isBox(document.activeElement) ? document.activeElement : boxes.length === 1 ? boxes[0] : null;
  if (!el) return boxes.length ? 'Say the name of a box first, then “type” and your words' : 'There’s nowhere to type on this screen';
  before = { el, value: el.value }; el.focus();
  const next = el.value && !/\s$/.test(el.value) ? `${el.value} ${words}` : el.value + words;
  put(el, el.maxLength > 0 ? next.slice(0, el.maxLength) : next);
  return el.maxLength > 0 && next.length > el.maxLength ? 'That box is full' : 'Typed. Say “scratch that” to undo';
}
export function untype(): string {
  const b = before; before = null; if (!b?.el.isConnected) return 'Nothing to take back';
  put(b.el, b.value); return 'Taken back';
}

export function scroll(to: 'up' | 'down' | 'top' | 'bottom') {
  const root = scope(), inside = root === document.body ? null : [root, ...root.querySelectorAll<HTMLElement>('*')].find((e) => e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY));
  const box = inside ?? document.scrollingElement!, tall = inside ? inside.clientHeight : innerHeight;
  const top = to === 'top' ? 0 : to === 'bottom' ? box.scrollHeight : box.scrollTop + (to === 'down' ? 1 : -1) * tall * 0.75;
  box.scrollTo({ top, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}
