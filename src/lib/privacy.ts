import { peek } from './pending';
import { forgetTranslations } from './offlineBible';
import { forgetChapters } from './scripture/provider';
// POPIA: everything optional starts OFF (s.11 consent, s.10 minimality). Data stays on this device unless the person turns sync on.
export type Consents = { sync: boolean; crashReports: boolean; reminders: boolean; personalised: boolean; chat: boolean; community: boolean; usage: boolean };
export const CONSENT_DEFAULTS: Consents = { sync: false, crashReports: false, reminders: false, personalised: false, chat: false, community: false, usage: false };
export const CONSENT_COPY: Record<keyof Consents, [string, string]> = {
  personalised: ['Suggestions from my activity', 'Uses what you read and play, on this device only, to suggest plans and content. Nothing leaves your phone.'],
  reminders: ['Gentle reminders', 'A daily nudge for your reading or check-in. You choose the time.'],
  usage: ['Share how I use the app', 'Counts which screens and games get used, what fails, and your city and country worked out from your connection, so we know what to fix and where. No name, no account, no ID. Never what you write, pray, feel or read. Handled by Cloudflare and deleted after three months.'],
  crashReports: ['Send crash reports', 'If the app breaks, send the kind of error and which line of our code broke, with your city and country. No name, messages or prayers in it.'],
  chat: ['Partner chat', 'Chat with Partners and Circles you invite. Messages are stored in Johannesburg so your group can read them, along with anything you choose to share in Study together. Chat is for adults: your birth month and year are kept privately to check you are 18 or older. Needs you to sign in.'],
  community: ['Prayer Wall and Verse Drop', 'Post and pray on the shared Prayer Wall, answer Verse Drops and sign up for the Prayer Room. Posts are stored in Johannesburg and seen by other signed-in people; you choose whether your name and town show. Posting is for 13 and up. Needs you to sign in.'],
  sync: ['Back up and sync', 'Keep your highlights, notes, plans and settings safe and on all your devices. Stored privately in Johannesburg, South Africa. Needs you to sign in.'],
};

/** When each choice was made, and under which wording (LEG-002). Bump the version when CONSENT_COPY changes meaning. */
export const CONSENT_VERSION = '2026-12-23';
type Choice = { what: keyof Consents; yes: boolean; at: string; version: string };
/** Keeps the newest 200 and always the last choice of each kind. False means the phone wouldn't store it, so a yes must
 *  not be acted on: there would be nothing to show for it. A no always counts. */
export function logConsent(what: keyof Consents, yes: boolean): boolean {
  const key = 'verse:consent-log';
  try {
    const log = [...JSON.parse(localStorage.getItem(key) ?? '[]') as Choice[], { what, yes, at: new Date().toISOString(), version: CONSENT_VERSION }];
    localStorage.setItem(key, JSON.stringify(log.filter((c, i) => i >= log.length - 200 || !log.slice(i + 1).some((x) => x.what === c.what))));
    window.dispatchEvent(new CustomEvent('verse-store', { detail: 'consent-log' }));
    return true;
  } catch { return false; } // storage full or blocked
}
export const NOT_KEPT = 'Your phone is out of space, so we couldn\'t record that yes. Nothing was turned on. Free up some space and try again.';
/** Whether the last recorded choice was a yes to this wording or a later one. */
export function agreed(what: keyof Consents, since: string): boolean {
  const last = peek<Choice[]>('consent-log', []).filter((c) => c.what === what).at(-1);
  return !!last?.yes && last.version >= since;
}

const PREFIX = 'verse:';
const keys = () => Object.keys(localStorage).filter((k) => k.startsWith(PREFIX));

/** Everything Verse holds about this person on this device, as one readable file (POPIA s.23 access). `uid`: who is signed in. */
export function exportData(uid?: string): string {
  const out: Record<string, unknown> = {};
  for (const k of keys()) { if (k.startsWith(PREFIX + 'bible:')) continue; const v = localStorage.getItem(k); try { out[k.slice(PREFIX.length)] = JSON.parse(v!); } catch { out[k.slice(PREFIX.length)] = v; } }
  // Groups being left can belong to another account that uses this phone, so only this person's own go in.
  const mine = Array.isArray(out['study-leaving']) ? (out['study-leaving'] as { uid?: string }[]).filter((x) => uid && x?.uid === uid) : [];
  if (mine.length) out['study-leaving'] = mine; else delete out['study-leaving'];
  return JSON.stringify({ app: 'Verse', exported: new Date().toISOString(), data: out }, null, 2);
}

/** Notes about groups left on this phone by anyone but `uid`. */
export const othersLeaving = (uid?: string) => { const x = peek<{ uid: string; gid: string; name: string }[]>('study-leaving', []); return Array.isArray(x) ? x.filter((u) => u.uid !== uid) : []; };

/** Erase everything Verse stored on this device (POPIA s.24 deletion). Offline Bible text is kept unless `all`. `uid`: whose account
 *  went with it. If someone else left a group on this phone and asked for their Study things to go, the note to finish that
 *  is the only one there is (STU-102). It stays until that is done, without the group's name: ids and a time. */
export function eraseData(all = true, uid?: string) {
  const owed = othersLeaving(uid);
  for (const k of keys()) if (all || !(k.startsWith(PREFIX + 'bible:') || k.startsWith(PREFIX + 'offline:'))) localStorage.removeItem(k);
  if (owed.length) try { localStorage.setItem(PREFIX + 'study-leaving', JSON.stringify(owed.map((x) => ({ ...x, name: '' })))); } catch { /* storage off */ }
  if (all) { void forgetTranslations(); void forgetChapters(); }
}

/** Rough size of what's stored, for the privacy page. */
export const storedSummary = () => {
  const ks = keys(); const bytes = ks.reduce((n, k) => n + (localStorage.getItem(k)?.length ?? 0) * 2, 0);
  return { personal: ks.filter((k) => !k.startsWith(PREFIX + 'bible:') && !k.startsWith(PREFIX + 'audio:')).length, chapters: ks.filter((k) => k.startsWith(PREFIX + 'bible:')).length, kb: Math.round(bytes / 1024) };
};
