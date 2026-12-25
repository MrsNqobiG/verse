// Sends usage counts, only for people who said yes (ARC-012). Nothing is sent, queued or kept for anyone else.
// No id of any kind goes with it, not even a random one: the team can count visits, never follow a person.
import { CONSENT_DEFAULTS, agreed, type Consents } from '../privacy';
import { peek } from '../pending';
import { MAX_EVENTS, allowed, type Event, type Kind } from './events';

/** Empty until the Worker is deployed and VITE_USAGE_URL is set. Until then nothing asks and nothing sends. */
export const USAGE_URL = String(import.meta.env.VITE_USAGE_URL ?? '').replace(/\/$/, '');
/** The first wording that says a city and country go with both kinds. A yes from before it isn't a yes to that (LEG-002). */
export const SINCE = '2026-12-23';
/** Discreet mode as this phone last knew it, kept apart from the place setting, which signing out clears and a backup can
 *  replace with an older one (DISC-001). Only a choice made on this phone lifts it: the discreet switch, or a new yes. */
export const QUIET = 'usage-quiet';
const discreet = () => !!peek('connect-place', { discreet: false }).discreet;
/** Whether this person's yes to sharing stands, whatever discreet mode says. The switches in You show this. */
export const shares = (what: 'usage' | 'crashReports') => !!{ ...CONSENT_DEFAULTS, ...peek<Partial<Consents>>('consents', {}) }[what] && agreed(what, SINCE) && (discreet() || !peek(QUIET, false));
/** Both switches as they really stand. A new yes to one lifts QUIET, so it's saved with these: a yes to the other that
 *  discreet mode had silenced must be given again, not come back on its own. */
export const standing = () => ({ usage: shares('usage'), crashReports: shares('crashReports') });
/** Discreet mode is for places where using this app is a risk, so it wins over any consent (DISC-001). */
export function mayCount(kind: Kind) {
  return !!USAGE_URL && !discreet() && shares(kind === 'crash' ? 'crashReports' : 'usage');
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
