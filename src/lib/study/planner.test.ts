import { describe, expect, it } from 'vitest';
import { weekOf, weekStart, inQuietHours, reminderIcs, weekIcs, readingsOn, QUIET_DEFAULT } from './planner';
import { FOCUS_DEFAULT, startRun, next, left, pauseRun, resumeRun, extend, clock, totalMinutes } from './focus';
import { STANDARD, newUserPlan, markRead, daysOf } from './plans';

const T = '2027-01-06'; // a Wednesday

describe('weekly planner (STU-093)', () => {
  it('weeks run Monday to Sunday', () => {
    expect(weekStart(T)).toBe('2027-01-04');
    expect(weekOf(T)).toHaveLength(7); expect(weekOf(T)[6]).toBe('2027-01-10');
    expect(weekStart('2027-01-10')).toBe('2027-01-04'); // a Sunday stays in its week
  });
  it("shows each started plan's unread reading on its date", () => {
    const p = STANDARD.find((x) => x.id === 'proverbs-31')!;
    const up = newUserPlan(T);
    expect(readingsOn(T, [p], { [p.id]: up }, 215).map((r) => r.label)).toEqual(['Proverbs 1']);
    const read = markRead(daysOf(p)[0], up);
    expect(readingsOn(T, [p], { [p.id]: read }, 215)).toEqual([]);
    expect(readingsOn(T, [p], { [p.id]: { ...up, paused: true } }, 215)).toEqual([]);
  });
});

describe('reminders (STU-094, NOT-003)', () => {
  it('quiet hours run past midnight and are on by default', () => {
    expect(QUIET_DEFAULT.on).toBe(true);
    expect(inQuietHours('22:30', QUIET_DEFAULT)).toBe(true);
    expect(inQuietHours('06:59', QUIET_DEFAULT)).toBe(true);
    expect(inQuietHours('07:00', QUIET_DEFAULT)).toBe(false);
    expect(inQuietHours('22:30', { ...QUIET_DEFAULT, on: false })).toBe(false);
  });
  it('writes a repeating calendar event with an optional second nudge', () => {
    const ics = reminderIcs({ id: 'r1', time: '06:30', days: [1, 3, 5], cue: 'after my morning coffee', second: true }, T, new Date(Date.UTC(2027, 0, 6)));
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR');
    expect(ics).toContain('DTSTART:20270106T063000'); // Wednesday is a chosen day
    expect(ics).toContain('SUMMARY:Bible time\\, after my morning coffee');
    expect(ics.match(/BEGIN:VALARM/g)).toHaveLength(2);
    expect(ics).toContain('TRIGGER:PT30M');
    expect(ics.split('\r\n').every((l) => l.length <= 75)).toBe(true);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });
  it('starts on the first chosen day and has one alarm without the nudge', () => {
    const ics = reminderIcs({ id: 'r2', time: '07:15', days: [6], second: false }, T);
    expect(ics).toContain('DTSTART:20270109T071500');
    expect(ics.match(/BEGIN:VALARM/g)).toHaveLength(1);
  });
  it('writes a week of sessions', () => {
    const ics = weekIcs([{ id: 'a', date: T, minutes: 25, title: 'Focus; Romans' }, { id: 'b', date: '2027-01-07', time: '18:00', minutes: 2, title: 'Psalm 23' }]);
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(ics).toContain('DTSTART:20270106T070000'); expect(ics).toContain('DURATION:PT5M'); expect(ics).toContain('SUMMARY:Focus' + String.fromCharCode(92) + '; Romans');
  });
});

describe('focus timer (STU-095) and Deep Study Day (STU-096)', () => {
  const p = FOCUS_DEFAULT;
  it('defaults to 25 and 5', () => { expect(p.focus).toBe(25); expect(p.brk).toBe(5); });
  it('a single round ends with no break', () => {
    const r = startRun(p, 1, 0);
    expect(left(r, 60_000)).toBe(24 * 60_000);
    expect(next(r, p, r.endsAt)).toBeNull();
  });
  it('a deep study day takes a long break after every fourth round', () => {
    let r = startRun(p, 6, 0); const phases: string[] = [];
    for (let x = next(r, p, r.endsAt); x; x = next(x, p, x.endsAt)) { phases.push(`${x.phase}${x.round}`); r = x; }
    expect(phases).toEqual(['break1', 'focus2', 'break2', 'focus3', 'break3', 'focus4', 'long4', 'focus5', 'break5', 'focus6']);
    expect(totalMinutes(6, p)).toBe(6 * 25 + 4 * 5 + 20);
  });
  it('pauses, resumes and extends from real time', () => {
    const r = pauseRun(startRun(p, 1, 0), 10 * 60_000);
    expect(left(r, 99 * 60_000)).toBe(15 * 60_000);
    expect(left(resumeRun(r, 50 * 60_000), 50 * 60_000)).toBe(15 * 60_000);
    expect(left(extend(r, 0), 0)).toBe(5 * 60_000);
    expect(clock(65_000)).toBe('1:05'); expect(clock(1)).toBe('0:01');
  });
  it('honours a short "just 2 minutes" round', () => {
    expect(left(startRun(p, 1, 0, 2), 0)).toBe(2 * 60_000);
  });
});
