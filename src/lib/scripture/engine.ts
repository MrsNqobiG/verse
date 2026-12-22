// The engine that runs the story search model, exactly as published in @huggingface/transformers 3.8.1. It runs as code, so
// its bytes are checked against these SHA-256 sums every time, whether they come from the network or from the phone's copy.
// find.test.ts compares them with the installed package, so an upgrade can't leave them behind.
export const ENGINE = {
  mjs: '08fb86ec433c78bfb032c5d84a68b8e8e5a8d81268fa39e24314179a5767a5b9',
  wasm: 'c46655e8a94afc45338d4cb2b840475f88e5012d524509916e505079c00bfa39',
} as const;
export const ENGINE_FILE = 'ort-wasm-simd-threaded.jsep';
export const sha256 = async (b: BufferSource) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', b)), (x) => x.toString(16).padStart(2, '0')).join('');

/** The file, only if it is the one we expect. A kept copy that isn't is thrown away and fetched again. */
export async function trusted(url: string, sum: string, kept: Pick<Cache, 'match' | 'put' | 'delete'>, get: (u: string) => Promise<Response> = (u) => fetch(u)): Promise<ArrayBuffer> {
  const have = await kept.match(url);
  if (have) { const b = await have.arrayBuffer(); if (await sha256(b) === sum) return b; await kept.delete(url); }
  const r = await get(url); if (!r.ok) throw new Error('engine');
  const b = await r.arrayBuffer(); if (await sha256(b) !== sum) throw new Error('engine: not the file we expect');
  await kept.put(url, new Response(b.slice(0))).catch(() => undefined); return b;
}
