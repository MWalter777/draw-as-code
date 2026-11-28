import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  use: { baseURL: 'http://localhost:5179', locale: 'en-US', viewport: { width: 1440, height: 900 }, acceptDownloads: true },
  webServer: { command: 'npx next dev --port 5179', env: { NEXT_DIST_DIR: '.next-e2e', NEXT_TELEMETRY_DISABLED: '1' }, url: 'http://localhost:5179', reuseExistingServer: true },
});
