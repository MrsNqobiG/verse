import { describe, expect, it, vi } from 'vitest';
import { everyDay, loadStats } from './stats';

describe('the numbers for the team (ARC-012)', () => {
  const from = (r: Response | Error) => vi.fn(async () => { if (r instanceof Error) throw r; return r; }) as unknown as typeof fetch;
  const load = (r: Response | Error) => loadStats('https://w.example', 30, async () => 'tok', from(r));
  it('asks with the person’s own sign-in and returns what came back', async () => {
    const f = from(Response.json({ days: [] })); expect(await loadStats('https://w.example', 30, async () => 'tok', f)).toEqual({ days: [] });
    expect(f).toHaveBeenCalledWith('https://w.example/stats?days=30', { headers: { authorization: 'Bearer tok' } });
  });
  it('says plainly what went wrong', async () => {
    await expect(load(new Response(null, { status: 403 }))).rejects.toThrow('Only a super admin');
    await expect(load(new Response(null, { status: 503 }))).rejects.toThrow('two secrets');
    await expect(load(new Response(null, { status: 502 }))).rejects.toThrow('Try again in a minute');
    await expect(load(new TypeError('Load failed'))).rejects.toThrow('Check your connection');
  });
  it('keeps the days nobody came, and the total', () => {
    const out = everyDay([{ day: '2026-12-15', visits: 2 }, { day: '2026-12-17', visits: 4 }, { day: '2026-12-22', visits: 1 }], 7, Date.UTC(2026, 11, 23, 9));
    expect(out.map((d) => d.visits)).toEqual([2, 4, 0, 0, 0, 0, 1, 0]); expect(out.at(-1)!.day).toBe('2026-12-23');
    expect(everyDay([], 30, 0)).toHaveLength(30);
  });
});
