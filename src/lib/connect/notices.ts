// In-app notices (CON-060, NOT-001). Push needs the planned Cloudflare Worker, which isn't built, so real events that
// happened become inbox items and a toast while the app is open. Nothing is invented: every notice comes from data.
import type { Note } from '../../screens/Notifications';
import { notify } from '../../ui/kit';

const KEY = 'verse:inbox', UNREAD = 'verse:unread';
export function addNotice(title: string, body: string, to: string, toast = true) {
  try {
    const items = JSON.parse(localStorage.getItem(KEY) ?? '[]') as Note[];
    const n: Note = { id: `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, title, body, to, at: new Date().toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) };
    localStorage.setItem(KEY, JSON.stringify([n, ...items].slice(0, 100)));
    localStorage.setItem(UNREAD, String((Number(localStorage.getItem(UNREAD)) || 0) + 1));
    window.dispatchEvent(new CustomEvent('verse-store', { detail: 'inbox' }));
    window.dispatchEvent(new CustomEvent('verse-store', { detail: 'unread' }));
  } catch { /* storage full */ }
  if (toast) notify(title);
}
