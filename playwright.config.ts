import { defineConfig, devices } from '@playwright/test';
// Phone-first checks in the system's Edge (no browser download). Starts the dev server itself.
export default defineConfig({
  retries: 1, // the first page after a cold dev-server start can reload while Vite prepares dependencies
  testDir: 'e2e',
  reporter: [['list']],
  use: { baseURL: 'http://localhost:5175', channel: 'msedge', ...devices['Pixel 7'], browserName: 'chromium' },
  webServer: { command: 'npx vite --port 5175 --strictPort', url: 'http://localhost:5175', reuseExistingServer: true, timeout: 60_000,
    // Made-up addresses, never reached: the tests answer for them (e2e/usage.spec.ts, e2e/content.spec.ts).
    env: { VITE_USAGE_URL: 'https://usage.example.workers.dev', VITE_FEEDS_URL: 'https://feeds.test.workers.dev' } },
});
