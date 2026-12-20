import { defineConfig } from 'vitest/config';
// Firestore rules tests. They need the emulator, so they run only through `npm run test:rules`, never `npm test`.
export default defineConfig({ test: { environment: 'node', include: ['rules-tests/**/*.test.ts'], testTimeout: 20000, hookTimeout: 60000, fileParallelism: false } });
