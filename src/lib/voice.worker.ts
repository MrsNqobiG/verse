/// <reference lib="webworker" />
// Natural read-aloud voice (Kokoro-82M, Apache-2.0), running on the phone itself. Nothing the user reads is sent anywhere;
// the model is downloaded once from Hugging Face and then cached by the browser for offline use.
import { KokoroTTS } from 'kokoro-js';

const MODEL = 'onnx-community/Kokoro-82M-v1.0-ONNX';
let tts: KokoroTTS | null = null;
let loading: Promise<KokoroTTS> | null = null;

type In = { type: 'load' } | { type: 'say'; id: number; text: string; voice: string; speed: number };

async function load() {
  if (tts) return tts;
  loading ??= (async () => {
    const gpu = 'gpu' in navigator && !!(await (navigator as unknown as { gpu: { requestAdapter(): Promise<unknown> } }).gpu.requestAdapter().catch(() => null));
    const m = await KokoroTTS.from_pretrained(MODEL, {
      dtype: gpu ? 'fp32' : 'q8', device: gpu ? 'webgpu' : 'wasm',
      progress_callback: (p: { status: string; progress?: number; file?: string; loaded?: number; total?: number }) => {
        if (p.status === 'progress' && p.file?.endsWith('.onnx')) postMessage({ type: 'progress', value: (p.progress ?? 0) / 100 });
        else postMessage({ type: 'status', value: `${p.status} ${p.file ?? ''}` });
      },
    });
    tts = m; return m;
  })();
  return loading;
}

postMessage({ type: 'status', value: 'worker up' });
self.onmessage = async (e: MessageEvent<In>) => {
  const msg = e.data;
  try {
    if (msg.type === 'load') { await load(); postMessage({ type: 'ready' }); return; }
    const m = await load();
    const audio = await m.generate(msg.text, { voice: msg.voice as Parameters<KokoroTTS['generate']>[1] extends { voice?: infer V } ? V : never, speed: msg.speed });
    const pcm = audio.audio as Float32Array;
    postMessage({ type: 'audio', id: msg.id, pcm, rate: audio.sampling_rate }, { transfer: [pcm.buffer] });
  } catch (err) {
    postMessage({ type: 'error', id: 'id' in msg ? msg.id : -1, message: String(err) });
  }
};
