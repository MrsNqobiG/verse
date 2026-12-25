import { beforeEach, describe, expect, it, vi } from 'vitest';
const finishLeaving = vi.fn(), notify = vi.fn();
vi.mock('./togetherCloud', () => ({ finishLeaving: (...a: unknown[]) => finishLeaving(...a) }));
vi.mock('../../ui/kit', () => ({ notify: (m: string) => notify(m) }));
const { alone, finish, finishAll, forget, onUnfinished, remember, unfinished } = await import('./leaving');

describe('finishing a leave that was cut off (STU-102)', () => {
  beforeEach(() => {
    const m = new Map<string, string>(); finishLeaving.mockReset(); notify.mockReset();
    vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => m.set(k, v), removeItem: (k: string) => m.delete(k) });
    remember({ uid: 'ana', gid: 'g1', name: 'One' }); remember({ uid: 'ana', gid: 'g2', name: 'Two' }); remember({ uid: 'ben', gid: 'g1', name: 'One' });
  });
  it('keeps what failed, drops what is done, and leaves other accounts alone', async () => {
    finishLeaving.mockImplementation(async (gid: string) => { if (gid === 'g1') throw new Error('offline'); return 'clear'; });
    await finishAll('ana');
    expect(unfinished('ana').map((x) => x.gid)).toEqual(['g1']); expect(unfinished('ben')).toHaveLength(1); expect(notify).not.toHaveBeenCalled();
  });
  it('remembers a group once, and says so when a comment could not be reached', async () => {
    remember({ uid: 'ana', gid: 'g1', name: 'One' }); expect(unfinished('ana')).toHaveLength(2);
    forget('ana', 'g2'); finishLeaving.mockResolvedValue('replies'); await finishAll('ana');
    expect(unfinished('ana')).toEqual([]); expect(notify).toHaveBeenCalledOnce();
  });
  it('an older look that ends late does not tick off a newer leave, and screens are told', async () => {
    const told = vi.fn(), stop = onUnfinished(told); let end: (how: string) => void = () => {};
    finishLeaving.mockImplementationOnce(() => new Promise((r) => { end = r; })).mockResolvedValue('clear');
    const old = finishAll('ben'); await vi.waitFor(() => expect(finishLeaving).toHaveBeenCalled());
    remember({ uid: 'ben', gid: 'g1', name: 'One' }); end('back'); await old;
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
  it('a look that comes later leaves alone what was added since, and says so', async () => {
    finishLeaving.mockResolvedValue('newer'); const { at } = unfinished('ben')[0]; await finishAll('ben');
    expect(finishLeaving).toHaveBeenCalledWith('g1', 'ben', at! + 600_000); expect(notify).toHaveBeenCalledOnce();
    await finish('ana', 'g1'); expect(finishLeaving).toHaveBeenLastCalledWith('g1', 'ana', undefined);
  });
  it('survives storage that is switched off or full of nonsense', () => {
    vi.stubGlobal('localStorage', { getItem: () => '{oops', setItem: () => { throw new Error('full'); }, removeItem: () => {} });
    expect(() => remember({ uid: 'a', gid: 'g', name: 'n' })).not.toThrow(); expect(unfinished()).toEqual([]);
  });
});
