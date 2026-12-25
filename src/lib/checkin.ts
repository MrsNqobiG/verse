// The daily check-in (CHK-001 to CHK-006, CHK-011, CHK-012). It is health information (LEG-001), so it is kept on this
// phone only: never backed up, never counted, and gone at sign-out. Nothing here names a condition or scores anyone.
export const CHECKINS = 'checkins';
/** The words on Today's dial, in its order. */
export const WORDS = ['Still', 'Seeking', 'Weary', 'Grateful', 'Hopeful', 'Joyful', 'Stretched', 'Restless'];
export const FEELINGS = ['Peaceful', 'Lonely', 'Anxious', 'Low', 'Numb', 'Guilty', 'Ashamed', 'Not good enough', 'Racing thoughts', 'Full of energy'] as const;
export const ENERGY = ['Low', 'Okay', 'Good'] as const;
export const SLEEP = ['Badly', 'Okay', 'Well'] as const;
export const MIND = ['Work', 'Family', 'Money', 'Health', 'Relationships', 'Faith', 'Loneliness'] as const;

export type CheckIn = { word?: string; feelings?: string[]; energy?: string; sleep?: string; mind?: string[] };
export type CheckIns = Record<string, CheckIn>;

/** The day where the person is, not in Greenwich. */
export const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const ago = (now: Date, n: number) => ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() - n));
const KEEP = 366;
const isEmpty = (c: CheckIn) => !c.word && !c.energy && !c.sleep && !c.feelings?.length && !c.mind?.length;

/** Whatever was stored, made safe to show: anything that isn't one of our own words is dropped. */
export function tidy(raw: unknown): CheckIns {
  const out: CheckIns = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  const one = (v: unknown, of: readonly string[]) => (typeof v === 'string' && of.includes(v) ? v : undefined);
  const many = (v: unknown, of: readonly string[]) => (Array.isArray(v) ? of.filter((x) => v.includes(x)) : []);
  for (const [day, v] of Object.entries(raw)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !v || typeof v !== 'object') continue;
    const c = v as CheckIn, feelings = many(c.feelings, FEELINGS), mind = many(c.mind, MIND);
    const clean: CheckIn = { word: one(c.word, WORDS), energy: one(c.energy, ENERGY), sleep: one(c.sleep, SLEEP), ...(feelings.length ? { feelings } : {}), ...(mind.length ? { mind } : {}) };
    if (!isEmpty(clean)) out[day] = JSON.parse(JSON.stringify(clean)) as CheckIn;
  }
  return out;
}

/** One day changed. A day with nothing left in it goes, and so does anything over a year old. */
export function put(all: CheckIns, day: string, change: Partial<CheckIn>, now: Date): CheckIns {
  const next = tidy({ ...all, [day]: { ...all[day], ...change } }), oldest = ago(now, KEEP);
  return Object.fromEntries(Object.entries(next).filter(([d]) => d >= oldest));
}
export const flip = (list: string[] | undefined, x: string) => (list?.includes(x) ? list.filter((y) => y !== x) : [...(list ?? []), x]);

/** The seven days ending `back` weeks ago, newest first. */
export const week = (all: CheckIns, now: Date, back = 0) => Array.from({ length: 7 }, (_, i) => { const day = ago(now, back * 7 + i); return { day, c: all[day] as CheckIn | undefined }; });
export const hasOlder = (all: CheckIns, now: Date, back: number) => Object.keys(all).some((d) => d < ago(now, back * 7 + 6));

const HEAVY_WORDS = ['Weary', 'Stretched', 'Restless'], HEAVY = ['Lonely', 'Anxious', 'Low', 'Numb', 'Guilty', 'Ashamed', 'Not good enough'];
/** A hard day, in the person's own words. Poor sleep, low energy or something on their mind doesn't make one by itself. */
export const isHeavy = (c: CheckIn) => !!c.feelings?.some((f) => HEAVY.includes(f)) || HEAVY_WORDS.includes(c.word ?? '');
/** CHK-012: mostly hard days for about two weeks. It takes six check-ins, reaching back at least twelve days, four in five
 *  of them heavy, and the latest one too. A reason to say "want to tell someone?", and never a reason to say what it is. */
export function heavyFortnight(all: CheckIns, now: Date): boolean {
  const days = Array.from({ length: 14 }, (_, i) => ({ i, c: all[ago(now, i)] })).filter((d) => d.c);
  return days.length >= 6 && days.at(-1)!.i >= 11 && isHeavy(days[0].c) && days.filter((d) => isHeavy(d.c)).length / days.length >= 0.8;
}

export const line = (c: CheckIn) => [c.word, ...(c.feelings ?? [])].filter(Boolean).join(', ');
export const extras = (c: CheckIn) => [c.energy && `Energy: ${c.energy.toLowerCase()}`, c.sleep && `Slept: ${c.sleep.toLowerCase()}`, c.mind?.length && `On your mind: ${c.mind.join(', ').toLowerCase()}`].filter(Boolean) as string[];
/** The history as plain text, to print, or to show a doctor or a friend. */
export const asText = (all: CheckIns) => `My check-ins\n\n${Object.keys(all).sort().reverse().map((d) => [d, line(all[d]), ...extras(all[d])].filter(Boolean).join('\n')).join('\n\n')}\n`;
