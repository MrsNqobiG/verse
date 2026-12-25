import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { assertFails, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, runTransaction, type Firestore } from 'firebase/firestore';
import { putBackup } from '../src/lib/cloud';

// The backup write itself, against the real rules engine: two phones on one account (ARC-010).
let env: RulesTestEnvironment;
const db = (uid: string) => env.authenticatedContext(uid).firestore() as unknown as Firestore;
const put = (d: Firestore, data: Record<string, string>, seen: number | null, whose = 'me') => putBackup({ runTransaction }, doc(d, 'users', whose, 'backup', 'main'), data, seen);
const read = async (d: Firestore) => { const s = (await getDoc(doc(d, 'users', 'me', 'backup', 'main'))).data() as { data: string; updatedAt: number }; return { data: JSON.parse(s.data), at: s.updatedAt }; };

beforeAll(async () => { env = await initializeTestEnvironment({ projectId: 'demo-verse', firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8085 } }); });
afterAll(async () => { await env?.cleanup(); });
beforeEach(async () => { await env.clearFirestore(); });

describe('backing up from two phones', () => {
  it('writes the first one, then only over the one this phone has seen', async () => {
    const a = db('me'), b = db('me');
    await put(a, { name: '"one"' }, null);
    const first = await read(a);
    await put(b, { name: '"two"' }, first.at);
    await expect(put(a, { name: '"old news"' }, first.at)).rejects.toMatchObject({ code: 'backup-moved' });
    await expect(put(a, { name: '"thinks there is none"' }, null)).rejects.toMatchObject({ code: 'backup-moved' });
    expect((await read(a)).data).toEqual({ name: '"two"' });
  });
  it('lets only one of two writes at the same moment through', async () => {
    const a = db('me'), b = db('me');
    await put(a, { name: '"start"' }, null); const { at } = await read(a);
    const done = await Promise.allSettled([put(a, { name: '"a"' }, at), put(b, { name: '"b"' }, at)]);
    expect(done.map((d) => d.status).sort()).toEqual(['fulfilled', 'rejected']);
    expect((await read(a)).at).toBeGreaterThan(at);
  });
  it("still can't touch anyone else's", async () => { await assertFails(put(db('you'), { name: '"x"' }, null)); });
});
