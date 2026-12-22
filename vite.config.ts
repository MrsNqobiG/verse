import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// Local emulator runs only (scripts/dev-emulator.mjs): let the page reach the emulators. Never in a build.
const emulatorCsp = (): Plugin => ({
  name: 'emulator-csp',
  apply: 'serve',
  transformIndexHtml: (html) => process.env.VITE_FB_EMULATOR === '1'
    ? html.replace("connect-src 'self'", "connect-src 'self' http://127.0.0.1:9099 http://127.0.0.1:8085 ws://127.0.0.1:8085")
    : html,
});

export default defineConfig({
  plugins: [react(), emulatorCsp()],
  // The search worker loads its model library only when asked, which needs a module worker. Naming the library here stops the
  // dev server reloading the page the first time a worker asks for it.
  worker: { format: 'es' },
  optimizeDeps: { include: ['@huggingface/transformers'] },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
} as any);
