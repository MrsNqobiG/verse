// Sends usage counts, only for people who said yes (ARC-012). Nothing is sent, queued or kept for anyone else.
// No id of any kind goes with it, not even a random one: the team can count visits, never follow a person.
import { CONSENT_DEFAULTS, type Consents } from '../privacy';
import { MAX_EVENTS, allowed, type Event, type Kind } from './events';

/** Empty until the Worker is deployed and VITE_USAGE_URL is set. Until then nothing asks and nothing sends. */
export const USAGE_URL = String(import.meta.env.VITE_USAGE_URL ?? '').replace(/\/$/, '');
const read = <T,>(key: string, init: T): T => { try { return { ...init, ...JSON.parse(localStorage.getItem('verse:' + key) ?? '{}') }; } catch { return init; } };
/** Discreet mode is for places where using this app is a risk, so it wins over any consent (DISC-001). */
export function mayCount(kind: Kind) {
  if (!USAGE_URL || read('connect-place', { discreet: false }).discreet) return false;
  const c = read<Consents>('consents', CONSENT_DEFAULTS);
  return kind === 'crash' ? c.crashReports : c.usage;
}
let queue: Event[] = [], timer: ReturnType<typeof setTimeout> | undefined;
export function flush() {
  clearTimeout(timer); timer = undefined;
  const e = queue.filter(([k]) => mayCount(k)).slice(0, MAX_EVENTS); // someone may have said no since
  queue = [];
  if (!e.length || !navigator.onLine) return; // counts are not worth keeping for later
  const body = JSON.stringify({ d: matchMedia('(pointer: coarse)').matches ? 'phone' : 'computer', i: matchMedia('(display-mode: standalone)').matches ? 1 : 0, e });
  // text/plain keeps it a simple request, and keepalive lets it finish while the app closes. No cookies, no referrer.
  fetch(`${USAGE_URL}/e`, { method: 'POST', body, keepalive: true, credentials: 'omit', referrerPolicy: 'no-referrer', headers: { 'content-type': 'text/plain' } }).catch(() => {});
}
export function count(kind: Kind, what: string, n?: number) {
  const e: Event = n === undefined ? [kind, what] : [kind, what, n];
  if (!mayCount(kind) || !allowed(e) || queue.length >= MAX_EVENTS) return;
  queue.push(e);
  if (kind === 'crash') flush(); else timer ??= setTimeout(flush, 15_000);
}
