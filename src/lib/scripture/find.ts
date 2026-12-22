// Asking the search worker (BIB-030 to BIB-037). Nothing typed or said here is sent anywhere.
import { VERSIONS, bookOf, type VersionId } from '../bible';
import { isDownloaded } from '../offlineBible';
import { mayMatch } from './catalog';
import type { Match } from './fuzzy';
import type { Found } from './story';

export const STORY_SOURCE = 'Sections and headings: Berean Standard Bible (public domain). Matching by meaning: all-MiniLM-L6-v2 (Apache 2.0), on your phone.';
let worker: Worker | null = null, next = 1, onProgress: ((p: number) => void) | null = null;
const waiting = new Map<number, { ok: (x: never) => void; no: (e: Error) => void }>();
function ask<T>(msg: object): Promise<T> {
  if (!worker) {
    worker = new Worker(new URL('./find.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => { if (data.type === 'progress') { onProgress?.(data.value); return; } const w = waiting.get(data.id); waiting.delete(data.id); if (data.error) w?.no(new Error(data.error)); else w?.ok(data.result as never); };
    // A worker that dies must not leave a search spinning for ever.
    worker.onerror = () => { for (const w of waiting.values()) w.no(new Error('worker')); waiting.clear(); worker?.terminate(); worker = null; };
  }
  const id = next++; return new Promise<T>((ok, no) => { waiting.set(id, { ok, no }); worker!.postMessage({ id, ...msg }); });
}
/** Downloaded versions that may be matched by sound and meaning (BIB-004). At most three, so a small phone copes. */
export const matchable = (first: VersionId): VersionId[] => {
  const all = VERSIONS.map(([v]) => v).filter((v) => mayMatch(v) && isDownloaded(v)); return [...all.filter((v) => v === first), ...all.filter((v) => v !== first)].slice(0, 3);
};
export const findWords = (said: string, versions: VersionId[], limit = 12) => ask<Match[]>({ type: 'words', said, limit, versions: versions.map((v) => [v, VERSIONS.find(([id]) => id === v)![1]]) });
export type Story = Omit<Found, 'code'> & { book: string };
export const findStories = async (question: string, meaning: boolean): Promise<Story[]> => (await ask<Found[]>({ type: 'story', question, meaning })).map(({ code, ...f }) => ({ ...f, book: bookOf(code)! }));
const READY = 'verse:offline:story-model'; // an `offline:` key: what this phone holds is never backed up
export const storyReady = () => localStorage.getItem(READY) === 'true';
export async function getStoryModel(progress: (p: number) => void): Promise<boolean> {
  onProgress = progress;
  try { await ask({ type: 'model' }); localStorage.setItem(READY, 'true'); return true; } catch { return false; } finally { onProgress = null; }
}
