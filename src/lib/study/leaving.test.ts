import { beforeEach, describe, expect, it, vi } from 'vitest';
const finishLeaving = vi.fn(), notify = vi.fn();
vi.mock('./togetherCloud', () => ({ finishLeaving: (...a: unknown[]) => finishLeaving(...a) }));
vi.mock('../../ui/kit', () => ({ notify: (m: string) => notify(m) }));
const { alone, answer, finish, finishAll } = await import('./leaving');
const { forget, noteOf, onUnfinished, remember, stillOwed, unfinished } = await import('./leavingNotes');

const nav = navigator;
describe('finishing a leave that was cut off (STU-102)', () => {
  const store = (over: Record<string, unknown> = {}) => { // like the real one: its keys are its own properties
    const s: Record<string, string> = {}, api = { getItem: (k: string) => s[k] ?? null, setItem: (k: string, v: string) => { s[k] = v; }, removeItem: (k: string) => { delete s[k]; }, ...over };
    vi.stubGlobal('localStorage', new Proxy(s, { get: (_, k: string) => (api as Record<string, unknown>)[k] ?? s[k] })); return s;
  };
  let kept: Record<string, string>;
  beforeEach(() => { finishLeaving.mockReset(); notify.mockReset(); kept = store(); remember('ana', 'g1'); remember('ana', 'g2'); remember('ben', 'g1'); });
  it('keeps what failed, drops what is done, and leaves other accounts alone', async () => {
    finishLeaving.mockImplementation(async (gid: string) => { if (gid === 'g1') throw new Error('offline'); return 'clear'; });
    await finishAll('ana');
    expect(unfinished('ana').map((x) => x.gid)).toEqual(['g1']); expect(unfinished('ben')).toHaveLength(1); expect(notify).not.toHaveBeenCalled();
  });
  it('remembers a group once, and says so when a comment could not be reached', async () => {
    remember('ana', 'g1'); expect(unfinished('ana')).toHaveLength(2);
    forget('ana', 'g2'); finishLeaving.mockResolvedValue('replies'); await finishAll('ana');
    expect(unfinished('ana')).toEqual([]); expect(notify).toHaveBeenCalledOnce();
  });
  it('each has its own place, so another tab writing at the same time loses nothing', () => {
    expect(Object.keys(kept).sort()).toEqual(['leaving-verse:ana:g1', 'leaving-verse:ana:g2', 'leaving-verse:ben:g1']);
  });
  it('an older look that ends late does not tick off a newer leave, and screens are told', async () => {
    const told = vi.fn(), stop = onUnfinished(told); let end: (how: string) => void = () => {};
    finishLeaving.mockImplementationOnce(() => new Promise((r) => { end = r; })).mockResolvedValue('clear');
    const old = finishAll('ben'); await vi.waitFor(() => expect(finishLeaving).toHaveBeenCalled());
    remember('ben', 'g1'); end('back'); await old;
    expect(unfinished('ben')).toHaveLength(1); told.mockClear();
    await finishAll('ben'); expect(unfinished('ben')).toEqual([]); expect(told).toHaveBeenCalled(); stop();
  });
  it('a look waits for a leave that is still going on, so the note is there if the app closes just after it', async () => {
    let through: () => void = () => {}, member = true; finishLeaving.mockImplementation(async () => member ? 'back' : 'clear');
    const leave = alone('ben', 'g1', async () => { await new Promise<void>((r) => { through = r; }); member = false; }); // and then the app closes: no second note
    const look = finishAll('ben'); await new Promise((r) => setTimeout(r, 30));
    expect(finishLeaving).not.toHaveBeenCalled(); expect(unfinished('ben')).toHaveLength(1);
    through(); await leave; expect(unfinished('ben')).toHaveLength(1);
    await look; expect(finishLeaving).toHaveBeenCalledOnce(); expect(await finishLeaving.mock.results[0].value).toBe('clear'); expect(unfinished('ben')).toEqual([]);
  });
  it('two looks at once do the work once', async () => {
    finishLeaving.mockResolvedValue('clear'); await Promise.all([finishAll('ben'), finishAll('ben')]); expect(finishLeaving).toHaveBeenCalledOnce();
  });
  it('something newer stays, and so does the note, until the person says what to do', async () => {
    finishLeaving.mockImplementation(async (_g, _u, until: number) => until < 9e15 ? 9e15 : 'clear'); const { at } = noteOf('ben', 'g1')!;
    await finish('ben', 'g1'); expect(finishLeaving).toHaveBeenCalledWith('g1', 'ben', at, expect.any(Function)); expect(noteOf('ben', 'g1')).toMatchObject({ at, upTo: 9e15 }); // "Check again" on the leave sheet too
    await finishAll('ben'); expect(finishLeaving).toHaveBeenCalledOnce(); // waits for the answer
    expect(await answer(noteOf('ben', 'g1')!, true)).toBe('clear'); expect(noteOf('ben', 'g1')).toBeUndefined();
    expect(finishLeaving).toHaveBeenLastCalledWith('g1', 'ben', 9e15, expect.any(Function)); // what the question was about, not what came after it
  });
  it('an answer only counts for the note it was given about', async () => {
    finishLeaving.mockResolvedValue(9e15); await finish('ben', 'g1'); const shown = noteOf('ben', 'g1')!; finishLeaving.mockClear();
    remember('ben', 'g1'); // another tab: back in, and out again
    expect(await answer(shown, true)).toBe(false); expect(await answer(shown, false)).toBe(false); expect(noteOf('ben', 'g1')).toBeDefined();
    forget('ben', 'g1'); expect(await answer(shown, true)).toBe(false); expect(await finish('ben', 'g1', 9e15)).toBe('clear');
    expect(finishLeaving).not.toHaveBeenCalled();
  });
  it('a question the phone could not keep is no question: the note stays as it was, and another tab can take it off', async () => {
    finishLeaving.mockResolvedValue(9e15); const before = noteOf('ben', 'g1')!;
    kept = store({ setItem: () => { throw new Error('full'); } }); kept['leaving-verse:ben:g1'] = JSON.stringify(before);
    await finish('ben', 'g1'); expect(noteOf('ben', 'g1')).toEqual(before); expect(notify.mock.calls[0][0]).toMatch(/out of space/);
    delete kept['leaving-verse:ben:g1']; expect(noteOf('ben', 'g1')).toBeUndefined(); expect(await answer({ ...before, upTo: 9e15 }, true)).toBe(false);
    expect(finishLeaving).toHaveBeenCalledOnce();
  });
  it('still says comments may be stored when the look that deleted the share was cut off', async () => {
    finishLeaving.mockImplementationOnce(async (_g, _u, _t, shareGoes: () => void) => { shareGoes(); throw new Error('offline'); }).mockResolvedValue('clear');
    await finishAll('ben'); expect(noteOf('ben', 'g1')?.replies).toBe(true); expect(notify).not.toHaveBeenCalled();
    await finishAll('ben'); expect(notify.mock.calls[0][0]).toMatch(/may still be stored/); expect(unfinished('ben')).toEqual([]);
  });
  it('without browser locks a look still waits its turn, and a note taken off too early comes back', async () => {
    vi.stubGlobal('navigator', {});
    try {
      let through: () => void = () => {}; finishLeaving.mockResolvedValue('clear');
      const leave = alone('ben', 'g1', () => new Promise<void>((r) => { through = r; })), look = finishAll('ben'); await new Promise((r) => setTimeout(r, 30));
      expect(finishLeaving).not.toHaveBeenCalled(); through(); await leave; await look; expect(unfinished('ben')).toEqual([]);
    } finally { vi.stubGlobal('navigator', nav); }
    const x = remember('ben', 'g1')!; forget('ben', 'g1'); stillOwed(x); expect(noteOf('ben', 'g1')).toEqual(x);
  });
  it('says so when the phone can\'t keep it, and survives nonsense', () => {
    store({ setItem: () => { throw new Error('full'); } }); expect(remember('a', 'g')).toBeUndefined(); expect(unfinished()).toEqual([]);
    store()['leaving-verse:x:y'] = '{oops'; expect(unfinished()).toEqual([]);
  });
});
