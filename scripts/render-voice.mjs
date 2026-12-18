// Renders fixed lines (Today's verses) with the natural voice once, at build time, so phones play them instantly.
// Usage: node scripts/render-voice.mjs   (downloads the open Kokoro-82M model on first run)
import { KokoroTTS } from 'kokoro-js';
import { mkdirSync } from 'node:fs';
const LINES = [
  ['ps46-10', 'Be still, and know that I am God. Psalm 46, verse 10.'],
];
const VOICES = ['af_heart'];
mkdirSync('public/audio', { recursive: true });
const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'fp32', device: 'cpu' });
for (const [id, text] of LINES) for (const voice of VOICES) {
  const audio = await tts.generate(text, { voice, speed: 0.88 });
  await audio.save(`public/audio/${id}-${voice}.wav`);
  console.log('wrote', id, voice);
}
