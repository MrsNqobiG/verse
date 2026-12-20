// 24/7 Prayer Room (CON-008): hourly slots in UTC, shown in the person's own time zone, so the world shares one clock.
export const slotId = (t: number) => { const d = new Date(t); const p = (n: number) => String(n).padStart(2, '0'); return `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}${p(d.getUTCHours())}`; };
export const slotStart = (id: string) => Date.UTC(+id.slice(0, 4), +id.slice(4, 6) - 1, +id.slice(6, 8), +id.slice(8, 10));
/** The current hour and the next `n - 1`. */
export function nextSlots(now = Date.now(), n = 24) {
  const h = Math.floor(now / 36e5) * 36e5;
  return Array.from({ length: n }, (_, i) => slotId(h + i * 36e5));
}
export const slotLabel = (id: string, opts: Intl.DateTimeFormatOptions = { weekday: 'short', hour: 'numeric', minute: '2-digit' }) =>
  new Date(slotStart(id)).toLocaleString(undefined, opts);
/** Slots with nobody in them yet come first among the next few hours, so the room is never empty (weights the gaps). */
export const gaps = (ids: string[], counts: Record<string, number>) => ids.filter((id) => !(counts[id] > 0));
/** Reminders due now: my slots that have started in the last hour and that I haven't been told about. */
export const dueReminders = (mine: string[], told: string[], now = Date.now()) =>
  mine.filter((id) => slotStart(id) <= now && now < slotStart(id) + 36e5 && !told.includes(id));
