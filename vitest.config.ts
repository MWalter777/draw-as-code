import { defineConfig } from 'vitest/config';
import { resolve } from 'node:path';

export default defineConfig({
  // 'server-only' throws outside a React Server environment; stub it so server modules can be unit tested.
  resolve: { alias: { 'server-only': resolve(__dirname, 'tests/stubs/server-only.ts') } },
  test: { environment: 'jsdom', include: ['tests/**/*.test.ts'] },
});
