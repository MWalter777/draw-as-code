import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  use: { baseURL: 'http://localhost:5179', locale: 'en-US', viewport: { width: 1440, height: 900 }, acceptDownloads: true },
  webServer: { command: 'npx next dev --port 5179', env: {
    NEXT_DIST_DIR: '.next-e2e', NEXT_TELEMETRY_DISABLED: '1',
    // Tests use placeholders, whatever is in your .env.local (real env vars win over .env files).
    NEXT_PUBLIC_GA_ID: '', NEXT_PUBLIC_GTM_ID: '', NEXT_PUBLIC_ADS_PROVIDER: '',
    NEXT_PUBLIC_SUPPORT_KOFI: '', NEXT_PUBLIC_SUPPORT_BMC: '', NEXT_PUBLIC_SUPPORT_PAYPAL: '',
    NEXT_PUBLIC_SUPPORT_PATREON: '', NEXT_PUBLIC_SUPPORT_GITHUB: '',
    // Guest mode: no accounts or cloud calls in e2e, whatever is configured locally.
    NEXT_PUBLIC_SUPABASE_URL: '', NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: '', SUPABASE_SERVICE_ROLE_KEY: '', ADMIN_EMAIL: '',
  }, url: 'http://localhost:5179', reuseExistingServer: true },
});
