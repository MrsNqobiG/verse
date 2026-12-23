// Signing in happens in You. This remembers the screen that asked for it, so signing in brings you back there, by Google or
// by the emailed link (which opens a fresh page). Kept for an hour on this phone, then forgotten.
const KEY = 'verse:way-back', HOUR = 3600000;
export function leaveFor(path: string, at = Date.now()) { try { localStorage.setItem(KEY, JSON.stringify({ path, at })); } catch { /* private mode: they stay in You */ } }
/** The screen to go back to, once. Only paths inside the app count. */
export function wayBack(now = Date.now()): string | null {
  try {
    const { path, at } = JSON.parse(localStorage.getItem(KEY) ?? '{}') as { path?: unknown; at?: unknown }; localStorage.removeItem(KEY);
    return typeof path === 'string' && /^\/[a-z]/.test(path) && typeof at === 'number' && now - at < HOUR && now >= at ? path : null;
  } catch { return null; }
}
