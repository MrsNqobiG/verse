/// <reference lib="webworker" />
// The heavy half of Bible search, off the main thread so reading never stutters. Everything happens on the phone: the
// Bibles are the ones already downloaded, and the model (all-MiniLM-L6-v2, Apache 2.0) is fetched once and cached.
import type { FeatureExtractionPipeline } from '@huggingface/transformers';
import { readDownloaded } from '../offlineBible';
import type { VersionId } from '../bible';
import { Fuzzy, type Doc } from './fuzzy';
import { rankStories, unpackWords, type Index } from './story';

type In = { id: number } & ({ type: 'words'; versions: [VersionId, string][]; said: string; limit: number } | { type: 'story'; question: string; meaning: boolean } | { type: 'model' });
let words: Promise<Fuzzy> | null = null, holds = '';
const build = async (versions: [VersionId, string][]) => {
  const f = new Fuzzy();
  for (const [v, short] of versions) {
    const d = await readDownloaded(v); if (!d) continue; const docs: Doc[] = [];
    for (const [book, chapters] of Object.entries(d)) chapters.forEach((vs, c) => vs.forEach((text, i) => { if (text) docs.push({ v: short, book, chapter: c + 1, verse: i + 1, text }); }));
    f.add(docs);
  }
  return f;
};
let index: Promise<Index> | null = null;
const file = (f: string) => fetch(`/data/bible/${f}`).then((r) => { if (!r.ok) throw new Error('missing'); return r; });
const loadIndex = () => (index ??= Promise.all([file('passages.json').then((r) => r.json()), file('passages.bin').then((r) => r.arrayBuffer()), file('passage-words.json').then((r) => r.json()), file('passage-words.bin').then((r) => r.arrayBuffer())])
  .then(([d, b, vocab, nums]) => ({ ...d, vecs: new Int8Array(b), ...unpackWords(vocab, new Uint16Array(nums)) }) as Index).catch((e) => { index = null; throw e; }));
// Loaded only when someone asks for matching by meaning: word search needs none of it. The library's own types for
// `pipeline` are too wide for TypeScript to spell out; this is the one shape used here.
type Extractor = (task: 'feature-extraction', name: string, o: object) => Promise<FeatureExtractionPipeline>;
// The model is kept by the library itself, but the engine that runs it is not: it comes from jsDelivr each time, so it is kept
// here too and matching by meaning works with no signal. From jsDelivr, not our own hosting, because it is 21 MB unpacked
// there and 4 MB packed here, and our free hosting allows 360 MB a day. LEGAL_REVIEW: Hugging Face and jsDelivr see the
// phone's address when it downloads, and nothing that was typed.
const keep = async (url: string, type: string) => {
  const c = await caches.open('verse-model-v1'); let r = await c.match(url);
  if (!r) { r = await fetch(url); if (!r.ok) throw new Error('engine'); await c.put(url, r.clone()).catch(() => undefined); }
  return URL.createObjectURL(new Blob([await r.arrayBuffer()], { type }));
};
const extractor: Extractor = async (...a) => {
  const { env, pipeline } = await import('@huggingface/transformers');
  const from = `https://cdn.jsdelivr.net/npm/@huggingface/transformers@${env.version}/dist/ort-wasm-simd-threaded.jsep`, wasm = env.backends.onnx.wasm;
  if (wasm) { const [mjs, bin] = await Promise.all([keep(`${from}.mjs`, 'text/javascript'), keep(`${from}.wasm`, 'application/wasm')]); wasm.wasmPaths = { mjs, wasm: bin }; }
  return (pipeline as unknown as Extractor)(...a);
};
let model: Promise<FeatureExtractionPipeline> | null = null;
const loadModel = async () => {
  const { model: name } = await loadIndex();
  return (model ??= extractor('feature-extraction', name, { dtype: 'q8', progress_callback: (p: { status: string; file: string; progress: number }) => { if (p.status === 'progress' && p.file.endsWith('.onnx')) postMessage({ type: 'progress', value: p.progress / 100 }); } }).catch((e) => { model = null; throw e; }));
};

self.onmessage = async ({ data: m }: MessageEvent<In>) => {
  try {
    if (m.type === 'model') { await loadModel(); postMessage({ id: m.id, result: true }); return; }
    if (m.type === 'words') {
      const now = m.versions.map(([v]) => v).join(); if (now !== holds || !words) { holds = now; words = build(m.versions); }
      // An index that failed, or found no text to hold, is built afresh next time.
      if (!(await words.catch((e) => { words = null; throw e; })).size) { words = null; throw new Error('empty'); }
      postMessage({ id: m.id, result: (await words!).search(m.said, m.limit) }); return;
    }
    const ix = await loadIndex(); let vec: ArrayLike<number> | null = null;
    if (m.meaning) vec = (await (await loadModel())(m.question, { pooling: 'mean', normalize: true })).data as Float32Array;
    postMessage({ id: m.id, result: rankStories(ix, m.question, vec) });
  } catch (e) { postMessage({ id: m.id, error: String(e) }); }
};
