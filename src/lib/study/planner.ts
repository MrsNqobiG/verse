// Weekly planner (STU-093), reminders (STU-094, NOT-003) and calendar files (STU-099).
// Verse can't send phone notifications until it ships through the app stores (NOT-001), so reminders and planned
// sessions go into the person's own calendar as an .ics file: Google Calendar and Apple Calendar both read it.
import { addDays, schedule, status, daysOf, dayLabel, minutes, weekday, type Day, type PlanDef, type UserPlan } from './plans';

export type Session = { id: string; date: Day; time?: string; minutes: number; kind: 'focus' | 'deep' | 'free'; title: string };
export type Reminder = { id: string; time: string; days: number[]; cue?: string; second: boolean };
export type QuietHours = { on: boolean; from: string; to: string };
export const QUIET_DEFAULT: QuietHours = { on: true, from: '21:00', to: '07:00' };

/** Monday of the week holding `d`. */
export const weekStart = (d: Day) => addDays(d, -((weekday(d) + 6) % 7));
export const weekOf = (d: Day) => Array.from({ length: 7 }, (_, i) => addDays(weekStart(d), i));

/** Plan readings that fall on `date`, from every started, unpaused plan. */
export function readingsOn(date: Day, plans: PlanDef[], mine: Record<string, UserPlan>, wpm: number) {
  const out: { planId: string; plan: string; day: number; label: string; ref: string; minutes: number }[] = [];
  for (const p of plans) {
    const up = mine[p.id];
    if (!up || up.paused) continue;
    const days = daysOf(p, up);
    schedule(days.length, up).forEach((d, i) => {
      if (d === date && !days[i].every((c) => up.read.includes(`${c.book} ${c.chapter}`))) out.push({ planId: p.id, plan: p.title, day: i, label: dayLabel(days[i]), ref: `${days[i][0].book} ${days[i][0].chapter}`, minutes: minutes(days[i], wpm) });
    });
  }
  return out;
}
export { status };

const mins = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
/** NOT-003: quiet hours (on by default) keep study reminders out of the night. Handles ranges past midnight. */
export function inQuietHours(time: string, q: QuietHours) {
  if (!q.on) return false;
  const t = mins(time), a = mins(q.from), b = mins(q.to);
  return a <= b ? t >= a && t < b : t >= a || t < b;
}

// ---------------------------------------------------------------- .ics

const BYDAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const local = (date: Day, time: string) => `${date.replace(/-/g, '')}T${time.replace(':', '')}00`;
/** Lines longer than 75 octets are folded, per RFC 5545. */
const fold = (line: string) => { const out: string[] = []; let s = line; while (s.length > 74) { out.push(s.slice(0, 74)); s = ' ' + s.slice(74); } out.push(s); return out.join('\r\n'); };
const alarm = (desc: string, trigger: string) => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(desc)}`, `TRIGGER:${trigger}`, 'END:VALARM'];
const wrap = (events: string[][]) => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Verse//Study planner//EN', 'CALSCALE:GREGORIAN', ...events.flat(), 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';

/** A repeating reminder. Times are "floating" (no time zone), so they stay at the same clock time wherever you are. */
export function reminderIcs(r: Reminder, start: Day, now = new Date()): string {
  const title = r.cue ? `Bible time, ${r.cue}` : 'Bible time';
  const days = r.days.length ? r.days : [0, 1, 2, 3, 4, 5, 6];
  let first = start; while (!days.includes(weekday(first))) first = addDays(first, 1);
  return wrap([[
    'BEGIN:VEVENT', `UID:${r.id}@verse.study`, `DTSTAMP:${stamp(now)}`, `DTSTART:${local(first, r.time)}`, 'DURATION:PT15M',
    `RRULE:FREQ=WEEKLY;BYDAY=${days.map((d) => BYDAY[d]).join(',')}`, `SUMMARY:${esc(title)}`,
    `DESCRIPTION:${esc('Open Verse for today\'s reading. No pressure, the plan waits for you.')}`, 'TRANSP:TRANSPARENT',
    ...alarm(title, 'PT0M'), ...(r.second ? alarm('Still keen? Even five minutes counts.', 'PT30M') : []), 'END:VEVENT',
  ]]);
}

/** One week of planned sessions and plan readings. Sessions without a time land at 07:00. */
export function weekIcs(items: { id: string; date: Day; time?: string; minutes: number; title: string }[], now = new Date()): string {
  return wrap(items.map((s) => [
    'BEGIN:VEVENT', `UID:${s.id}@verse.study`, `DTSTAMP:${stamp(now)}`, `DTSTART:${local(s.date, s.time ?? '07:00')}`,
    `DURATION:PT${Math.max(5, Math.round(s.minutes))}M`, `SUMMARY:${esc(s.title)}`, ...alarm(s.title, 'PT0M'), 'END:VEVENT',
  ]));
}

/** Hand the file to the phone: the share sheet where there is one (it offers Calendar), else a download. */
export async function saveIcs(name: string, text: string) {
  const file = new File([text], name, { type: 'text/calendar' });
  const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
  if (nav.canShare?.({ files: [file] })) { try { await nav.share({ files: [file], title: name }); return; } catch { /* closed: fall back */ } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
