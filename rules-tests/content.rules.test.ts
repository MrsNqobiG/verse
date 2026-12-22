import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, doc, getDoc, getDocs, query, serverTimestamp, setDoc, where, writeBatch, type Firestore } from 'firebase/firestore';

// Content's staff-chosen list (MED-001, MED-021) against the real rules engine.
let env: RulesTestEnvironment;
const db = (uid: string) => env.authenticatedContext(uid).firestore();
const seed = (path: string, data: object) => env.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore(), path), data); });

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-verse', firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8085 } });
});
afterAll(async () => { await env?.cleanup(); });
beforeEach(async () => {
  await env.clearFirestore();
  await seed('admins/mo', { role: 'moderator', name: 'Mo' });
});

const KEY = 'youtube-video-zE-BRp51uzQ';
const item = (by: string, over: object = {}) => ({ platform: 'youtube', kind: 'video', ref: 'zE-BRp51uzQ', section: 'watch', tag: 'Teaching', title: 'Advent: Joy', by: 'BibleProject', hidden: false, addedBy: by, at: serverTimestamp(), ...over });
/** The change and its audit entry, in one batch, as the app writes them. */
const add = (d: Firestore, uid: string, key = KEY, over: object = {}, audit = true) => {
  const b = writeBatch(d), a = doc(collection(d, 'audit'));
  if (audit) b.set(a, { by: uid, action: 'add media', target: `media/${key}`, at: serverTimestamp() });
  b.set(doc(d, 'media', key), { ...item(uid, over), audit: a.id });
  return b.commit();
};
const remove = (d: Firestore, uid: string, key = KEY) => {
  const b = writeBatch(d), a = doc(collection(d, 'audit'));
  b.set(a, { by: uid, action: 'remove media', target: `media/${key}`, at: serverTimestamp() });
  b.update(doc(d, 'media', key), { hidden: true, audit: a.id });
  return b.commit();
};

describe('the Content list (MED-001, MED-021)', () => {
  it('lets a moderator add a video, with its audit entry', async () => {
    await assertFails(add(db('mo'), 'mo', KEY, {}, false));
    await assertSucceeds(add(db('mo'), 'mo'));
  });
  it('refuses people who are not staff', async () => {
    await assertFails(add(db('ana'), 'ana'));
  });
  it('refuses anything but a YouTube video or playlist, filed under its own key', async () => {
    await assertFails(add(db('mo'), 'mo', 'youtube-channel-UCVfwlh9XpX2Y_tQfjeln9QA', { kind: 'channel', ref: 'UCVfwlh9XpX2Y_tQfjeln9QA' }));
    await assertFails(add(db('mo'), 'mo', 'vimeo-video-zE-BRp51uzQ', { platform: 'vimeo' }));
    await assertFails(add(db('mo'), 'mo', 'youtube-video-other1234567', {}));
    await assertFails(add(db('mo'), 'mo', KEY, { section: 'shorts' }));
    await assertFails(add(db('mo'), 'mo', KEY, { ref: 'zE-BRp51uzQ', extra: 1 }));
    await assertFails(add(db('mo'), 'mo', 'spotify-playlist-37i9dQZF1DXcb6CQIjdqKy', { platform: 'spotify', kind: 'playlist', ref: '37i9dQZF1DXcb6CQIjdqKy', section: 'music', tag: 'Gospel' }));
    await assertSucceeds(add(db('mo'), 'mo', 'youtube-playlist-PLGvkktFFaDOPiMOwryFbkPQqire9GHyra', { kind: 'playlist', ref: 'PLGvkktFFaDOPiMOwryFbkPQqire9GHyra', section: 'music', tag: 'Worship' }));
  });
  it('shows the list to anyone, signed in or not, but not removed items', async () => {
    await add(db('mo'), 'mo');
    await assertSucceeds(getDocs(query(collection(env.unauthenticatedContext().firestore(), 'media'), where('hidden', '==', false))));
    await assertSucceeds(getDoc(doc(db('ana'), 'media', KEY)));
    await remove(db('mo'), 'mo');
    await assertFails(getDoc(doc(db('ana'), 'media', KEY)));
    await assertSucceeds(getDoc(doc(db('mo'), 'media', KEY)));
  });
  it('lets only a moderator remove an item, with an audit entry, and never change what it is', async () => {
    await add(db('mo'), 'mo');
    await assertFails(remove(db('ana'), 'ana'));
    const mo = db('mo'), b = writeBatch(mo), a = doc(collection(mo, 'audit'));
    b.set(a, { by: 'mo', action: 'edit media', target: `media/${KEY}`, at: serverTimestamp() });
    b.update(doc(mo, 'media', KEY), { title: 'Something else', audit: a.id });
    await assertFails(b.commit());
    await assertSucceeds(remove(db('mo'), 'mo'));
  });
});
