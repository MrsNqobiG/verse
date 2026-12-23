import { forgetTranslations } from './offlineBible';
import { forgetChapters } from './scripture/provider';
// POPIA: everything optional starts OFF (s.11 consent, s.10 minimality). Data stays on this device unless the person turns sync on.
export type Consents = { sync: boolean; crashReports: boolean; reminders: boolean; personalised: boolean; chat: boolean; community: boolean };
export const CONSENT_DEFAULTS: Consents = { sync: false, crashReports: false, reminders: false, personalised: false, chat: false, community: false };
export const CONSENT_COPY: Record<keyof Consents, [string, string]> = {
  personalised: ['Suggestions from my activity', 'Uses what you read and play, on this device only, to suggest plans and content. Nothing leaves your phone.'],
  reminders: ['Gentle reminders', 'A daily nudge for your reading or check-in. You choose the time.'],
  crashReports: ['Send crash reports', 'If the app breaks, send a technical report with no name, messages or prayers in it.'],
  chat: ['Partner chat', 'Chat with Partners and Circles you invite. Messages are stored in Johannesburg so your group can read them, along with anything you choose to share in Study together. At a watch or listen party, your group also sees that you are there, what you ask for and how you vote and react. Chat is for adults: your birth month and year are kept privately to check you are 18 or older. Needs you to sign in.'],
  community: ['Prayer Wall and Verse Drop', 'Post and pray on the shared Prayer Wall, answer Verse Drops and sign up for the Prayer Room. Posts are stored in Johannesburg and seen by other signed-in people; you choose whether your name and town show. Posting is for 13 and up. Needs you to sign in.'],
  sync: ['Back up and sync', 'Keep your highlights, notes, plans and settings safe and on all your devices. Stored privately in Johannesburg, South Africa. Needs you to sign in.'],
};

const PREFIX = 'verse:';
const keys = () => Object.keys(localStorage).filter((k) => k.startsWith(PREFIX));

/** Everything Verse holds about this person on this device, as one readable file (POPIA s.23 access). */
export function exportData(): string {
  const out: Record<string, unknown> = {};
  for (const k of keys()) { if (k.startsWith(PREFIX + 'bible:')) continue; const v = localStorage.getItem(k); try { out[k.slice(PREFIX.length)] = JSON.parse(v!); } catch { out[k.slice(PREFIX.length)] = v; } }
  return JSON.stringify({ app: 'Verse', exported: new Date().toISOString(), data: out }, null, 2);
}

/** Erase everything Verse stored on this device (POPIA s.24 deletion). Offline Bible text is kept unless `all`. */
export function eraseData(all = true) {
  for (const k of keys()) if (all || !(k.startsWith(PREFIX + 'bible:') || k.startsWith(PREFIX + 'offline:'))) localStorage.removeItem(k);
  if (all) { void forgetTranslations(); void forgetChapters(); }
}

/** Rough size of what's stored, for the privacy page. */
export const storedSummary = () => {
  const ks = keys(); const bytes = ks.reduce((n, k) => n + (localStorage.getItem(k)?.length ?? 0) * 2, 0);
  return { personal: ks.filter((k) => !k.startsWith(PREFIX + 'bible:') && !k.startsWith(PREFIX + 'audio:')).length, chapters: ks.filter((k) => k.startsWith(PREFIX + 'bible:')).length, kb: Math.round(bytes / 1024) };
};
