import base from './playwright.config';
// Two signed-in people at once, on the local Firebase emulators with the real rules. Separate from the everyday phone
// tests because it needs Java. Run: npx playwright test -c playwright.online.config.ts
export default {
  ...base, testDir: 'e2e-online', timeout: 150_000, retries: 0, // one emulator, so a retry would meet the last run's data
  outputDir: 'test-results-online',
  use: { ...base.use, baseURL: 'http://localhost:5185' },
  webServer: { command: 'node scripts/dev-emulator.mjs 5185', url: 'http://localhost:5185', reuseExistingServer: false, timeout: 120_000 },
};
