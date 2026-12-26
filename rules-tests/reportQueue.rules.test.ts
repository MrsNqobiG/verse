import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { disableNetwork, doc, enableNetwork, getDoc, writeBatch, type Firestore } from 'firebase/firestore';
import type { Report } from '../src/lib/moderation';

// The staff queue (ADM-001, SAFE-002): however many reports there are, one that still waits is never left out.
let env: RulesTestEnvironment, conn: Firestore;
vi.mock('../src/lib/cloud', () => ({ cloud: async () => ({ db: conn, auth: {} }) }));
const base = { by: 'ana', gid: 'g1', mid: 'm1', about: 'ben', text: 'nasty', reason: 'Something else', status: 'open', priority: 'normal' };
const church = { name: 'Grace', denom: 'Baptist', address: '1 Main Rd', cc: 'ZA', city: 'Durban', times: 'Sundays 9:00', stream: '', admin: 'ana', verified: false };
const at = (min: number) => new Date(Date.now() - min * 60_000);
const seed = (docs: Record<string, object>) => env.withSecurityRulesDisabled(async (c) => {
  const f = c.firestore(), all = Object.entries(docs);
  for (let i = 0; i < all.length; i += 400) { const b = writeBatch(f as unknown as Firestore); for (const [p, d] of all.slice(i, i + 400)) b.set(doc(f as unknown as Firestore, p), d); await b.commit(); }
});
const peek = async (path: string) => { let d: Record<string, unknown> | undefined; await env.withSecurityRulesDisabled(async (c) => { d = (await getDoc(doc(c.firestore(), path))).data(); }); return d; };
const load = () => import('../src/lib/moderation');
const queue = async () => { const m = await load(); return new Promise<Report[]>((ok, no) => { void m.watchReports('max', ok, () => no(new Error('failed'))).catch(no); }); };
const many = (n: number, make: (i: number) => object) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`reports/x${String(i).padStart(3, '0')}`, make(i)]));

beforeAll(async () => { env = await initializeTestEnvironment({ projectId: 'demo-verse', firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8085 } }); });
afterAll(async () => { await env?.cleanup(); });
beforeEach(async () => {
  await env.clearFirestore(); conn = env.authenticatedContext('max').firestore() as unknown as Firestore;
  await setUp();
});
const setUp = () => seed({ 'admins/max': { role: 'moderator', name: 'Max' }, 'cases/g1': { at: new Date(), open: true } });

describe('the staff queue', () => {
  it('shows an urgent report however many were handled before it', async () => {
    await seed(many(310, (i) => ({ ...base, about: 'aaa', at: at(9000 + i), status: 'closed', outcome: 'No action', handledAt: at(i + 1) })));
    await seed({ 'reports/new': { ...base, about: 'zed', at: at(1), reason: 'Something sexual', priority: 'urgent' } });
    const all = await queue();
    expect(all.find((r) => r.status === 'open')?.id).toBe('new');
    expect(all.filter((r) => r.status === 'closed').slice(0, 2).map((r) => r.id).sort()).toEqual(['x000', 'x001']); // the newest handled ones
  });
  it('never lets a pile of normal reports hide an urgent one, and shows the longest waiting first', async () => {
    await seed(many(310, (i) => ({ ...base, about: 'aaa', at: at(5 + i) })));
    await seed({ 'reports/new': { ...base, about: 'zed', at: at(1), reason: 'Something sexual', priority: 'urgent' }, 'reports/up': { ...base, about: 'zed', at: at(900), status: 'escalated' } });
    const m = await load(), all = await queue(), ids = all.map((r) => r.id);
    expect(ids).toContain('new'); expect(ids).toContain('up'); expect(ids).toContain('x309'); expect(ids).not.toContain('x000');
    expect(m.more(all)).toEqual({ urgent: false, normal: true });
  });
  it('still leaves out reports about the person looking', async () => {
    await seed({ 'reports/me': { ...base, about: 'max', at: at(1) }, 'reports/ben': { ...base, at: at(2) } });
    expect((await queue()).map((r) => r.id)).toEqual(['ben']);
  });
  it('keeps a case open while another report on the group waits, and closes it after the last one', async () => {
    const m = await load(); await seed({ 'reports/a': { ...base, at: at(1) }, 'reports/b': { ...base, about: 'zed', at: at(2), status: 'escalated' }, 'reports/other': { ...base, gid: 'g2', at: at(2) } });
    const r = (id: string, over = {}) => ({ ...base, id, at: 0, ...over }) as Report;
    await m.setStatus('max', r('a'), 'closed', 'No action'); await m.closeCaseIfDone('max', 'g1'); expect((await peek('cases/g1'))?.open).toBe(true);
    await m.setStatus('max', r('b', { about: 'zed' }), 'closed', 'No action'); await m.closeCaseIfDone('max', 'g1'); expect((await peek('cases/g1'))?.open).toBe(false);
  });
  it('does the same for posts in Connect, where the oldest used to drop out first', async () => {
    const post = { by: 'ana', path: 'wall/p1', text: 'x', reason: 'Something else', status: 'open', priority: 'normal' };
    await seed(Object.fromEntries(Array.from({ length: 310 }, (_, i) => [`postReports/x${i}`, { ...post, at: at(i + 1), ...(i % 2 ? { status: 'closed' } : {}) }])));
    await seed({ 'postReports/old': { ...post, at: at(9000) }, 'postReports/new': { ...post, at: at(0), reason: 'Violence or threats', priority: 'urgent' } });
    const all = await (await import('../src/lib/connect/staff')).postReports();
    expect(all.slice(0, 2).map((r) => r.id)).toEqual(['new', 'old']); expect(all.every((r) => r.status === 'open')).toBe(true);
  });
  it('shows every partner application that waits, however many were decided, and puts those waiting on us first', async () => {
    const app = { name: 'Hope', kind: 'npo', cc: 'ZA', status: 'pending' };
    await seed(Object.fromEntries(Array.from({ length: 310 }, (_, i) => [`orgApps/a${String(i).padStart(3, '0')}`, { ...app, at: at(i), status: 'approved' }])));
    await seed({ 'orgApps/z1': { ...app, at: at(5) }, 'orgApps/z2': { ...app, at: at(50) }, 'orgApps/z0': { ...app, at: at(500), status: 'more' } });
    expect((await (await import('../src/lib/connect/staff')).applications()).map((a) => a.uid)).toEqual(['z2', 'z1', 'z0']);
  });
  it('shows the church listings that have waited longest first', async () => {
    await seed(Object.fromEntries(Array.from({ length: 310 }, (_, i) => [`churches/a${String(i).padStart(3, '0')}`, { ...church, at: at(i) }])));
    await seed({ 'churches/zz': { ...church, at: at(9000) }, 'churches/done': { ...church, at: at(9999), verified: true } });
    const all = await (await import('../src/lib/connect/staff')).churchesToCheck();
    expect(all[0].id).toBe('zz'); expect(all.some((c) => c.id === 'done')).toBe(false);
  });
  it('never lists a church whose words changed after staff read them', async () => {
    await seed({ 'churches/c1': { ...church, at: at(9) } });
    const s = await import('../src/lib/connect/staff'), [seen] = await s.churchesToCheck();
    await seed({ 'churches/c1': { ...church, at: at(9), stream: 'https://elsewhere.example' } });
    await expect(s.verifyChurch('max', seen, true, 'called them')).rejects.toThrow('changed'); expect((await peek('churches/c1'))?.verified).toBe(false);
    const [again] = await s.churchesToCheck(); await s.verifyChurch('max', again, true, 'called them');
    expect(await peek('churches/c1')).toMatchObject({ verified: true, stream: 'https://elsewhere.example' });
  });
  it('never approves a partner whose application changed after staff read it', async () => {
    const app = { name: 'Hope', kind: 'npo', cc: 'ZA', region: '', city: '', regNo: '1', pbo: '', website: '', email: 'a@b.co', refs: 'two references', founding: false, status: 'pending' };
    await seed({ 'orgApps/ana': { ...app, at: at(9) } });
    const s = await import('../src/lib/connect/staff'), [seen] = await s.applications();
    await seed({ 'orgApps/ana': { ...app, at: at(1), founding: true } });
    await expect(s.decide('max', seen, 'approved', '')).rejects.toThrow('changed'); expect(await peek('orgs/ana')).toBeUndefined();
    await s.decide('max', (await s.applications())[0], 'approved', ''); expect(await peek('orgs/ana')).toMatchObject({ name: 'Hope', status: 'active' });
  });
  it('never passes off "no signal" as "nothing waiting"', async () => {
    await seed({ 'reports/a': { ...base, at: at(1) } });
    const m = await load(), seen: string[][] = [];
    await disableNetwork(conn);
    const off = await m.watchReports('max', (r) => seen.push(r.map((x) => x.id)), () => {});
    const s = await import('../src/lib/connect/staff'); for (const get of [s.postReports, s.applications, s.churchesToCheck]) await expect(get()).rejects.toThrow();
    await new Promise((r) => setTimeout(r, 500)); expect(seen).toEqual([]);
    await enableNetwork(conn); await vi.waitFor(() => expect(seen.at(-1)).toEqual(['a']), 10_000); off();
  });
  it('says so when there really is nothing', async () => { expect(await queue()).toEqual([]); });
  it('counts every report about a person, not only the ones on screen', async () => {
    await seed(many(30, (i) => ({ ...base, at: at(i), status: 'closed', handledAt: at(i) })));
    expect(await (await load()).countAbout('ben')).toBe(30);
  });
});
